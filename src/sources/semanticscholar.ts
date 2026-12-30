import { identifiersToURL, cleanText } from "../core/text";
import type {
  Identifiers,
  MetaSource,
  PagedRefs,
  RefItem,
  RefTag,
  SourceRequestOptions,
  ReferenceResult,
  RequestFailure,
} from "../core/types";
import { http } from "../core/http";
import { relatedLimit, withRelatedRank } from "../core/related";
import { CITED_CHIP_COLOR } from "../core/types";
import { getString } from "../utils/locale";
import { getPref } from "../utils/prefs";

/**
 * Semantic Scholar — official Graph API.
 * https://api.semanticscholar.org/api-docs/graph
 *
 * Note: the *private* www.semanticscholar.org/api/1 endpoints used by the
 * original zotero-reference plugin are dead; this module talks only to the
 * public Graph API (+ the public recommendations API for "related works").
 */

const GRAPH_API = "https://api.semanticscholar.org/graph/v1";
const RECOMMENDATIONS_API =
  "https://api.semanticscholar.org/recommendations/v1";

const FIELDS =
  "title,abstract,year,authors,externalIds,venue,publicationDate," +
  "citationCount,referenceCount,openAccessPdf,publicationTypes";

/** the fields used for the references/citations "cited/citing paper" sub-object */
const REFERENCE_FIELDS = FIELDS.replace("referenceCount,", "");
const REFERENCE_PAGE_SIZE = 1000;
const MAX_REFERENCE_PAGES = 20;

function authHeaders(): Record<string, string> {
  const key = ((getPref("s2ApiKey") as string) || "").trim();
  return key ? { "x-api-key": key } : {};
}

/**
 * Builds a Semantic Scholar paper id from whatever identifier we have.
 * Prefers the raw s2 paperId (fastest, no cross-reference lookup needed).
 */
function pidFromIdentifiers(ids: Identifiers): string | null {
  if (ids.s2) return ids.s2;
  if (ids.DOI) return `DOI:${ids.DOI}`;
  if (ids.arXiv) return `arXiv:${ids.arXiv}`;
  if (ids.PMID) return `PMID:${ids.PMID}`;
  return null;
}

function mapType(data: any, identifiers: Identifiers): string {
  const types: string[] = data.publicationTypes || [];
  let type = "journalArticle";
  if (types.includes("JournalArticle")) type = "journalArticle";
  else if (types.includes("Conference")) type = "conferencePaper";
  // an arXiv-only record (no DOI) reads as a preprint regardless of the
  // publicationTypes S2 reports for it.
  if (identifiers.arXiv && !identifiers.DOI) type = "preprint";
  return type;
}

function mapPaper(data: any): RefItem {
  const identifiers: Identifiers = {
    s2: data.paperId,
    DOI: data.externalIds?.DOI,
    arXiv: data.externalIds?.ArXiv,
    PMID: data.externalIds?.PubMed,
  };
  const tags: (RefTag | string)[] = [];
  if (data.citationCount && data.citationCount > 0) {
    tags.push({
      text: data.citationCount,
      color: CITED_CHIP_COLOR,
      tip: getString("tag-cited-tip", {
        args: { source: "Semantic Scholar" },
      }),
    });
  }
  return {
    identifiers,
    title: cleanText(data.title),
    abstract: data.abstract,
    year: data.year != null ? String(data.year) : undefined,
    publishDate: data.publicationDate,
    authors: (data.authors || []).map((a: any) => a.name),
    primaryVenue: cleanText(data.venue),
    citationCount: data.citationCount ?? undefined,
    referenceCount: data.referenceCount ?? undefined,
    oaUrl: data.openAccessPdf?.url,
    url:
      identifiersToURL(identifiers) ||
      (data.paperId
        ? `https://www.semanticscholar.org/paper/${data.paperId}`
        : undefined),
    source: "semanticscholar",
    type: mapType(data, identifiers),
    tags,
  };
}

async function fetchByPid(
  pid: string,
  options: SourceRequestOptions = {},
): Promise<RefItem | null> {
  const data = await http.getJSON<any>(
    `${GRAPH_API}/paper/${encodeURIComponent(pid)}?fields=${FIELDS}`,
    { ...options, headers: authHeaders() },
  );
  if (!data) return null;
  return mapPaper(data);
}

async function getInfoByDOI(
  doi: string,
  options: SourceRequestOptions = {},
): Promise<RefItem | null> {
  return fetchByPid(`DOI:${doi}`, options);
}

async function getInfoByArXiv(
  arxiv: string,
  options: SourceRequestOptions = {},
): Promise<RefItem | null> {
  return fetchByPid(`arXiv:${arxiv}`, options);
}

async function getInfoByPMID(
  pmid: string,
  options: SourceRequestOptions = {},
): Promise<RefItem | null> {
  return fetchByPid(`PMID:${pmid}`, options);
}

async function firstFromList(
  url: string,
  options: SourceRequestOptions,
): Promise<any | null> {
  const res = await http.getJSON<any>(url, {
    ...options,
    headers: authHeaders(),
  });
  return res?.data?.[0] || null;
}

async function getInfoByTitle(
  title: string,
  _refText?: string,
  options: SourceRequestOptions = {},
): Promise<RefItem | null> {
  const matchUrl = `${GRAPH_API}/paper/search/match?query=${encodeURIComponent(title)}&fields=${FIELDS}`;
  let data = await firstFromList(matchUrl, options);
  if (!data) {
    const searchUrl = `${GRAPH_API}/paper/search?query=${encodeURIComponent(title)}&limit=1&fields=${FIELDS}`;
    data = await firstFromList(searchUrl, options);
  }
  if (!data) return null;
  return mapPaper(data);
}

async function getReferencesResult(
  ids: Identifiers,
  _title?: string,
  options: SourceRequestOptions = {},
): Promise<ReferenceResult> {
  const pid = pidFromIdentifiers(ids);
  if (!pid) return { items: [], status: "unavailable" };
  const fields = `${REFERENCE_FIELDS},contexts,intents`;
  const url = `${GRAPH_API}/paper/${encodeURIComponent(pid)}/references?fields=${fields}&limit=${REFERENCE_PAGE_SIZE}`;
  const refs: RefItem[] = [];
  const seen = new Set<string>();
  // One pagination operation shares the same budget across all pages.
  options = { ...options, deadline: options.deadline ?? Date.now() + 30000 };
  const partial = (
    error: RequestFailure,
    nextOffset?: number,
  ): ReferenceResult => ({
    items: refs,
    status: refs.length
      ? "partial"
      : error.kind === "rate_limited"
        ? "rate_limited"
        : "unavailable",
    nextOffset,
    error,
  });
  let offset = 0;
  for (let page = 0; page < MAX_REFERENCE_PAGES; page++) {
    const response = await http.getJSONResult<any>(`${url}&offset=${offset}`, {
      ...options,
      headers: authHeaders(),
    });
    // An unknown paper, or `data: null` for a list the publisher withholds,
    // is an answer: asking again cannot produce the references.
    if (
      !refs.length &&
      (response.ok
        ? response.data?.data === null
        : response.error.kind === "not_found")
    )
      return { items: [], status: "empty" };
    if (!response.ok) return partial(response.error, offset);
    const res = response.data;
    if (!Array.isArray(res?.data)) {
      return partial({ kind: "invalid_response", recoverable: true }, offset);
    }
    if (!res.data.length) {
      if (res.next != null)
        return partial({ kind: "pagination", recoverable: true }, offset);
      return { items: refs, status: refs.length ? "ok" : "empty" };
    }
    const before = refs.length;
    let malformed = false;
    for (const entry of res.data) {
      // A null citedPaper is an unresolved S2 edge, not a failed page.
      if (entry?.citedPaper == null) continue;
      let item: RefItem;
      try {
        if (
          typeof entry.citedPaper !== "object" ||
          (entry.citedPaper.authors != null &&
            !Array.isArray(entry.citedPaper.authors))
        ) {
          malformed = true;
          continue;
        }
        item = mapPaper(entry.citedPaper);
      } catch {
        malformed = true;
        continue;
      }
      const keys = Object.entries(item.identifiers).flatMap(([name, value]) =>
        typeof value === "string" && value.trim()
          ? [`${name}:${value.trim().toLowerCase()}`]
          : [],
      );
      if (!keys.length && item.title) {
        keys.push(
          `title:${JSON.stringify([item.title.normalize("NFKC").toLowerCase(), item.year || "", item.authors || []])}`,
        );
      }
      if (!keys.length) continue;
      const duplicate = keys.some((key) => seen.has(key));
      for (const key of keys) seen.add(key);
      if (duplicate) continue;
      item.number = refs.length + 1;
      const contexts = Array.isArray(entry.contexts) ? entry.contexts : [];
      const intents = Array.isArray(entry.intents) ? entry.intents : [];
      if (contexts.length)
        item.description = `${intents[0] || "unknown"}: ${contexts[0]}`;
      refs.push(item);
    }
    if (malformed)
      return partial({ kind: "invalid_response", recoverable: true }, offset);
    const next = res.next;
    if (next == null)
      return { items: refs, status: refs.length ? "ok" : "empty" };
    if (
      !Number.isSafeInteger(next) ||
      next <= offset ||
      refs.length === before
    ) {
      ztoolkit.log("[s2] stopped reference pagination without progress");
      return partial({ kind: "pagination", recoverable: true }, offset);
    }
    if (page === MAX_REFERENCE_PAGES - 1) {
      ztoolkit.log("[s2] reached reference pagination limit", refs.length);
      return partial({ kind: "pagination", recoverable: true }, next);
    }
    offset = next;
  }
  return partial({ kind: "pagination", recoverable: true }, offset);
}

/** Preserve the legacy array contract; completeness-aware callers use the result. */
async function getReferences(
  ids: Identifiers,
  title?: string,
  options: SourceRequestOptions = {},
): Promise<RefItem[] | null> {
  const result = await getReferencesResult(ids, title, options);
  return result.items.length ? result.items : null;
}

async function getCitations(
  ids: Identifiers,
  offset = 0,
  limit = 25,
  options: SourceRequestOptions = {},
): Promise<PagedRefs | null> {
  const pid = pidFromIdentifiers(ids);
  if (!pid) return null;
  const url = `${GRAPH_API}/paper/${encodeURIComponent(pid)}/citations?offset=${offset}&limit=${limit}&fields=${FIELDS}`;
  const res = await http.getJSON<any>(url, {
    ...options,
    headers: authHeaders(),
  });
  if (!res?.data) return null;
  const items: RefItem[] = res.data
    .filter((entry: any) => entry?.citingPaper)
    .map((entry: any) => mapPaper(entry.citingPaper));
  return { items, nextOffset: res.next, total: undefined };
}

async function getRelated(
  ids: Identifiers,
  limit = 40,
  options: SourceRequestOptions = {},
): Promise<RefItem[] | null> {
  const pid = pidFromIdentifiers(ids);
  if (!pid) return null;
  const fields = "title,year,authors,abstract,externalIds,venue,citationCount";
  const bounded = relatedLimit(limit);
  const url = `${RECOMMENDATIONS_API}/papers/forpaper/${encodeURIComponent(pid)}?fields=${fields}&limit=${bounded}`;
  const res = await http.getJSON<any>(url, {
    ...options,
    headers: authHeaders(),
  });
  const list: unknown = res?.recommendedPapers;
  if (!Array.isArray(list)) return null;
  const refs: RefItem[] = [];
  list.slice(0, bounded).forEach((item, index) => {
    if (!item || typeof item !== "object") return;
    try {
      const ref = mapPaper(item);
      if (!ref.title && !Object.values(ref.identifiers).some(Boolean)) return;
      refs.push(withRelatedRank(ref, index + 1));
    } catch (error) {
      ztoolkit.log("[semanticscholar] invalid related record", error);
    }
  });
  return refs.length || !list.length ? refs : null;
}

export const semanticscholar: MetaSource = {
  id: "semanticscholar",
  getInfoByDOI,
  getInfoByArXiv,
  getInfoByPMID,
  getInfoByTitle,
  getReferences,
  getReferencesResult,
  getCitations,
  getRelated,
};
