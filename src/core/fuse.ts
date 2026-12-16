import {
  identifierKey,
  identifiersConflict,
  normalizeTitle,
  parseRefText,
} from "./text";
import type { RefItem } from "./types";
import { authorFamilyName } from "./authorNames";

/**
 * Fuse the two readings of a bibliography into the single list the panel
 * shows: the PDF parse is the skeleton (it knows which entries the paper
 * actually prints, their order, numbering, raw text and in-page anchors),
 * and the API list (Crossref / S2 / OpenAlex) enriches each entry with the
 * metadata the PDF text lacks — above all the DOI.
 *
 * Historical validation of the earlier implementation used 699 papers with a DOI,
 * `.corpus/offline-harness/fuse-exp.mjs`): 83.9 % of PDF entries found
 * their API record, DOI coverage of the list rose from 19 % to 80 %, and
 * the title rule produced zero DOI-contradicted matches in a decoy test
 * against unrelated papers' reference lists. Those figures are not an accuracy
 * estimate for the current stricter matching rules.
 *
 * Matching keys, strictest first, each API record usable once:
 *  1. identifier equality (DOI / PMID / arXiv), reserved list-wide;
 *  2. exact normalized title (≥ 25 chars) and publication year, with
 *     matching first-author surname when supplied by the API;
 *  3. first author, year, volume and first page, with no title conflict;
 *  4. position — only for Crossref (the deposited list is the publisher's
 *     own, in print order), only when the counts agree and the PDF
 *     numbering is 1..n, and only after the order is VERIFIED: by the
 *     DOI pairs both sides know (≥ 3, all agreeing), or, when the
 *     PDF prints no DOIs at all, by resolving up to five of the API DOIs
 *     and finding corroborated titles and years at the same index (at
 *     least two successful lookups, with no contradictory spot checks).
 *
 * Enrichment only fills what the PDF entry lacks; on conflict the PDF's
 * own identifier wins and the API record is not matched positionally.
 * The PDF entries are never dropped or reordered.
 *
 * API records that match nothing are appended at the tail ONLY when the
 * API list is genuinely longer than the PDF one (a truncated parse) —
 * when the counts agree, the unmatched remainders on both sides are almost
 * certainly the same entries pairwise, and appending would duplicate them.
 */

export interface FuseStats {
  /** PDF entries enriched, by matching key */
  id: number;
  title: number;
  volPage: number;
  positional: number;
  /** PDF entries left as parsed */
  unmatched: number;
  /** API-only records appended at the tail */
  appended: number;
  /** how the positional key was validated (for the debug log) */
  posMode: string;
}

export interface FuseResult {
  refs: RefItem[];
  /** index in `refs` where the appended API-only tail starts */
  tailStart: number;
  stats: FuseStats;
}

const surname = (author?: string) => normalizeTitle(authorFamilyName(author));

function idKeys(ref: RefItem): string[] {
  const keys: string[] = [];
  for (const kind of ["DOI", "PMID", "arXiv"] as const) {
    const key = identifierKey(kind, ref.identifiers?.[kind] || "");
    if (key) keys.push(kind + ":" + key);
  }
  return keys;
}

function metadata(r: RefItem) {
  return {
    title: normalizeTitle(r.title),
    year: r.year,
    sur: surname(r.authors?.[0]),
  };
}

// Raw and cached rows can lack fields. Only supplement a cached title
// from the same citation, never from an unrelated title or a DOI date.
function pdfMetadata(p: RefItem) {
  const known = metadata(p);
  if (!p.text || (p.title && p.title !== p.text && known.year && known.sur))
    return known;
  const parsed = parseRefText(p.text);
  const title = normalizeTitle(parsed.title);
  if (p.title && p.title !== p.text && known.title !== title) return known;
  return {
    title,
    year: known.year || parsed.year,
    sur: known.sur || surname(parsed.authors?.[0]),
  };
}

type Evidence = ReturnType<typeof metadata>;
function agrees(p: Evidence, a: Evidence): boolean {
  return (
    (!a.year || p.year === a.year) &&
    (!a.title || p.title === a.title) &&
    (!a.sur || p.sur === a.sur)
  );
}

type Index = Map<string, number[]>;
function add(index: Index, key: string, row: number) {
  const bucket = index.get(key);
  if (bucket) bucket.push(row);
  else index.set(key, [row]);
}

/**
 * Merge one API record into a PDF entry. Identifiers printed in the PDF
 * are exact and win; everything else guessed from the raw text (title,
 * authors, year — parseRefText took the quoted span "real-world" for a
 * title once) loses to the API's structured metadata. The entry's text,
 * number and anchors are the PDF's and never change.
 */
function enrich(p: RefItem, a: RefItem): RefItem {
  const tags = [...(p.tags || [])];
  for (const t of a.tags || []) {
    if (
      !tags.some(
        (x) =>
          (typeof x === "string" ? x : x.text) ===
          (typeof t === "string" ? t : t.text),
      )
    ) {
      tags.push(t);
    }
  }
  return {
    ...p,
    identifiers: { ...a.identifiers, ...p.identifiers },
    title: a.title || p.title,
    authors: a.authors?.length ? a.authors : p.authors,
    authorsTruncated: a.authors?.length
      ? a.authorsTruncated
      : p.authorsTruncated,
    firstAuthors: a.firstAuthors?.length ? a.firstAuthors : p.firstAuthors,
    correspondingAuthors: a.correspondingAuthors?.length
      ? a.correspondingAuthors
      : p.correspondingAuthors,
    year: a.year || p.year,
    publishDate: a.publishDate || p.publishDate,
    primaryVenue: a.primaryVenue || p.primaryVenue,
    issn: a.issn || p.issn,
    abstract: a.abstract || p.abstract,
    oaUrl: a.oaUrl || p.oaUrl,
    url: p.url || a.url,
    type: a.type || p.type,
    citationCount: p.citationCount ?? a.citationCount,
    referenceCount: p.referenceCount ?? a.referenceCount,
    source: a.source ?? p.source,
    retracted: p.retracted || a.retracted,
    tags: tags.length ? tags : undefined,
  };
}

export async function fuseReferences(
  pdfRefs: RefItem[],
  apiRefs: RefItem[],
  apiSource: string | null | undefined,
  /** metadata lookup for the positional spot check (crossref.getInfoByDOI) */
  resolveDOI?: (doi: string) => Promise<RefItem | null>,
): Promise<FuseResult> {
  const stats: FuseStats = {
    id: 0,
    title: 0,
    volPage: 0,
    positional: 0,
    unmatched: 0,
    appended: 0,
    posMode: "off",
  };
  if (!pdfRefs.length || !apiRefs.length) {
    const refs = pdfRefs.length ? pdfRefs : apiRefs;
    stats.unmatched = pdfRefs.length;
    stats.appended = pdfRefs.length ? 0 : apiRefs.length;
    return { refs: [...refs], tailStart: refs.length, stats };
  }

  const byId: Index = new Map();
  const byTitle: Index = new Map();
  const byPages: Index = new Map();
  const api = apiRefs.map((r, j) => {
    for (const key of idKeys(r)) add(byId, key, j);
    const a = metadata(r);
    if (a.title.length >= 25 && a.year) add(byTitle, a.year + ":" + a.title, j);
    // Crossref's structured text ends "…, volume, first-page".
    const pages = r.text?.match(
      /(?:^|,\s*)(\d{1,4}),\s*([A-Za-z]?\d{1,6})\s*$/,
    );
    if (pages && a.year && a.sur.length >= 2) {
      add(byPages, pages[1] + ":" + pages[2], j);
    }
    return a;
  });

  const evidence: Evidence[] = [];
  const pdf = (i: number) => (evidence[i] ??= pdfMetadata(pdfRefs[i]));
  const conflicts = (i: number, j: number) =>
    identifiersConflict(pdfRefs[i].identifiers, apiRefs[j].identifiers);
  const matches = new Map<number, number>();
  // A printed identifier also reserves ambiguous rows against weaker
  // matches and against being appended as a supposedly API-only record.
  const reserved = new Set<number>();
  const printed = new Set<number>();

  // Decide a whole tier before admitting weaker evidence. An ambiguous
  // edge counts in both directions, even if its own row has other options.
  function match(
    how: "id" | "title" | "volPage" | "positional",
    candidates: (i: number) => Iterable<number>,
  ) {
    const owners = new Map<number, number>();
    const unique = new Map<number, number>();
    pdfRefs.forEach((_, i) => {
      if (matches.has(i) || printed.has(i)) return;
      let hit: number | undefined;
      for (const j of candidates(i)) {
        if (how === "id") {
          printed.add(i);
          reserved.add(j);
        } else if (reserved.has(j)) continue;
        if (conflicts(i, j)) continue;
        owners.set(j, owners.has(j) ? -1 : i);
        hit = hit === undefined ? j : -1;
      }
      if (hit !== undefined && hit >= 0) unique.set(i, hit);
    });
    for (const [i, j] of unique) {
      if (owners.get(j) !== i) continue;
      reserved.add(j);
      matches.set(i, j);
      stats[how]++;
    }
  }

  if (byId.size)
    match("id", (i) => {
      const ids = idKeys(pdfRefs[i]);
      if (!ids.length) return [];
      if (ids.length === 1) return byId.get(ids[0]) || [];
      return new Set(ids.flatMap((key) => byId.get(key) || []));
    });
  if (byTitle.size)
    match("title", (i) => {
      const p = pdf(i);
      return (
        byTitle.get(p.year + ":" + p.title)?.filter((j) => agrees(p, api[j])) ||
        []
      );
    });
  if (byPages.size)
    match("volPage", (i) => {
      const p = pdf(i);
      const candidates = new Set<number>();
      // Require a printed volume/page separator. A range like 45–52 does
      // not mean volume 45, page 52. Never match inside a DOI or URL.
      const text = (pdfRefs[i].text || "").split(
        /https?:\/\/|\b10\.\d{4,9}\//i,
        1,
      )[0];
      for (const pair of text.matchAll(
        /\b(\d{1,4})(?:\s*\(\s*\d{1,4}\s*\))?(?=\s*[:,：，]\s*([A-Za-z]?\d{1,6})\b)/g,
      )) {
        if (pair[1] === p.year) continue;
        for (const j of byPages.get(pair[1] + ":" + pair[2]) || []) {
          if (agrees(p, api[j])) candidates.add(j);
        }
      }
      return candidates;
    });

  // ---- positional pre-check (key 4) ----
  let posOK = false;
  if (
    apiSource === "crossref" &&
    pdfRefs.length === apiRefs.length &&
    matches.size < pdfRefs.length &&
    pdfRefs.every(
      (r, i) => r.number === i + 1 && (!matches.has(i) || matches.get(i) === i),
    )
  ) {
    let checked = 0;
    let agree = 0;
    pdfRefs.forEach((p, i) => {
      const a = identifierKey("DOI", apiRefs[i].identifiers?.DOI || "");
      const b = identifierKey("DOI", p.identifiers?.DOI || "");
      if (a && b) {
        checked++;
        if (a === b && matches.get(i) === i) agree++;
      }
    });
    if (checked > 0) {
      posOK = agree >= 3 && agree === checked;
      stats.posMode = posOK
        ? `doi-verified ${agree}/${checked}`
        : `rejected ${agree}/${checked}`;
    } else if (resolveDOI && !pdfRefs.some((p) => p.identifiers?.DOI)) {
      // no DOIs printed in the PDF: resolve a few API DOIs and look for
      // their titles in the PDF entries at the same index
      const n = apiRefs.length;
      const idx = new Set<number>();
      for (let k = 0; k < Math.min(5, n); k++) {
        idx.add(Math.floor((k * n) / Math.min(5, n)));
      }
      let tried = 0;
      let ok = 0;
      for (const i of idx) {
        const doi = apiRefs[i]?.identifiers?.DOI;
        if (!doi) continue;
        let meta: RefItem | null = null;
        try {
          meta = await resolveDOI(doi);
        } catch {
          // lookup failure = no evidence
        }
        if (!meta) continue;
        tried++;
        const a = metadata(meta);
        if (
          a.title &&
          a.year &&
          (a.title.length >= 15 || a.sur.length >= 2) &&
          agrees(pdf(i), a) &&
          !identifiersConflict({ DOI: doi }, meta.identifiers) &&
          !identifiersConflict(pdfRefs[i].identifiers, meta.identifiers)
        )
          ok++;
      }
      posOK = tried >= 2 && ok === tried;
      stats.posMode = tried
        ? `${posOK ? "spot-verified" : "spot-rejected"} ${ok}/${tried}`
        : "unverified";
    } else {
      stats.posMode = "unverified";
    }
  }

  if (posOK) match("positional", (i) => (agrees(pdf(i), api[i]) ? [i] : []));

  const out = pdfRefs.map((p, i) => {
    const j = matches.get(i);
    if (j !== undefined) return enrich(p, apiRefs[j]);
    stats.unmatched++;
    return { ...p };
  });

  // ---- API-only tail: only when the API list is genuinely longer ----
  const tailStart = out.length;
  // Rows already printed but ambiguous are not API-only additions.
  const leftover = apiRefs.length - reserved.size;
  if (
    apiRefs.length > pdfRefs.length &&
    leftover > Math.max(2, 0.1 * pdfRefs.length)
  ) {
    apiRefs.forEach((a, j) => {
      if (reserved.has(j)) return;
      stats.appended++;
      // no anchors: the reader hover/jump must skip these
      out.push({ ...a, x: undefined, y: undefined, page: undefined });
    });
  }
  return { refs: out, tailStart, stats };
}
