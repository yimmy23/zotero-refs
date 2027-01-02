import { getSecret } from "../utils/credentials";
import { cleanText, identifierKey } from "../core/text";
import { http } from "../core/http";
import { relatedLimit, withRelatedRank } from "../core/related";
import type {
  CitationQuery,
  Identifiers,
  MetaSource,
  PagedRefs,
  ReferenceResult,
  RefItem,
  SourceRequestOptions,
} from "../core/types";

/**
 * OpenAlex (api.openalex.org) — fully open scholarly catalog. Basic queries work without a key; an optional API key raises
 * the account budget. The historical mailto polite pool is no longer used.
 *
 * Work ids are stored bare (e.g. "W2741809807", no URL prefix) in
 * `identifiers.openAlex`.
 */

const BASE = "https://api.openalex.org";

const SELECT =
  "id,doi,title,display_name,publication_year,publication_date," +
  "authorships,primary_location,cited_by_count,ids,open_access," +
  "abstract_inverted_index,type,is_retracted";
const FULL_SELECT = `${SELECT},referenced_works,related_works`;
/**
 * Lean projection for graph-node hydration: no abstracts / institutions /
 * locations (a graph node shows title · year · citations, nothing more).
 * Cuts the payload of a 200-reference hydration by roughly an order of
 * magnitude.
 */
const GRAPH_SELECT =
  "id,doi,title,display_name,publication_year,authorships,cited_by_count,ids,type,is_retracted";
/** What a list row can still lack. A byline is only asked for where needed. */
const ROW_SELECT =
  "id,doi,title,display_name,publication_year,primary_location," +
  "cited_by_count,ids,open_access,type,is_retracted";

/** Who cites whom, and nothing else. */
const LINK_SELECT = "id,doi,ids,cited_by_count,referenced_works";

/** OpenAlex takes up to 100 values in one filter and returns 100 a page. */
const BATCH = 100;
/** Long DOIs end a batch earlier, so that the address stays acceptable. */
const MAX_VALUES_LENGTH = 6000;
/** Results that can be reached page by page. */
const MAX_PAGED = 10_000;

const TYPE_MAP: Record<string, string> = {
  article: "journalArticle",
  preprint: "preprint",
  book: "book",
  "book-chapter": "bookSection",
  dissertation: "thesis",
};

/** A key that OpenAlex doesn't know: as if there were none, until it changes. */
let refused = "";

/**
 * Keep API keys in a header, out of URLs and URL-based debug messages. What a
 * key is refused for is asked once more without it.
 */
async function getJSON(url: string, options: SourceRequestOptions = {}) {
  const key = await getSecret("openAlexApiKey");
  if (key && key !== refused) {
    const result = await http.getJSONResult<any>(url, {
      ...options,
      headers: { Authorization: `Bearer ${key}` },
    });
    if (result.ok) return result.data;
    const { status } = result.error;
    if (status !== 401 && status !== 403) return null;
    // 403: not activated yet. That can change, so only a 401 is remembered.
    if (status === 401) refused = key;
  }
  return http.getJSON<any>(url, options);
}

/** "https://openalex.org/W123..." -> "W123..." (also passes bare ids through) */
function bareId(id?: string): string | undefined {
  if (!id) return undefined;
  const parts = id.split("/");
  return parts[parts.length - 1] || undefined;
}

/** "https://doi.org/10.x/y" -> "10.x/y" */
function stripDOI(doi?: string): string | undefined {
  if (!doi) return undefined;
  return doi.replace(/^https?:\/\/doi\.org\//i, "");
}

/** "https://pubmed.ncbi.nlm.nih.gov/12345678" -> "12345678" */
function extractPMID(url?: string): string | undefined {
  if (!url) return undefined;
  const m = url.match(/(\d+)\/?$/);
  return m ? m[1] : undefined;
}

/** Rebuild plaintext abstract from OpenAlex's inverted-index encoding. */
function reconstructAbstract(
  inverted?: Record<string, number[]>,
): string | undefined {
  if (!inverted) return undefined;
  const positions: Array<[number, string]> = [];
  for (const word in inverted) {
    for (const pos of inverted[word]) {
      positions.push([pos, word]);
    }
  }
  if (!positions.length) return undefined;
  positions.sort((a, b) => a[0] - b[0]);
  return positions.map((p) => p[1]).join(" ");
}

function mapWork(w: any): RefItem {
  const openAlexId = bareId(w.id);
  const doi = stripDOI(w.doi);
  const pmid = extractPMID(w.ids?.pmid);

  const identifiers: Identifiers = {};
  if (openAlexId) identifiers.openAlex = openAlexId;
  if (doi) identifiers.DOI = doi;
  if (pmid) identifiers.PMID = pmid;

  const authors: string[] = Array.isArray(w.authorships)
    ? w.authorships
        .map((a: any) => cleanText(a.author?.display_name))
        .filter(Boolean)
    : [];
  // List endpoints cap the byline at 100; the cap's final author still has
  // author_position=middle. Never promote that member to a last-author claim.
  const authorsTruncated =
    w.is_authors_truncated === true ||
    (Array.isArray(w.authorships) &&
      (authors.length !== w.authorships.length ||
        (w.authorships.length >= 100 &&
          !w.authorships.some((a: any) => a.author_position === "last"))));
  // Only an explicit flag establishes correspondence. author_position=last
  // is a byline position and must never become a corresponding-author claim.
  const correspondingAuthors: string[] = Array.isArray(w.authorships)
    ? w.authorships
        .filter((a: any) => a.is_corresponding === true)
        .map((a: any) => cleanText(a.author?.display_name))
        .filter(Boolean)
    : [];

  const oaUrl: string | undefined = w.open_access?.oa_url || undefined;
  const url = doi ? `https://doi.org/${doi}` : w.id;

  return {
    identifiers,
    title: cleanText(w.title || w.display_name),
    authors,
    authorsTruncated: authorsTruncated || undefined,
    correspondingAuthors: correspondingAuthors.length
      ? correspondingAuthors
      : undefined,
    year: w.publication_year != null ? String(w.publication_year) : undefined,
    publishDate: w.publication_date,
    issn: cleanText(w.primary_location?.source?.issn_l),
    primaryVenue: cleanText(w.primary_location?.source?.display_name),
    citationCount:
      typeof w.cited_by_count === "number" ? w.cited_by_count : undefined,
    // A zero there mostly means that nobody has looked.
    referenceCount: w.referenced_works_count || undefined,
    oaUrl,
    url,
    abstract: reconstructAbstract(w.abstract_inverted_index),
    retracted: w.is_retracted === true ? true : undefined,
    source: "openalex",
    type: TYPE_MAP[w.type] || "journalArticle",
  };
}

/** work.id -> full REST path used for /works/{id} single-work lookups */
function workPathFromIds(ids: Identifiers): string | undefined {
  if (ids.openAlex) return `${BASE}/works/${encodeURIComponent(ids.openAlex)}`;
  const doi = ids.DOI || arXivDOI(ids);
  if (doi) return `${BASE}/works/https://doi.org/${encodeURIComponent(doi)}`;
  if (ids.PMID) return `${BASE}/works/pmid:${encodeURIComponent(ids.PMID)}`;
  return undefined;
}

/** arXiv registers a DOI for every paper it holds. */
function arXivDOI(ids: Identifiers): string | undefined {
  return ids.arXiv
    ? `10.48550/arxiv.${identifierKey("arXiv", ids.arXiv)}`
    : undefined;
}

/** A hydrated OpenAlex work plus its referenced/related work ids. */
export interface OAWork {
  ref: RefItem;
  referencedWorks: string[];
  relatedWorks: string[];
}

/** Fetch a work (by openAlex/DOI/PMID id) with its full graph edges. */
export async function getWorkFull(
  ids: Identifiers,
  options: SourceRequestOptions = {},
): Promise<OAWork | null> {
  const path = workPathFromIds(ids);
  if (!path) return null;
  const url = `${path}?select=${FULL_SELECT}`;
  const w = await getJSON(url, options);
  if (!w || !w.id) return null;
  return {
    ref: mapWork(w),
    referencedWorks: Array.isArray(w.referenced_works)
      ? (w.referenced_works
          .map((u: string) => bareId(u))
          .filter(Boolean) as string[])
      : [],
    relatedWorks: Array.isArray(w.related_works)
      ? (w.related_works
          .map((u: string) => bareId(u))
          .filter(Boolean) as string[])
      : [],
  };
}

/** Hydrate a list of bare OpenAlex work ids, a hundred per request. */
export async function getWorksBatch(
  wids: string[],
  withRefs = false,
  opts: { lean?: boolean } & SourceRequestOptions = {},
): Promise<Map<string, { ref: RefItem; referencedWorks: string[] }>> {
  const result = new Map<string, { ref: RefItem; referencedWorks: string[] }>();
  const base = opts.lean ? GRAPH_SELECT : SELECT;
  const select = withRefs ? `${base},referenced_works` : base;
  const urls: string[] = [];
  for (let i = 0; i < wids.length; i += BATCH) {
    const batch = wids.slice(i, i + BATCH).filter(Boolean);
    if (!batch.length) continue;
    urls.push(
      `${BASE}/works?filter=openalex_id:${batch.join(
        "|",
      )}&per-page=${BATCH}&select=${select}`,
    );
  }
  // pages in parallel — the per-host gate already bounds concurrency
  const pages = await Promise.all(urls.map((u) => getJSON(u, opts)));
  for (const res of pages) {
    const results: any[] = res?.results;
    if (!Array.isArray(results)) continue;
    for (const w of results) {
      const id = typeof w?.id === "string" && bareId(w.id);
      if (!id) continue;
      try {
        result.set(id, {
          ref: mapWork(w),
          referencedWorks:
            withRefs && Array.isArray(w.referenced_works)
              ? (w.referenced_works
                  .map((u: string) => bareId(u))
                  .filter(Boolean) as string[])
              : [],
        });
      } catch (error) {
        ztoolkit.log("[openalex] invalid batch record", error);
      }
    }
  }
  return result;
}

/** The filter that finds a paper, and its value. */
function lookupKey(ids: Identifiers): string | undefined {
  const doi = identifierKey("DOI", ids.DOI || arXivDOI(ids) || "");
  // `|` and `,` separate values and filters. One of them, or something that
  // is no DOI at all, would spoil the answer for all the others.
  if (/^10\.\d{4,9}\/[^\s|,]+$/.test(doi)) return `doi:${doi}`;
  const pmid = identifierKey("PMID", ids.PMID || "");
  return /^\d{1,9}$/.test(pmid) ? `pmid:${pmid}` : undefined;
}

/**
 * Ask about many papers at once, a hundred per request. `keys` name them,
 * and `take` gets each record with the places of the keys it answers. False
 * when a request failed, so that asking again may bring more.
 */
async function askMany(
  keys: ReadonlyArray<string | undefined>,
  select: (rows: number[]) => string,
  take: (work: any, rows: number[]) => void,
  options: SourceRequestOptions,
): Promise<boolean> {
  // Several entries can name one paper.
  const wanted = new Map<string, number[]>();
  keys.forEach((key, row) => {
    if (!key) return;
    const rows = wanted.get(key);
    if (rows) rows.push(row);
    else wanted.set(key, [row]);
  });
  const batches: Array<{ filter: string; values: string[]; rows: number[] }> =
    [];
  for (const filter of ["openalex_id", "doi", "pmid"]) {
    let length = Infinity;
    for (const [key, rows] of wanted) {
      if (!key.startsWith(`${filter}:`)) continue;
      const value = encodeURIComponent(key.slice(filter.length + 1));
      let batch = batches.at(-1);
      if (
        !batch ||
        batch.values.length >= BATCH ||
        length + value.length > MAX_VALUES_LENGTH
      ) {
        batch = { filter, values: [], rows: [] };
        batches.push(batch);
        length = 0;
      }
      batch.values.push(value);
      batch.rows.push(...rows);
      length += value.length + 1;
    }
  }
  const answers = await Promise.all(
    batches.map(({ filter, values, rows }) =>
      getJSON(
        `${BASE}/works?filter=${filter}:${values.join("|")}&per-page=${BATCH}` +
          `&select=${select(rows)}`,
        options,
      ),
    ),
  );
  let complete = true;
  for (const answer of answers) {
    if (!Array.isArray(answer?.results)) {
      complete = false;
      continue;
    }
    for (const work of answer.results) {
      try {
        const names = [
          `openalex_id:${bareId(work.id)}`,
          `doi:${identifierKey("DOI", stripDOI(work.doi) || "")}`,
          `pmid:${extractPMID(work.ids?.pmid) || ""}`,
        ];
        const rows = names.flatMap((name) => wanted.get(name) ?? []);
        if (rows.length) take(work, rows);
      } catch (error) {
        ztoolkit.log("[openalex] invalid record in a lookup", error);
      }
    }
  }
  return complete;
}

/** What a lookup of many papers brought. */
export interface WorkLookup {
  /** In the order of the question; undefined where OpenAlex knows nothing. */
  works: Array<RefItem | undefined>;
  /** False when a request failed, so that asking again may bring more. */
  complete: boolean;
}

/**
 * Look many papers up at once by DOI or PubMed ID. Only a paper that is
 * `nameless` needs its authors; their affiliations make up most of an answer.
 */
export async function lookUpWorks(
  papers: Array<{ identifiers: Identifiers; nameless?: boolean }>,
  options: SourceRequestOptions = {},
): Promise<WorkLookup> {
  const works: WorkLookup["works"] = papers.map(() => undefined);
  const complete = await askMany(
    papers.map(({ identifiers }) => lookupKey(identifiers)),
    (rows) =>
      rows.some((row) => papers[row].nameless)
        ? `${ROW_SELECT},authorships`
        : ROW_SELECT,
    (work, rows) => {
      const ref = mapWork(work);
      for (const row of rows) works[row] ??= ref;
    },
    options,
  );
  return { works, complete };
}

/**
 * What OpenAlex itself has on the list of a paper (`paper` is its id there),
 * without the works that are `known`: one free request and, if anything is
 * left, one batch. Undefined when a request failed.
 */
export async function lookUpReferences(
  paper: string,
  known: ReadonlySet<string | undefined>,
  options: SourceRequestOptions = {},
): Promise<RefItem[] | undefined> {
  const own = await getJSON(
    `${BASE}/works/${encodeURIComponent(paper)}?select=id,referenced_works`,
    options,
  );
  if (!Array.isArray(own?.referenced_works)) return undefined;
  const rest = (own.referenced_works as string[])
    .map((id) => bareId(id))
    .filter((id) => id && !known.has(id))
    .slice(0, BATCH);
  const works: RefItem[] = [];
  const complete = await askMany(
    rest.map((id) => `openalex_id:${id}`),
    () => `${ROW_SELECT},authorships`,
    (work) => void works.push(mapWork(work)),
    options,
  );
  return complete ? works : undefined;
}

/** What a paper cites, by the ids of OpenAlex. */
export interface CitedWorks {
  id?: string;
  /** How often the paper itself is cited. */
  cited?: number;
  cites: readonly string[];
}

const citedKey = (ids: Identifiers) =>
  /^W\d+$/.test(ids.openAlex ?? "")
    ? `openalex_id:${ids.openAlex}`
    : lookupKey(ids);

/** Is there a name by which OpenAlex may know the paper? */
export const canLookUp = (ids: Identifiers) => !!citedKey(ids);

/** Look up what each of these papers cites. */
export async function lookUpCited(
  papers: Identifiers[],
  options: SourceRequestOptions = {},
): Promise<{ works: Array<CitedWorks | undefined>; complete: boolean }> {
  const works: Array<CitedWorks | undefined> = papers.map(() => undefined);
  const complete = await askMany(
    papers.map(citedKey),
    () => LINK_SELECT,
    ({ id, cited_by_count: cited, referenced_works: cites }, rows) => {
      const work: CitedWorks = {
        id: bareId(id),
        cited: typeof cited === "number" ? cited : undefined,
        cites: Array.isArray(cites)
          ? cites.flatMap((one: unknown) =>
              typeof one === "string" ? (bareId(one) ?? []) : [],
            )
          : [],
      };
      for (const row of rows) works[row] ??= work;
    },
    options,
  );
  return { works, complete };
}

/** Words for a search filter: OpenAlex reads signs and AND/OR/NOT as syntax. */
function searchWords(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}-]+/gu, " ")
    .trim();
}

async function getReferencesResult(
  ids: Identifiers,
  _title?: string,
  options?: SourceRequestOptions,
): Promise<ReferenceResult> {
  const full = await getWorkFull(ids, options);
  if (!full) return { items: [], status: "unavailable" };
  if (!full.referencedWorks.length) return { items: [], status: "empty" };
  const batch = await getWorksBatch(full.referencedWorks, false, options);
  const items: RefItem[] = [];
  // A batch can fail independently. Preserve the original positions and never
  // turn missing records into blank citations in the persistent API/FUSED cache.
  full.referencedWorks.forEach((wid, index) => {
    const ref = batch.get(wid)?.ref;
    if (!ref) return;
    const title = ref.title || ref.identifiers.DOI || ref.identifiers.PMID;
    if (!title) return;
    const byline = ref.authors[0] ? `${ref.authors[0]} et al., ` : "";
    items.push({
      ...ref,
      number: index + 1,
      text: `${byline}${ref.year || "n.d."}, ${title}`,
    });
  });
  if (items.length === full.referencedWorks.length)
    return { items, status: "ok" };
  return {
    items,
    status: items.length ? "partial" : "unavailable",
    error: { kind: "unavailable", recoverable: true },
  };
}

export const openalex: MetaSource & {
  getInfoByDOI(
    doi: string,
    options?: SourceRequestOptions,
  ): Promise<RefItem | null>;
  getInfoByPMID(
    pmid: string,
    options?: SourceRequestOptions,
  ): Promise<RefItem | null>;
  getInfoByTitle(
    title: string,
    refText?: string,
    options?: SourceRequestOptions,
  ): Promise<RefItem | null>;
  getReferences(
    ids: Identifiers,
    title?: string,
    options?: SourceRequestOptions,
  ): Promise<RefItem[] | null>;
  getCitations(
    ids: Identifiers,
    offset?: number,
    limit?: number,
    options?: SourceRequestOptions,
    query?: CitationQuery,
  ): Promise<PagedRefs | null>;
  getRelated(
    ids: Identifiers,
    limit?: number,
    optionsOrContinue?: SourceRequestOptions | (() => boolean),
    options?: SourceRequestOptions,
  ): Promise<RefItem[] | null>;
} = {
  id: "openalex",

  async getInfoByDOI(
    doi: string,
    options?: SourceRequestOptions,
  ): Promise<RefItem | null> {
    const url = `${BASE}/works/https://doi.org/${encodeURIComponent(doi)}?select=${SELECT}`;
    const w = await getJSON(url, options);
    if (!w || !w.id) return null;
    return mapWork(w);
  },

  async getInfoByPMID(
    pmid: string,
    options?: SourceRequestOptions,
  ): Promise<RefItem | null> {
    const url = `${BASE}/works/pmid:${encodeURIComponent(pmid)}?select=${SELECT}`;
    const w = await getJSON(url, options);
    if (!w || !w.id) return null;
    return mapWork(w);
  },

  async getInfoByTitle(
    title: string,
    _refText?: string,
    options?: SourceRequestOptions,
  ): Promise<RefItem | null> {
    const cleaned = title.replace(/,/g, "");
    const url = `${BASE}/works?filter=title.search:${encodeURIComponent(
      cleaned,
    )}&per-page=3&select=${SELECT}`;
    const res = await getJSON(url, options);
    const results: any[] = res?.results;
    if (!Array.isArray(results) || !results.length) return null;
    return mapWork(results[0]);
  },

  getReferencesResult,
  async getReferences(
    ids: Identifiers,
    title?: string,
    options?: SourceRequestOptions,
  ): Promise<RefItem[] | null> {
    const { items } = await getReferencesResult(ids, title, options);
    return items.length ? items : null;
  },

  async getCitations(
    ids: Identifiers,
    offset = 0,
    limit = 25,
    options: SourceRequestOptions = {},
    query: CitationQuery = {},
  ): Promise<PagedRefs | null> {
    let wid = ids.openAlex;
    if (!wid) {
      const path = workPathFromIds(ids);
      const work = path && (await getJSON(`${path}?select=id`, options));
      wid = work ? bareId(work.id) : undefined;
    }
    if (!wid) return null;
    const words = searchWords(query.words || "");
    const filter = [
      `cites:${wid}`,
      query.reviews && "type:review",
      // Last, because a comma may belong to the words of a search.
      words && `title_and_abstract.search:${encodeURIComponent(words)}`,
    ].filter(Boolean);
    const page = Math.floor(offset / limit) + 1;
    const url =
      `${BASE}/works?filter=${filter.join(",")}&per-page=${limit}&page=${page}` +
      `&sort=${query.newest ? "publication_date" : "cited_by_count"}:desc&select=${SELECT}`;
    const res = await getJSON(url, options);
    const results: any[] = res?.results;
    if (!Array.isArray(results)) return null;
    const items = results.map((w) => mapWork(w));
    const total: number | undefined = res.meta?.count;
    const next = offset + items.length;
    return {
      items,
      total,
      nextOffset:
        items.length && next < Math.min(total ?? Infinity, MAX_PAGED)
          ? next
          : undefined,
    };
  },

  async getRelated(
    ids: Identifiers,
    limit = 40,
    optionsOrContinue: SourceRequestOptions | (() => boolean) = {},
    options: SourceRequestOptions = {},
  ): Promise<RefItem[] | null> {
    const shouldContinue =
      typeof optionsOrContinue === "function" ? optionsOrContinue : () => true;
    if (typeof optionsOrContinue !== "function") options = optionsOrContinue;
    const path = workPathFromIds(ids);
    if (!path || !shouldContinue()) return null;
    const bounded = relatedLimit(limit);
    // Keep the raw list: hydrating fewer works must not renumber later ranks.
    const full = await getJSON(`${path}?select=id,related_works`, options);
    if (!shouldContinue() || !full?.id || !Array.isArray(full.related_works))
      return null;
    const ranked = full.related_works
      .slice(0, bounded)
      .map((id: unknown, index: number) => ({
        wid: typeof id === "string" ? bareId(id) : undefined,
        rank: index + 1,
      }))
      .filter(
        (entry: { wid?: string }) => entry.wid && /^W\d+$/.test(entry.wid),
      );
    if (!ranked.length) return full.related_works.length ? null : [];
    if (!shouldContinue()) return null;
    const wids = [
      ...new Set(ranked.map((entry: { wid: string }) => entry.wid)),
    ];
    const result = await getJSON(
      `${BASE}/works?filter=openalex_id:${wids.join("|")}&per-page=${bounded}&select=${SELECT}`,
      options,
    );
    if (!shouldContinue() || !Array.isArray(result?.results)) return null;
    const batch = new Map<string, RefItem>();
    for (const work of result.results.slice(0, bounded)) {
      if (typeof work?.id !== "string") continue;
      const wid = bareId(work.id);
      if (!wid || !wids.includes(wid) || batch.has(wid)) continue;
      try {
        batch.set(wid, mapWork(work));
      } catch (error) {
        ztoolkit.log("[openalex] invalid related record", error);
      }
    }
    const refs: RefItem[] = [];
    for (const { wid, rank } of ranked) {
      const hit = batch.get(wid);
      if (hit) refs.push(withRelatedRank(hit, rank));
    }
    // A known non-empty recommendation list with no hydrated records is not
    // evidence that the provider has no recommendations.
    return refs.length ? refs : null;
  },
};
