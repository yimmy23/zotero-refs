import { isChinese, titlesMatch } from "../core/text";
import type { PaperQuery } from "../core/subject";
import { SOURCE_NAME } from "../core/types";
import {
  RELATED_SOURCES,
  fuseRelated,
  relatedLimit,
  snapshotRelatedRefs,
} from "../core/related";
import type { RelatedResult, RelatedSnapshot } from "../core/related";
import { getString } from "../utils/locale";
import type {
  CitationQuery,
  Identifiers,
  MetaSource,
  PagedRefs,
  RefItem,
  SourceRequestOptions,
  ReferenceResult,
} from "../core/types";
import { arxiv } from "./arxiv";
import { cnki } from "./cnki";
import { connectedpapers } from "./connectedpapers";
import { crossref } from "./crossref";
import { ncpssd } from "./ncpssd";
import { openalex } from "./openalex";
import { pubmed } from "./pubmed";
import { semanticscholar } from "./semanticscholar";

export const sources = {
  crossref,
  semanticscholar,
  openalex,
  arxiv,
  pubmed,
  cnki,
  ncpssd,
  connectedpapers,
} satisfies Record<string, MetaSource>;

export {
  canLookUp,
  lookUpCited,
  lookUpReferences,
  lookUpWorks,
} from "./openalex";
export type { CitedWorks } from "./openalex";

export type According = "arXiv" | "DOI" | "PMID" | "Title";

/** One of those who can be asked. `counts`: false if it knows no citations. */
export type Question = (() => Promise<RefItem | null>) & { counts?: false };

/**
 * Who can be asked about a paper, in the order in which to ask: who knows
 * most and costs least comes first.
 */
export function infoCandidates(ref: RefItem): {
  according: According;
  thunks: Question[];
} {
  const ids = ref.identifiers;
  const title = ref.title || ref.text || "";
  const exact = (lookup: () => Promise<RefItem | null>) => async () => {
    const info = await lookup();
    return info && titlesMatch(info.title, title) ? info : null;
  };
  const cited = { ...ref, title };
  // CNKI goes first: it has most of them, and says how often they are cited.
  const chinese: Question[] = isChinese(title)
    ? [
        exact(() => cnki.getInfoByReference!(cited)),
        Object.assign(
          exact(() => ncpssd.getInfoByReference!(cited)),
          { counts: false as const },
        ),
      ]
    : [];
  if (ids.arXiv) {
    const arXiv = ids.arXiv;
    return {
      according: "arXiv",
      thunks: [
        () => arxiv.getInfoByArXiv!(arXiv),
        () => semanticscholar.getInfoByArXiv!(arXiv),
      ],
    };
  }
  if (ids.DOI) {
    const DOI = ids.DOI;
    return {
      according: "DOI",
      thunks: [
        // A single work costs nothing there, and it mostly has everything.
        () => openalex.getInfoByDOI!(DOI),
        ...(ids.PMID ? [() => pubmed.getInfoByPMID(ids.PMID!)] : []),
        () => crossref.getInfoByDOI!(DOI),
        () => semanticscholar.getInfoByDOI!(DOI),
        // Chinese DOIs are mostly registered where none of these looks.
        ...chinese,
      ],
    };
  }
  if (ids.PMID) {
    const PMID = ids.PMID;
    return {
      according: "PMID",
      thunks: [
        () => openalex.getInfoByPMID!(PMID),
        () => pubmed.getInfoByPMID!(PMID),
        () => semanticscholar.getInfoByPMID!(PMID),
      ],
    };
  }
  if (chinese.length) return { according: "Title", thunks: chinese };
  const refText = ref.text;
  return {
    according: "Title",
    thunks: [
      exact(() => crossref.getInfoByTitle!(title, refText)),
      // PubMed by [Title]: only answers for MEDLINE-indexed papers, but
      // when it does its abstract coverage beats every other source
      exact(() => pubmed.getInfoByTitle(title)),
      exact(() => semanticscholar.getInfoByTitle!(title, refText)),
      exact(() => connectedpapers.getInfoByTitle!(title, refText)),
      // A search uses up far more of what it allows than all the others.
      exact(() => openalex.getInfoByTitle!(title, refText)),
    ],
  };
}

/**
 * Reference list of a paper through web APIs.
 * Fallback chain: Crossref -> Semantic Scholar -> OpenAlex -> CNKI (Chinese).
 * Returns the source id used along with the references.
 */
export type ReferenceAPIResult = Omit<ReferenceResult, "items"> & {
  refs: RefItem[];
  source: string;
};

export async function getReferencesByAPI(
  paper: PaperQuery,
  onStatus?: (msg: string) => void,
  options: SourceRequestOptions = {},
): Promise<ReferenceAPIResult | null> {
  options = { ...options, deadline: options.deadline ?? Date.now() + 30000 };
  let incomplete: ReferenceAPIResult | null = null;
  /** `after`: how many sources are still to come, and need time as well. */
  const lookup = async (
    src: MetaSource,
    ids: Identifiers,
    title: string,
    after = 0,
  ) => {
    const now = Date.now();
    const own = {
      ...options,
      deadline: now + (options.deadline! - now) / (after + 1),
    };
    if (src.getReferencesResult) {
      const { items, ...state } = await src.getReferencesResult(
        ids,
        title,
        own,
      );
      const result = { ...state, refs: items, source: src.id };
      if (state.status === "ok" && items.length) return result;
      // Keep the largest usable partial list. Ties preserve source order
      // (and the original retry cursor), while a complete answer always wins.
      if (
        (state.status === "partial" &&
          (!incomplete || items.length > incomplete.refs.length)) ||
        (!incomplete && state.error)
      )
        incomplete = result;
      return null;
    }
    const refs = await src.getReferences?.(ids, title, own, paper);
    return refs?.length
      ? { refs, source: src.id, status: "ok" as const }
      : null;
  };
  const { title, identifiers: ids } = paper;

  if (ids.DOI || ids.PMID || ids.arXiv || ids.s2 || ids.openAlex) {
    // Crossref only knows DOIs; S2 / OpenAlex resolve PMID and arXiv too
    const chain = ids.DOI
      ? [crossref, semanticscholar, openalex]
      : [semanticscholar, openalex];
    for (const [at, src] of chain.entries()) {
      onStatus?.(
        getString("panel-requesting-source", {
          args: { source: SOURCE_NAME[src.id] || src.id },
        }),
      );
      try {
        const after = chain.length - 1 - at;
        const result = await lookup(src, ids, title, after);
        if (result) return result;
      } catch (e) {
        ztoolkit.log(`[sources] ${src.id} references failed`, e);
      }
    }
  }
  if (isChinese(title) || ids.CNKI) {
    onStatus?.(
      getString("panel-requesting-source", { args: { source: "CNKI" } }),
    );
    try {
      const result = await lookup(cnki, ids, title);
      if (result) return result;
    } catch (e) {
      ztoolkit.log("[sources] cnki references failed", e);
    }
  }
  // last try: resolve DOI by title then crossref/s2
  if (!ids.DOI && title && !isChinese(title)) {
    const doi = await resolveDOIByTitle(
      { identifiers: ids, title, authors: paper.authors(), year: paper.year },
      options,
    );
    if (doi) {
      const chain = [crossref, semanticscholar, openalex];
      for (const [at, src] of chain.entries()) {
        try {
          const result = await lookup(
            src,
            { DOI: doi },
            title,
            chain.length - 1 - at,
          );
          if (result) return result;
        } catch {
          // try the next source
        }
      }
    }
  }
  return incomplete;
}

export type CitationSource = "semanticscholar" | "openalex";

export type CitationPage = PagedRefs & { source: CitationSource };

/**
 * Works citing this work. OpenAlex goes first: it sorts, filters and counts
 * the whole list. Semantic Scholar does none of that, so it only steps in
 * for the plain question. Pass `only` to stay on the source of page 1:
 * mixing two would interleave differently-ordered lists and show duplicates.
 *
 * null means "nobody could answer" — the caller shows a warning and offers
 * to try again. A source that ANSWERED with an empty list is not that:
 * a paper published last week has no citations yet, and reporting it as a
 * failure marks a correct "0" with a warning and an endless "load more".
 * So an answered-but-empty page is kept and returned when no source has
 * anything better.
 */
export async function getCitationsByAPI(
  ids: Identifiers,
  offset = 0,
  limit = 25,
  {
    only,
    query = {},
    ...options
  }: SourceRequestOptions & {
    only?: CitationSource;
    query?: CitationQuery;
  } = {},
): Promise<CitationPage | null> {
  options.deadline ??= Date.now() + 30000;
  let empty: CitationPage | null = null;
  if (only !== "semanticscholar") {
    try {
      const page = await openalex.getCitations(
        ids,
        offset,
        limit,
        options,
        query,
      );
      if (page) empty = { ...page, source: "openalex" };
    } catch (e) {
      ztoolkit.log("[sources] openalex citations failed", e);
    }
    if (empty?.items.length || only || Object.values(query).some(Boolean))
      return empty;
  }
  try {
    const page = await semanticscholar.getCitations?.(
      ids,
      offset,
      limit,
      options,
    );
    if (
      page &&
      (page.items.length ||
        // A page of unresolved edges can still point to more citing works.
        (page.nextOffset != null &&
          Number.isSafeInteger(page.nextOffset) &&
          page.nextOffset > offset) ||
        // An empty OpenAlex answer comes with a count of 0; this one doesn't.
        !empty)
    )
      return { ...page, source: "semanticscholar" };
  } catch (e) {
    ztoolkit.log("[sources] s2 citations failed", e);
  }
  return empty;
}

/** Independent recommendation lists, fused by original rank (not citations). */
export async function getRelatedByAPI(
  ids: Identifiers,
  limit = 40,
  onProgress?: (result: RelatedResult) => void,
  shouldContinue: () => boolean = () => true,
  options: SourceRequestOptions = {},
): Promise<RelatedResult> {
  options = { ...options, deadline: options.deadline ?? Date.now() + 30000 };
  const bounded = relatedLimit(limit);
  const query = { ...ids };
  const snapshots: RelatedSnapshot[] = RELATED_SOURCES.map((source) => ({
    source,
    status: "loading",
    items: [],
  }));
  const publish = () => {
    if (!shouldContinue()) return;
    try {
      onProgress?.(fuseRelated(snapshots, bounded));
    } catch (error) {
      ztoolkit.log("[sources] related progress failed", error);
    }
  };
  publish();
  await Promise.all(
    RELATED_SOURCES.map(async (source, index) => {
      if (!shouldContinue()) return;
      let refs: RefItem[] | null = null;
      try {
        refs =
          source === "openalex"
            ? await openalex.getRelated(query, bounded, shouldContinue, options)
            : ((await semanticscholar.getRelated?.(query, bounded, options)) ??
              null);
      } catch (error) {
        if (shouldContinue())
          ztoolkit.log(`[sources] ${source} related failed`, error);
      }
      // Cancelled work remains incomplete, never masquerades as a successful 0.
      if (!shouldContinue()) return;
      snapshots[index] = {
        source,
        status: refs === null ? "unavailable" : "ready",
        items: refs === null ? [] : snapshotRelatedRefs(refs, bounded),
      };
      publish();
    }),
  );
  return fuseRelated(snapshots, bounded);
}

/**
 * Verify a title query against a bounded Crossref candidate set. Title, first
 * author and publication year must agree, with one plausible DOI. Crossref's
 * total-results counts broad ranked hits, not exact-title identities; this is
 * verification within the returned candidates, not proof of global uniqueness.
 * Providers exposing only one selected hit cannot establish candidate identity.
 */
export async function resolveDOIByTitle(
  ref: string | RefItem,
  options?: SourceRequestOptions,
): Promise<string | null> {
  if (typeof ref === "string") return null;
  try {
    const hit = await crossref.getInfoByReference(ref, options);
    return hit?.identifiers.DOI || null;
  } catch {
    return null;
  }
}
