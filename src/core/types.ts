import type { PaperQuery } from "./subject";

/**
 * Shared data contracts for the whole plugin.
 * Every module (sources, pdf parser, UI) speaks RefItem.
 */

export type SourceID =
  | "pdf"
  | "crossref"
  | "semanticscholar"
  | "openalex"
  | "arxiv"
  | "pubmed"
  | "europepmc"
  | "cnki"
  /** 国家哲学社会科学文献中心, www.ncpssd.cn */
  | "ncpssd"
  /** answers 410 since 2026 and is not asked; saved answers still name it */
  | "readpaper"
  | "connectedpapers"
  | "unpaywall"
  | "zotero";

export interface Identifiers {
  DOI?: string;
  arXiv?: string;
  PMID?: string;
  /** CNKI detail page URL */
  CNKI?: string;
  /** OpenAlex work id, e.g. W2741809807 */
  openAlex?: string;
  /** Semantic Scholar paperId */
  s2?: string;
  [key: string]: string | undefined;
}

/**
 * A reference / paper record. Produced by the PDF parser (text + identifiers
 * + anchor position) and enriched by metadata sources.
 */
export interface RefItem {
  identifiers: Identifiers;
  title?: string;
  authors: string[];
  /** A source omitted byline members; the final listed author is not the last author. */
  authorsTruncated?: boolean;
  /** Explicitly identified first/co-first authors; never inferred from the tail. */
  firstAuthors?: string[];
  /** Explicitly identified corresponding authors, including co-corresponding. */
  correspondingAuthors?: string[];
  /** zotero item type guess: journalArticle / preprint / ... */
  type?: string;
  /** raw reference string as it appears in the bibliography */
  text?: string;
  /** Original citation evidence used to retain a local edit across refreshes. */
  editBase?: string[];
  year?: string;
  url?: string;
  /** open-access PDF url if known */
  oaUrl?: string;
  /** reference number in the bibliography, 1-based */
  number?: number;
  abstract?: string;
  publishDate?: string;
  primaryVenue?: string;
  /** The journal as it abbreviates itself. */
  venueShort?: string;
  volume?: string;
  issue?: string;
  /** As printed, "101-108"; `page` below is one of the PDF. */
  pages?: string;
  issn?: string;
  /** which source produced this metadata */
  source?: SourceID;
  /** extra line shown under the authors, e.g. citation context */
  description?: string;
  citationCount?: number;
  /** Who counted, if not the source of the record itself. */
  countedBy?: SourceID;
  referenceCount?: number;
  /** references of this record (when a source returns the full list) */
  references?: RefItem[];
  /** matched local zotero item id (0 = none) */
  libItemID?: number;
  /** PDF anchor position of the reference entry (PDF source only) */
  x?: number;
  y?: number;
  /** 0-based PDF page index of the anchor (PDF source only) */
  page?: number;
  /** An online source lists it, but it was not read from the PDF. */
  onlineOnly?: boolean;
  /** flagged as retracted by a metadata source (OpenAlex / PubMed) */
  retracted?: boolean;
}

/** Request policy shared by registry, providers and the HTTP layer. */
export interface SourceRequestOptions {
  /** Refresh skips cached reads, replaces successful entries, and still deduplicates. */
  cachePolicy?: "default" | "refresh" | "no-store";
  /** Absolute deadline in milliseconds; includes queueing and retry waits. */
  deadline?: number;
  /** One of many papers: who asks for a captcha is not asked any further. */
  bulk?: boolean;
}

export interface RequestFailure {
  kind:
    | "not_found"
    | "rate_limited"
    | "unavailable"
    | "deadline"
    | "invalid_response"
    | "pagination";
  recoverable: boolean;
  status?: number;
  /** Earliest server-permitted retry time (absolute milliseconds). */
  retryAt?: number;
}

/** A reference list whose completeness survives the provider boundary. */
export interface ReferenceResult {
  items: RefItem[];
  status: "ok" | "empty" | "partial" | "unavailable" | "rate_limited";
  /** Retryable page offset; omitted when the server supplied no usable cursor. */
  nextOffset?: number;
  error?: RequestFailure;
}

/**
 * Which of the papers that cite a work are wanted: by default all of them,
 * the most cited first. Only OpenAlex can answer anything else.
 */
export interface CitationQuery {
  /** The latest first. */
  newest?: boolean;
  /** Reviews only. */
  reviews?: boolean;
  /** Words that the title or the abstract must contain. */
  words?: string;
}

/** Paged result for citations ("cited by") queries. */
export interface PagedRefs {
  items: RefItem[];
  total?: number;
  nextOffset?: number;
}

/**
 * A metadata source. All methods return null when the source cannot answer
 * (not found / network error already logged). Methods are optional —
 * a source implements only what its API supports.
 */
export interface MetaSource {
  id: SourceID;
  /** single-record metadata lookups (used by the hover popup) */
  getInfoByDOI?(
    doi: string,
    options?: SourceRequestOptions,
  ): Promise<RefItem | null>;
  getInfoByArXiv?(
    arxiv: string,
    options?: SourceRequestOptions,
  ): Promise<RefItem | null>;
  getInfoByPMID?(
    pmid: string,
    options?: SourceRequestOptions,
  ): Promise<RefItem | null>;
  /** title search; refText available for fuzzy/validation use */
  getInfoByTitle?(
    title: string,
    refText?: string,
    options?: SourceRequestOptions,
  ): Promise<RefItem | null>;
  /** the paper that a citation means, by its title, authors and year */
  getInfoByReference?(
    ref: RefItem,
    options?: SourceRequestOptions,
  ): Promise<RefItem | null>;
  /** full reference list of a work; `paper` tells it from its namesakes */
  getReferences?(
    ids: Identifiers,
    title?: string,
    options?: SourceRequestOptions,
    paper?: PaperQuery,
  ): Promise<RefItem[] | null>;
  /** Optional completeness-aware list; legacy array callers remain supported. */
  getReferencesResult?(
    ids: Identifiers,
    title?: string,
    options?: SourceRequestOptions,
  ): Promise<ReferenceResult>;
  /** works citing this work */
  getCitations?(
    ids: Identifiers,
    offset?: number,
    limit?: number,
    options?: SourceRequestOptions,
  ): Promise<PagedRefs | null>;
  /** recommended / related works */
  getRelated?(
    ids: Identifiers,
    limit?: number,
    options?: SourceRequestOptions,
  ): Promise<RefItem[] | null>;
}

/** short display names for source ids (popup dot tooltips, count line, …) */
export const SOURCE_NAME: Record<string, string> = {
  crossref: "Crossref",
  semanticscholar: "Semantic Scholar",
  openalex: "OpenAlex",
  pubmed: "PubMed",
  europepmc: "Europe PMC",
  readpaper: "ReadPaper",
  connectedpapers: "Connected Papers",
  cnki: "CNKI",
  CNKI: "CNKI",
  ncpssd: "国家哲学社会科学文献中心",
  arxiv: "arXiv",
  arXiv: "arXiv",
  zotero: "Zotero",
  Zotero: "Zotero",
  pdf: "PDF",
};
