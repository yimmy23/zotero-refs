import type { Identifiers, RefItem } from "./types";

/**
 * Text analysis helpers: identifier extraction, raw reference-string parsing,
 * language detection, normalization. Pure functions, no Zotero UI access
 * except DOMParser via ztoolkit.
 */

export const REGEX = {
  // Old Wiley DOIs hold brackets and may end in a check character such as "#".
  DOI: /10\.\d{4,9}\/[\w.:;()<>/-]*[\w()<>/#+$-]/,
  /**
   * DOI as printed in a bibliography line: the text layer may break it
   * with a space after "." "/" or "-" ("10.1001/jama.2015. 13480",
   * "10.1080/ 01621459…", "doi.org/10. 1016/…"), so one whitespace run is
   * tolerated there — but only when the continuation carries a digit, so
   * "dyw323. pmid:28039382", "…0920. [PubMed]", "…01767-y. ll" and
   * "…pub2. Concurrent" stop at the DOI's real end.
   */
  DOI_PRINTED:
    /10\.\s?\d{4,9}\s?\/(?:[-._;()/:A-Za-z0-9<>]|(?<=[./-])\s+(?=[A-Za-z./]*\d))+/,
  // since April 2007: year, month, running number; before that: archive/number
  arXiv: /arxiv[:.]((?:\d{2}(?:0[1-9]|1[0-2]))\.\d{4,5}(?:v\d+)?)/i,
  arXivOld: /arxiv[:.]([a-z]+(?:-[a-z]+)?(?:\.[a-z]{2})?\/\d{7})/i,
  PMID: /PMID[:\s]*(\d{6,9})/i,
  URL: /https?:\/\/[^\s]+[^\s.,;)\]]/,
};

export function extractIdentifiers(text: string): Identifiers {
  // PDF typesetting can substitute U+2010/U+2011 inside a DOI. Normalize
  // only this lookup copy so distinct suffixes never collapse at the hyphen.
  text = text.replace(/[‐‑]/g, "-");
  const identifiers: Identifiers = {};
  const compact = text.replace(/\s+/g, "");
  // Two readings of the DOI. The whitespace-stripped text recovers DOIs
  // that the text layer broke anywhere ("doi. org/ 10. 1016/j. jclin epi.
  // 2016. 04. 014", "S0140 - 6736(21)02333 - 3") but runs the DOI into
  // whatever follows it ("…1234pmid:27891526", 6 % of all DOIs the parser
  // extracted) — so it is cut at the tokens a DOI never continues with.
  // The as-printed reading (DOI_PRINTED) tolerates a break only after
  // . / - and before a digit-bearing token, so it stops cleanly but
  // gives up on the badly broken ones. Take the longer of the two when
  // one is a prefix of the other, else the cut compact one.
  const cutDOI = (d: string) =>
    d
      .replace(
        /(pmid|pmcid|pmc\d|epub|accessed|available|published|retrieved|cited|erratum|http|www\.|\[).*$/i,
        "",
      )
      .replace(/\(\d{4}\).*$/, "") // "(2022)" a year in parens: citation text
      .replace(/(?<=\d)(?=[A-Z]\.).*$/, "") // "…0138944A.S.Goldfarb" initials
      // "…0597-xAvoidableflaws…": a capitalised word glued on — unless the
      // word is part of the DOI and continues with "." or a digit (eLife)
      .replace(/(?<=[\da-z])(?=[A-Z][a-z]{2,}(?![.\d])).*$/, "")
      .replace(/\.(?=[A-Z][a-z]{3,}).*$/, ""); // "…pub2.Concurrent"
  const literal = text.match(REGEX.DOI_PRINTED)?.[0];
  const printed = literal?.replace(/\s+/g, "");
  const compacted = compact.match(REGEX.DOI)?.[0];
  let doi: string | undefined;
  if (printed && compacted) {
    const cut = cutDOI(compacted);
    doi =
      printed.startsWith(cut) || cut.startsWith(printed)
        ? printed.length >= cut.length
          ? printed
          : cut
        : cut;
  } else if (compacted) {
    doi = cutDOI(compacted);
  } else {
    doi = printed;
  }
  if (doi) {
    let cleaned = doi.replace(/[.,;]+$/, "");
    const inferred = literal?.replace(/[.,;]+$/, "") !== cleaned;
    // Remove only unmatched enclosing punctuation, preserving DOI-internal
    // parentheses, e.g. SICI or a parenthesized year in a publisher code.
    if (cleaned.endsWith(")")) {
      const extra = cleaned.split(")").length - cleaned.split("(").length;
      if (extra > 0)
        cleaned = cleaned.slice(
          0,
          -Math.min(extra, cleaned.match(/\)+$/)![0].length),
        );
    }
    // Whitespace removal can append the next reference number to this
    // DOI. A prefix of a *later* DOI does not corroborate the first one.
    const suffix = cleaned.slice(cleaned.indexOf("/") + 1);
    const ambiguous =
      inferred &&
      ((compact.match(/10\.\d{4,9}\//g)?.length ?? 0) > 1 ||
        /10\.\d{4,9}\/\S+\s+\d{1,3}[.)．）]\s*\p{L}/u.test(text));
    if (!ambiguous && /[a-z\d]/i.test(suffix) && !/10\.\d{4,9}\//.test(suffix))
      identifiers.DOI = cleaned;
  }
  const arxiv = compact.match(REGEX.arXiv) || compact.match(REGEX.arXivOld);
  if (arxiv) {
    identifiers.arXiv = arxiv[1];
  }
  const pmid = text.match(REGEX.PMID);
  if (pmid) {
    identifiers.PMID = pmid[1];
  }
  return identifiers;
}

const DOI_PREFIX = /^(?:doi:\s*)?(?:https?:\/\/(?:dx\.)?doi\.org\/)?/i;

/**
 * Identifiers of a library item as the sources need them: DOI from the
 * field or Extra, PMID / arXiv from Extra or URL. Shared by every section
 * so a PubMed-imported item without a DOI field still gets references,
 * related works and a graph via PMID lookups.
 */
export function hostIdentifiers(item: Zotero.Item): Identifiers {
  const ids: Identifiers = {};
  const extra = (item.getField("extra") as string) || "";
  const url = (item.getField("url") as string) || "";
  let doi = ((item.getField("DOI") as string) || "").trim();
  // The field may hold a resolver link or a "doi:" prefix. Not every
  // provider accepts those, and they never match the DOI a provider returns.
  doi = doi.replace(DOI_PREFIX, "");
  // Extra can also contain prose about other papers (e.g. "Correction of
  // DOI: ..."). Only a field at the beginning of a line identifies this one.
  if (!doi)
    doi =
      extra.match(
        /^[ \t]*DOI:[ \t]*(?:https?:\/\/(?:dx\.)?doi\.org\/)?(10\.\S+)/im,
      )?.[1] || "";
  if (doi) ids.DOI = doi;
  const arxiv =
    url.match(
      /^https?:\/\/(?:www\.)?arxiv\.org\/(?:abs|pdf)\/([^\s?#]+?)(?:\.pdf)?(?:[?#].*)?$/i,
    )?.[1] ||
    extra.match(
      /^[ \t]*arXiv[.:][ \t]*((?:\d{4}\.\d{4,5}|[a-z-]+(?:\.[a-z]{2})?\/\d{7})(?:v\d+)?)(?=\s|$)/im,
    )?.[1];
  if (arxiv) ids.arXiv = arxiv;
  const pmid =
    extra.match(/^[ \t]*PMID:[ \t]*(\d+)(?=\s|$)/im)?.[1] ||
    url.match(
      /^https?:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)(?=[/?#]|$)/i,
    )?.[1];
  if (pmid) ids.PMID = pmid;
  return ids;
}

export function extractURL(text: string): string | undefined {
  const res = text.match(REGEX.URL);
  return res ? res[0] : undefined;
}

export function identifiersToURL(identifiers: Identifiers): string | undefined {
  if (identifiers.DOI)
    return `https://doi.org/${encodeURIComponent(identifiers.DOI)}`;
  if (identifiers.arXiv)
    return `https://arxiv.org/abs/${encodeURIComponent(identifiers.arXiv)}`;
  if (identifiers.PMID)
    return `https://pubmed.ncbi.nlm.nih.gov/${identifiers.PMID}/`;
  if (identifiers.CNKI) return identifiers.CNKI;
  if (identifiers.openAlex)
    return `https://openalex.org/${identifiers.openAlex}`;
  return undefined;
}

/** Use the same identity for lookup, concurrent imports and conflict checks. */
export function identifierKey(
  kind: "DOI" | "arXiv" | "PMID",
  value: string,
): string {
  const id = value.trim().toLowerCase();
  if (kind === "DOI") return id.replace(/^https?:\/\/(?:dx\.)?doi\.org\//, "");
  return kind === "arXiv" ? id.replace(/v\d+$/, "") : id;
}

/** An explicit shared identifier conflict outweighs any title heuristic. */
export function identifiersConflict(a: Identifiers, b: Identifiers): boolean {
  for (const key of ["DOI", "arXiv", "PMID"] as const) {
    if (
      a[key] &&
      b[key] &&
      identifierKey(key, a[key]) !== identifierKey(key, b[key])
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Only http(s) URLs may be persisted, written to items, or launched.
 * Remote APIs and untrusted PDFs can hand us file:/smb:/custom-scheme
 * URIs; Zotero.launchURL forwards anything but javascript/data/chrome to
 * the OS protocol handler.
 */
export function isHttpUrl(s?: string): s is string {
  return typeof s === "string" && /^https?:\/\/\S+$/i.test(s);
}

/**
 * A normalized identity from an exact DOI resolver URL. Undefined means a
 * different origin; null means an unusable resolver path. Decoding is only
 * for comparison: callers retain the original safe URL for navigation.
 */
export function doiResolverTarget(url?: string): string | null | undefined {
  if (!isHttpUrl(url)) return undefined;
  const path = url.match(/^https?:\/\/(?:dx\.)?doi\.org\/([^?#]*)/i)?.[1];
  if (path === undefined) return undefined;
  try {
    const doi = decodeURIComponent(path);
    return /^10\.\d{4,9}\/\S+$/.test(doi)
      ? doi.replace(/[.,;]+$/, "").toLowerCase()
      : null;
  } catch {
    return null;
  }
}

/** Whether the text is one DOI and nothing else. */
export function isDOI(text?: string): boolean {
  const [whole] = text?.match(REGEX.DOI) ?? [];
  if (!whole || whole !== text) return false;
  // CNKI and journal codes borrow the form without being registered DOIs.
  return !["cnki", "issn"].some((code) => whole.toLowerCase().includes(code));
}

/** Chinese, and not Japanese, which has characters of its own besides. */
export const isChinese = (text: string) =>
  !/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text) && isHan(text);

/** Whether more than half of the printed characters are Chinese ones. */
export function isHan(text: string): boolean {
  let han = 0;
  let printed = 0;
  for (const character of text) {
    if (/\s/.test(character)) continue;
    printed++;
    if (/\p{Script=Han}/u.test(character)) han++;
  }
  return han * 2 > printed;
}

/** The plain text of a snippet of HTML, on one line. */
export function htmlToText(html?: string): string {
  if (!html) return "";
  // Most titles have no markup, and a parser is slow for a long list of them.
  if (!/[<&]/.test(html)) return html.replace(/[\r\n]+/g, " ").trim();
  let text = html;
  try {
    const page = ztoolkit
      .getDOMParser()
      .parseFromString(`<body>${html}</body>`, "text/html");
    text = page.body?.textContent || html;
  } catch {
    // Without a parser the tags are taken out below.
  }
  // Some services escape their markup twice, so that tags survive as text.
  const closed = new Set(
    [...text.matchAll(/<\/([a-z][\w:-]*)>/gi)].map((tag) => tag[1]),
  );
  return text
    .replace(/<\/?([a-z][\w:-]*)>/gi, (tag, name) =>
      closed.has(name) ? "" : tag,
    )
    .replace(/[\r\n]+/g, " ")
    .trim();
}

/**
 * Strip HTML markup / entities that metadata APIs leave in titles
 * ("Resected <i>ALK</i>-Positive…", "&amp;"). Cheap path for the common
 * clean case; falls back to the DOM parser only when markup is present.
 */
export function cleanText<T extends string | undefined>(s: T): T {
  if (!s || (!s.includes("<") && !s.includes("&"))) return s;
  return (
    htmlToText(s)
      // markup boundaries leave whitespace scars: "<i>ALK</i>\n -Positive"
      .replace(/\s+/g, " ")
      .replace(/\s+([-–])(?=\S)/g, "$1")
      .replace(/\s+([,.;:!?)])/g, "$1")
      .replace(/\(\s+/g, "(")
      .trim() as T
  );
}

/**
 * Identity key: keep Unicode letters, combining marks, numbers and semantic
 * symbols (HER2+/HER2−, α/β, CD4⁺/CD4⁻). NFC preserves superscripts/subscripts;
 * compatibility folding would silently turn these into ordinary characters.
 * Typographic hyphens are equivalent, but a hyphen/minus is never deleted.
 * Only between Chinese characters, or doubled in a Chinese title, it is a mark
 * like the colon that others print there.
 */
export function normalizeTitle(s?: string): string {
  const title = cleanText(s || "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[‐‑‒–—﹘﹣－−]/g, "-")
    .replace(/[^\p{L}\p{M}\p{N}\p{S}-]/gu, "");
  if (!title.includes("-") || !/\p{Script=Han}/u.test(title)) return title;
  return title
    .replace(
      /(?<=\p{Script=Han})-+(?=\p{Script=Han})|(?<![\p{N}-])--+|--+(?![\p{N}-])/gu,
      "",
    )
    .replace(/--+/g, "-");
}

/** Only exact normalized titles may promote a search result to metadata. */
export function titlesMatch(a?: string, b?: string): boolean {
  const title = normalizeTitle(cleanText(a));
  return !!title && title === normalizeTitle(cleanText(b));
}

const SURNAME = "[\\p{L}’'\\p{Pd}]{2,}(?:\\s+[\\p{L}’'\\p{Pd}]{2,}){0,3}";
const INITIALS = "(?:\\p{Lu}\\.?\\s*){1,5}";
const PERSON = new RegExp(
  `^(?:${SURNAME}\\s+${INITIALS}|${INITIALS}\\s+${SURNAME}|[\\p{Script=Han}]{2,5})$`,
  "u",
);

const SUFFIX = "(?:Jr|Sr|II|III|IV|2nd|3rd|4th)";
/** "Siegel, R.L.", "Pignon, J.-P.", "de Castro, G., Jr." */
const INVERTED = new RegExp(
  `^(\\p{L}[\\p{L}’'\\p{Pd}.]*(?:\\s+[\\p{L}’'\\p{Pd}]+){0,4}),\\s*((?:\\p{Lu}\\p{Ll}?\\.[\\s\\p{Pd}]*){1,5}|\\p{Lu}{1,3})(?:,?\\s*(${SUFFIX})\\.?)?$`,
  "u",
);

/**
 * Names set apart by semicolons, as MDPI and ACS print them. The comma stands
 * inside a name there, and is kept: it says where the family name ends. Every
 * one has to be a name, or nothing is.
 */
function semicolonAuthors(names: string): string[] | undefined {
  if (!names.includes(";")) return undefined;
  const found = names.trim().split(/\s*;\s*(?:(?:and|&)\s+)?/);
  return found.every((name) => INVERTED.test(name)) ? found : undefined;
}

/**
 * ACS may leave the title out: "Bioorg. Med. Chem. Lett. 1998, 8, 619." Then
 * there is nothing but single, mostly cut off words before the numbers, or the
 * book that a chapter is in.
 */
function isVenueAlone(rest: string) {
  if (/^In:?\s/.test(rest)) return true;
  // the last year: one can stand in a title, too
  const before = rest.replace(
    /[\s,(]*\b(?:1[6-9]|20)\d{2}\b(?!.*\b(?:1[6-9]|20)\d{2}\b).*$/,
    "",
  );
  const parts = before.split(/\.\s*/).filter(Boolean);
  return parts.length === 1
    ? before.split(/\s+/).length < 4 && !before.includes(";")
    : parts.every((part) => !/\s/.test(part.replace(/^(?:of|the)\s/, "")));
}

/** A printed citation is not structured metadata. Only split at supported
 * author/date/document-type boundaries; never rank sentences by their length.
 */
function citationAuthors(value: string): string[] | undefined {
  // Most texts tried here run on into the title or the journal. Leave them
  // before the work below: only a year at the end may be a number.
  if (
    /[:!?]/.test(value) ||
    /\d/.test(
      value.replace(/\b(?:(?:1[6-9]|20)\d{2}[a-z]?|2nd|3rd|4th)\b/gi, ""),
    )
  )
    return undefined;
  const authorText = value
    .replace(/\bet\s+al\s*\./gi, "et al.")
    .replace(/(等|ほか)\s*\./g, "$1.")
    // TeX sets the accent of a capital in front of it: "Ducasse, ´ E."
    .replace(/(^|[\s,;])´\s*(\p{Lu})/gu, "$1$2\u0301")
    .replace(/([A-Za-z])\s*´\s*/g, "$1\u0301")
    .normalize("NFC")
    .replace(/,\s*(2nd|3rd|4th)\b/g, " $1")
    .replace(/^[\s,;.]+|[\s,;]+$/g, "")
    .replace(/\s*\(?\b(?:1[6-9]|20)\d{2}[a-z]?\)?\s*[.,;]?$/i, "")
    .trim();
  if (
    !authorText ||
    authorText.length > 600 ||
    /[\d:!?]/.test(authorText.replace(/\b(?:2nd|3rd|4th)\b/g, ""))
  )
    return undefined;
  const abbreviated = /\bet\s+al\.?$|(?:等|ほか)\.?$/i.test(authorText);
  const named = authorText.replace(
    /[,;\s]*(?:\bet\s+al\.?|等|ほか)[.,\s]*$/i,
    "",
  );
  const set = semicolonAuthors(named);
  if (set) {
    if (abbreviated) set[set.length - 1] += " et al.";
    return set;
  }
  const names = named
    .replace(/\s+and\s+/gi, " & ")
    // APA's comma between a surname and its initials is part of one name.
    .replace(
      /([\p{L}’'\p{Pd}]),\s*((?:\p{Lu}\.?[\s]*){1,5})(?=,|&|(?:2nd|3rd|4th)\b|$)/gu,
      "$1 $2",
    )
    .replace(/\s+&\s+/g, ",")
    .replace(/,\s*&\s*/g, ",")
    .split(/[,;，；、]/)
    .map((name) => name.trim().replace(/\.$/, ""))
    .filter(Boolean);
  if (
    !names.length ||
    !names.every(
      (name) =>
        PERSON.test(
          name.replace(/\s+(?:Jr|Sr|II|III|IV|2nd|3rd|4th)\.?$/, ""),
        ) ||
        (!/[.?!:]/.test(name) &&
          /\b(?:group|team|consortium|collaboration|committee|organization|organisation|institute|association|society|network|investigators)$/i.test(
            name,
          )) ||
        (abbreviated && /^[\p{L}’'\p{Pd}]+$/u.test(name)),
    )
  )
    return undefined;
  // Keep the printed truncation marker: the final named author is not
  // necessarily the paper's last author when the bibliography says et al.
  if (abbreviated) names[names.length - 1] += " et al.";
  return names;
}

const CITATION_ABBREVIATION =
  /^(?:[A-Z]|e\.g|i\.e|vs|al|Dr|Prof|Jr|Sr|St|J|Am|Br|Can|Chin|Clin|Eur|Exp|Int|Nat|Natl|Engl|Med|Mol|Oncol|Res|Rev|Sci|Soc|Transl|Acad|Ann|Biol|Chem|Epidemiol|Gen|Immunol|Invest|Pathol|Pharmacol|Phys|Proc|Psychol|Rep|Stat|Surg|Ther|Vol|No|Thorac|Respir|Radiat|Environ|Biophys|Crit|Educ|Prev|Dis|Immunother|Front|Compr|Mod|Reg|Intern|Breath|Technol|Cardiothorac|Commun|Genet|Hematol|Deliv|Assoc)$/i;

/** Sentence boundaries, excluding initials and common journal abbreviations. */
function citationBreaks(value: string): { start: number; end: number }[] {
  const breaks: { start: number; end: number }[] = [];
  for (const match of value.matchAll(/[.!?。](?:\s*,)?\s+/g)) {
    const before = value.slice(0, match.index);
    const token = before.match(/([^\s]+)$/)?.[1] || "";
    if (match[0][0] === ".") {
      if (/^(?:e\.g|i\.e|vs|al|Dr|Prof|Jr|Sr|St)$/i.test(token)) continue;
      const segment = value.slice(breaks.at(-1)?.end || 0, match.index);
      const journalStart =
        /^(?:J|CA|Am|Br|Can|Chin|Clin|Eur|Exp|Int|Nat|Engl|Med|Mol|Oncol|Res|Rev|Sci|Transl|Ann|Biol|Chem|Epidemiol|Proc|Stat|Surg|Thorac|Respir|Radiat|Crit|Front|Curr|Cancer|Lancet|Cochrane|JNCI|Health|Dis|Mod)\b/;
      const journalWords = segment
        .split(/\s+/)
        .every(
          (word) =>
            /^[A-Z]/.test(word) || /^(?:of|the|and|in|for|de|&)$/.test(word),
        );
      if (
        (journalStart.test(segment) || /^[A-Z](?:$|\.\s)/.test(segment)) &&
        journalWords &&
        (CITATION_ABBREVIATION.test(token) || /^[A-Z][a-z]{1,8}$/.test(token))
      )
        continue;
    }
    breaks.push({ start: match.index!, end: match.index! + match[0].length });
  }
  return breaks;
}

function citationVenue(value: string): string | undefined {
  const venue = value
    .replace(/^[\s,;.。，；．]+|[\s,;.。，；．]+$/g, "")
    .replace(/^(?:In:\s*|Preprint at\s*)/i, "")
    .replace(/(?<=\p{Script=Han})\s+(?=\p{Script=Han})/gu, "")
    .trim();
  if (
    !venue ||
    venue.length > 140 ||
    /[!?]|\b(?:https?|doi|PMID|ISBN)\b/i.test(venue) ||
    /\d/.test(venue)
  )
    return undefined;
  // The numeric publication suffix supplies the main evidence. This check
  // rules out prose endings while admitting full and abbreviated venues.
  const journalWord =
    /\b(?:journal|j|review|reviews|proceedings|transactions|bulletin|annals|nature|science|lancet|bmj|jama|nejm|plos|elife|medicine|medical|cancer|oncology|research|res|med|oncol|math|model|press|university|arxiv|medrxiv|biorxiv)\b|杂志|学报|出版社/i;
  const words = venue.split(/\s+/);
  const capitalized = words.every(
    (word) =>
      /^[A-Z\p{Script=Han}]/u.test(word) ||
      /^(?:of|the|and|in|for|de|&)$/.test(word),
  );
  return (words.length <= 9 && capitalized) ||
    (words.length === 1 &&
      (journalWord.test(venue) || /^e[A-Z][a-zA-Z]+$/.test(venue)))
    ? venue
    : undefined;
}

/** Preserve an unsplit citation. A final printed date can stand on its own
 * only after a labelled link, journal volume/pages or publication imprint. */
function unsplitCitation(raw: string, currentYear: number) {
  const original = { title: raw };
  // Vancouver: require a separate venue and a single terminal year;volume:page
  // block. Only an optional DOI may follow, never a second reference.
  const citation = raw.replace(
    / ?\[?(?:doi ?: ?|https?:\/\/doi\.org\/)10\.\d{4,9}\/(?:[\w./()\p{Pd}]|(?<=[./_\p{Pd}]) |(?<![./_\p{Pd}]) (?=\p{Pd}))+\]?$/iu,
    "",
  );
  const pages = citation.match(
    / ((?:1[6-9]|20)\d{2}) ?; ?\d{1,4}(?: ?\(\d{1,5}(?: suppl)?\))? ?: ?[a-z]?\d{1,8}(?: ?\p{Pd} ?[a-z]?\d{1,8})? ?\.?$/iu,
  );
  if (pages) {
    const before = raw.slice(0, pages.index).replace(/[. ]+$/, "");
    const parts = before.split(/[.!?] +/);
    if (
      Number(pages[1]) <= currentYear + 1 &&
      parts.length > 1 &&
      citationVenue(parts.at(-1)!) &&
      !/\b(?:accessed|retrieved|visited|viewed|consulted|updated|doi|https?|PMID)\b|\b10\.\d{4,9}\/|\(\d{4}\)|\b\d{4} ?[;,] ?\d/i.test(
        before,
      )
    )
      return { title: raw, year: pages[1] };
    return original;
  }
  const text = raw.split(/\bdoi\s*:|\bMedline\.?$/i, 1)[0].trimEnd();
  const date = text.match(
    /\s+\((?:([\p{Lu}][\p{L}.'&’ -]{1,64}),\s*)?((?:1[6-9]|20)\d{2})\)\.?$/u,
  );
  if (!date || Number(date[2]) > currentYear + 1) return original;
  const [, publisher, year] = date;
  const prefix = text.slice(0, date.index);
  if (
    /\(\d{4}\)|\b(?:accessed|retrieved|visited|viewed|consulted|updated)\b/i.test(
      prefix,
    )
  )
    return original;
  const dated = { title: raw, year };
  const [label, path, extra] = prefix.split(/\bhttps?:\/\//i, 3);
  if (path !== undefined) {
    // A line wrap may split a domain or path immediately after '.' or '/'.
    const link = path.replace(/([./]) /g, "$1");
    return !publisher &&
      extra === undefined &&
      label.endsWith(" ") &&
      /\p{L}/u.test(label) &&
      !/^(?:[\w-]+\.)*doi\.org\//i.test(link) &&
      /^[\w-]+(?:\.[\w-]+)+(?:\/[\w./~%-]*)?$/.test(link)
      ? dated
      : original;
  }
  if (!publisher) {
    // Require the DOI or Medline trailer. The PDF can join volume and venue.
    if (text === raw) return original;
    return /[.!?] (?:[A-Z][\p{L}.&-]* ){0,8}[A-Z][\p{L}.&-]* ?\d{1,4} ?, ?[A-Za-z]?\d{1,8}(?: ?\p{Pd} ?[A-Za-z]?\d{1,8})?(?:\.e\d+)?$/u.test(
      prefix,
    )
      ? dated
      : original;
  }
  if (!citationVenue(publisher) || !/[.!?] /.test(prefix)) return original;
  const collection = prefix.match(/\. [Ii]n:? (.+)$/)?.[1] ?? "";
  if (
    /\b(?:press|univ|publishers?|publishing)\b/i.test(publisher) ||
    (prefix.startsWith(publisher + ". ") && /\breport$/i.test(prefix)) ||
    (/[A-Z].*[A-Z]/.test(publisher) && /\d ?\p{Pd} ?\d+$/u.test(collection)) ||
    (/[A-Z]{2}/.test(publisher) &&
      /\b(?:proc|proceedings|conference|symposium|workshop)\b/i.test(
        collection,
      ))
  )
    return dated;
  return original;
}

/** "Wave Motion in Elastic Solids (Dover Publications, New York)." */
const IMPRINT =
  /^(\S.{3,}?)\s*\((?:[^(),]*\b(?:press|publications?|publishing|publishers?|verlag|books|university|wiley|springer|elsevier|dover|mcgraw-hill|prentice[ -]hall|pearson|routledge|birkh[äa]user|academic|addison-wesley)\b[^(),]*)(?:,[^()\d]+)?\)\.?$/iu;

/** The citation by itself, on one line. */
const withoutNumber = (text: string) =>
  text
    .replace(/^\s*(?:\[\d+\]|\(\d+\)|\d{1,3}[.)、．])\s*/, "")
    .replace(/\s+/g, " ")
    .trim();

/** What stands in brackets, full width or not. */
const BRACKETS = /[[［【]([^[\]［］【】]{1,9})[\]］】]/g;

/** The national standard for citations, GB/T 7714, marks documents by these. */
const kindIn = (brackets: string) =>
  /^\s*(J|M|C|D|N|R|S|P|G|A|Z|K|EB|DB|CP|DS|CM)\s*(?:\/\s*(?:OL|CD|MT|DK)\s*)?$/.exec(
    brackets.normalize("NFKC"),
  )?.[1];

/**
 * The mark for the kind of document that Chinese lists print behind a title,
 * as in "[J]" or "［EB/OL］": "J" for the article of a journal.
 */
export function documentKind(text = ""): string | undefined {
  const marks = [...text.matchAll(BRACKETS)].flatMap(
    ([, brackets]) => kindIn(brackets) ?? [],
  );
  return marks.includes("J") ? "J" : marks[0];
}

/**
 * A Chinese citation with the marks of all others: many journals set them full
 * width, and space out a name of two characters.
 */
function plainChinese(text: string): string {
  if (!/\p{Script=Han}/u.test(text)) return text;
  const marked = text.replace(BRACKETS, (all, brackets: string) =>
    kindIn(brackets) ? `[${brackets.normalize("NFKC").trim()}]` : all,
  );
  // Behind the mark of its kind, full-width stops are part of a journal's name.
  const end = [...marked.matchAll(BRACKETS)].find(([, brackets]) =>
    kindIn(brackets),
  )?.index;
  return (
    marked
      .slice(0, end)
      .replace(/(?<=\p{Script=Han}|[”》）)])\s*[．。]\s*/gu, ". ")
      .replace(
        /(?<!\p{Script=Han})(\p{Script=Han})\s(?=\p{Script=Han}(?!\p{Script=Han}))/gu,
        "$1",
      ) + (end === undefined ? "" : marked.slice(end))
  );
}

/** Local parsing for Vancouver, author-date/APA, quoted and GB/T citations.
 * Ambiguous citations retain their raw text instead of guessing a journal as
 * the title. The original citation always remains available in RefItem.text.
 */
export function parseRefText(text: string): ParsedCitation {
  const raw = withoutNumber(text);
  const plain = plainChinese(raw);
  const parsed = splitCitation(plain);
  return parsed.title === plain ? { ...parsed, title: raw } : parsed;
}

interface ParsedCitation {
  year?: string;
  authors?: string[];
  title: string;
  publicationVenue?: string;
}

function splitCitation(raw: string): ParsedCitation {
  // Identifier dates belong to identifiers, not the publication date. Do
  // not let a DOI such as tlcr.2020.03.40 replace the printed year 2021.
  const identifierStart = raw.search(
    /(?:\bdoi\s*:|https?:\/\/|\b10\.\d{4,9}\/|\bPMID\s*:|\bISBN\s*:|\bEpub\b)/i,
  );
  const body =
    identifierStart < 0
      ? raw
      : (
          raw.slice(0, identifierStart) +
          (raw
            .slice(identifierStart)
            .match(/\s+\((?:1[6-9]|20)\d{2}\)\.?$/)?.[0] || "")
        ).trim();
  const currentYear = new Date().getFullYear();
  const years = [...body.matchAll(/\b(1[6-9]\d{2}|20\d{2})[a-z]?\b/g)].filter(
    (match) => Number(match[1]) <= currentYear + 1,
  );
  let authors: string[] | undefined;
  let rest = "";
  let year: string | undefined;
  // APA/Harvard and comma-separated author-date citations have the most
  // explicit author/title boundary, including the year after dotted initials.
  for (const match of years) {
    if (match.index! > 605) break;
    const prefix = body.slice(0, match.index).replace(/[\s(,;.]+$/, "");
    const parsed = citationAuthors(prefix);
    const suffix = body.slice(match.index! + match[0].length);
    if (parsed && /^[)\s.,;:]+\S/.test(suffix)) {
      authors = parsed;
      year = match[1];
      rest = suffix.replace(/^[)\s.,;:]+/, "");
      break;
    }
  }
  if (!authors) {
    // AIP and IEEE place a comma between the authors and a quoted title.
    const boundary = body.search(/,\s*(?=[“"])/u);
    if (boundary > 0) {
      const parsed = citationAuthors(body.slice(0, boundary));
      if (parsed) {
        authors = parsed;
        rest = body.slice(boundary + 1).trim();
      }
    }
  }
  if (!authors) {
    // Do not split A. B. Smith or an APA initials list at the first dot.
    for (const match of body.matchAll(/[.。:]\s*/g)) {
      if (match.index! > 600) break;
      const end = match.index! + 1;
      const parsed = citationAuthors(
        body.slice(0, match[0][0] === ":" ? match.index : end),
      );
      const suffix = body.slice(end).trim();
      if (
        parsed &&
        suffix &&
        !/^(?:[,;&]|[A-Z]\.(?:\s|,)|(?:[\p{Pd}\s]?[A-Z]\.)+;|(?:and|et\s+al)\b)/u.test(
          suffix,
        ) &&
        // "Zheng, Y.-G." between semicolons
        !(/^\p{Pd}[A-Z]\./u.test(suffix) && body.slice(0, end).includes(";"))
      ) {
        authors = parsed;
        rest = suffix;
        break;
      }
    }
  }
  if (!authors || !rest) return unsplitCitation(raw, currentYear);
  if (!year && body.slice(0, body.length - rest.length).includes(";")) {
    if (isVenueAlone(rest)) return unsplitCitation(raw, currentYear);
    // "Title. In Book; Editor, A., Ed.; Publisher: City, 2006"
    const chapter = /^(.{4,}?[.?!])\s+In:?\s+(\p{Lu}[^;]{3,}?);/u.exec(rest);
    if (chapter)
      return {
        title: chapter[1].replace(/\.$/, ""),
        authors,
        year: years.findLast((match) => match.index! > body.indexOf(rest))?.[1],
        publicationVenue: chapter[2].replace(/[\s,.]+$/, ""),
      };
  }

  const documentType = rest.match(
    /\[\s*(?:J|M|C|D|R|N|EB)(?:\s*\/\s*OL)?\s*\]/i,
  );
  const quoted = rest.match(/^[“"]([^”"]{4,})[”"]/);
  // Behind authors and year, a publisher in brackets makes it a book.
  const book = year && !documentType && !quoted && IMPRINT.exec(rest);
  if (book) return { title: book[1].trim(), authors, year };
  const quotedTitle =
    quoted &&
    (/[,.!?]$/.test(quoted[1]) ||
      /^\s*[,.;]/.test(rest.slice(quoted[0].length)));
  let title = "";
  let venueText = "";
  if (documentType) {
    title = rest.slice(0, documentType.index).trim();
    venueText = rest.slice(documentType.index! + documentType[0].length);
  } else if (quoted && quotedTitle) {
    title = quoted[1].replace(/,$/, "").trim();
    venueText = rest.slice(quoted[0].length);
  } else {
    // Publication metadata normally follows the venue. Search from the
    // right so years mentioned in the title cannot win over its printed date.
    const restYears = [
      ...rest.matchAll(/\b(1[6-9]\d{2}|20\d{2})[a-z]?\b/g),
    ].filter((match) => Number(match[1]) <= currentYear + 1);
    const numeric = [
      ...rest.matchAll(
        /\b\d{1,4}[A-Za-z]?\s*(?:\([^)]{1,20}\))?\s*[:,;]\s*(?:[A-Za-z]{0,8}\s*)?\d+[A-Za-z0-9]*\b/g,
      ),
    ];
    // Try each supported publication suffix. A year inside an APA title
    // must not prevent a later volume/page boundary from being examined.
    const metadataStarts = [
      ...new Set([
        ...restYears.map((match) => match.index!),
        ...numeric.map((match) => match.index!),
      ]),
    ].sort((a, b) => a - b);
    for (const metadataStart of metadataStarts) {
      const before = rest.slice(0, metadataStart).replace(/[\s,(.;]+$/, "");
      const boundaries = citationBreaks(before);
      for (const boundary of boundaries.reverse()) {
        const venue = citationVenue(before.slice(boundary.end));
        if (venue) {
          title = before
            .slice(
              0,
              boundary.start + (/[!?]/.test(before[boundary.start]) ? 1 : 0),
            )
            .trim();
          venueText = rest.slice(boundary.end);
          break;
        }
      }
      // Author-date citations often separate title and venue with a comma.
      // Only a journal-like suffix is accepted; commas inside titles stay.
      if (!title && year) {
        for (const match of [...before.matchAll(/,\s*/g)].reverse()) {
          const venue = citationVenue(
            before.slice(match.index! + match[0].length),
          );
          if (venue) {
            title = before
              .slice(0, match.index)
              .replace(/[.。]+$/, "")
              .trim();
            venueText = rest.slice(match.index! + match[0].length);
            break;
          }
        }
      }
      if (title) break;
    }
    // With a recognizable author segment but no journal boundary, a title
    // followed only by a date is still ambiguous (book vs truncated article).
    if (!title) return unsplitCitation(raw, currentYear);
  }
  if (!title || title.length < 3) return unsplitCitation(raw, currentYear);
  const venueYears = [
    ...venueText.matchAll(/\b(1[6-9]\d{2}|20\d{2})[a-z]?\b/g),
  ].filter((match) => Number(match[1]) <= currentYear + 1);
  const parentheticalYear = venueYears.find(
    (match) =>
      /(?:^|[^\d])\(\s*$/.test(venueText.slice(0, match.index)) &&
      /^\s*\)/.test(venueText.slice(match.index! + match[0].length)),
  );
  year ??=
    parentheticalYear?.[1] ||
    venueYears.find((match) => {
      const before = venueText.slice(0, match.index).trimEnd();
      const after = venueText.slice(match.index! + match[0].length).trimStart();
      // "2020-05-30" is a day, and in square brackets that of a visit.
      if (/^\p{Pd}\d{1,2}\p{Pd}\d{1,2}(?!\d)/u.test(after))
        return !/[[［\p{Pd}:]$/u.test(before);
      return !/[-–‐:]$/.test(before) && !/^[-–‐]/.test(after);
    })?.[1];
  const venuePrefix = venueText
    .replace(/^[\s,;.。，；．]+/, "")
    .split(/(?:,?\s*\(?\b(?:1[6-9]|20)\d{2}\b|[,;]\s*\d|\s+\d)/)[0];
  return {
    title: title
      .replace(/[.。]+$/, "")
      .replace(/\s+([,.;:!?])/g, "$1")
      .replace(/(?<=\p{Script=Han})\s+(?=\p{Script=Han})/gu, "")
      .trim(),
    authors,
    year,
    publicationVenue: citationVenue(venuePrefix),
  };
}

/** What can be read from a printed citation without asking a service. */
export function refTextToInfo(text: string): RefItem {
  const { title, year, authors = [], publicationVenue } = parseRefText(text);
  const identifiers = extractIdentifiers(text);
  const printed = extractURL(text);
  // A printed DOI link can be cut off or wrong; the DOI itself is safer then.
  const broken =
    !!printed && !!identifiers.DOI && doiResolverTarget(printed) === null;
  return {
    text,
    // A title that could not be told apart is the text itself, to the letter:
    // that is how everyone else knows. PDFs leave double spaces in it.
    title: title === withoutNumber(text) ? text : title,
    authors,
    year,
    primaryVenue: publicationVenue,
    type: identifiers.arXiv ? "preprint" : "journalArticle",
    identifiers,
    url: (!broken && printed) || identifiersToURL(identifiers),
  };
}

/** The record that a CNKI page address names in its query. */
export function parseCNKIURL(cnkiURL?: string) {
  const query = new Map<string, string>();
  for (const pair of cnkiURL?.split(/[?&#]/).slice(1) ?? []) {
    const [name, value = ""] = pair.split("=");
    // These values are put into further addresses: letters and digits only.
    query.set(name.toLowerCase(), value.match(/^\w+/)?.[0] ?? "");
  }
  const fileName = query.get("filename");
  const dbName = query.get("dbname");
  if (!fileName || !dbName) return undefined;
  // The database code opens the name of its yearly tables.
  return {
    fileName,
    dbName,
    dbCode: query.get("dbcode") || dbName.slice(0, 4),
  };
}

/**
 * The citation to show, copy or export. Several sources return structured
 * records without a printed citation; build one so that the authors and year
 * are not lost behind a bare title. `ref.text` itself is never filled in: it
 * means "as printed" to the matching and caching code.
 */
export function citationOf(ref: RefItem): string {
  if (ref.text) return ref.text;
  if (!ref.title) return "";
  const first = ref.authors?.[0];
  const more = (ref.authors?.length ?? 0) > 1 || ref.authorsTruncated;
  return [
    first && (more && !/\bet al\.?$/i.test(first) ? `${first} et al.` : first),
    ref.year,
    ref.title,
    ref.primaryVenue,
  ]
    .filter(Boolean)
    .join(", ");
}

/** A citation without the number that the PDF prints in front of it. */
export const unnumbered = (text: string) =>
  // Never "10.1109/…", which has no space after the dot.
  text.replace(/^\s*(?:\[\d+\]|\d{1,3}[.)])\s+/, "");

/** shorten long strings for progress windows */
export function collapseText(text: string, n?: number): string {
  const limit = n ?? (isHan(text) ? 15 : 35);
  return text.length > limit ? text.slice(0, limit) + "…" : text;
}
