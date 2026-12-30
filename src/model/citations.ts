import { getPref } from "../utils/prefs";
import {
  identifierKey,
  identifiersConflict,
  normalizeTitle,
} from "../core/text";
import type { Identifiers, RefItem } from "../core/types";
import { subjectIdentifiers } from "../core/subject";
import type { Subject } from "../core/subject";
import { getCitationsByAPI } from "../sources";
import type { CitationSource } from "../sources";
import {
  cancelSoon,
  forget,
  isCurrent,
  listFor,
  shownView,
  tell,
} from "./list";
import type { ListView, PaperList } from "./list";

/** The papers that cite a paper, loaded page by page. */
export interface CitationList extends PaperList {
  total?: number;
  nextOffset: number;
  exhausted: boolean;
  /** source that served page 1 — later pages stay on it */
  source?: CitationSource;
  /** OpenAlex uses page numbers, so changing limits would move the boundary. */
  openAlexPageSize?: number;
  /** The last page did not arrive; asking again may bring it. */
  failed: boolean;
  /** identity keys of everything shown, for cross-page dedupe */
  seen: Map<string, Identifiers>;
}

const lists = new Map<string, CitationList>();

export function citationsOf(subject: Subject): CitationList {
  return listFor(lists, subject, 150, () => ({
    subject,
    refs: [],
    loading: false,
    views: new Set(),
    nextOffset: 0,
    exhausted: false,
    failed: false,
    seen: new Map(),
  }));
}

/** Index all stable aliases, even if a later page newly supplies a DOI. */
function isNewCitation(seen: Map<string, Identifiers>, ref: RefItem): boolean {
  const ids: Identifiers = {};
  const keys: string[] = [];
  for (const name of ["DOI", "s2", "openAlex", "PMID", "arXiv"]) {
    const raw = ref.identifiers[name];
    if (typeof raw !== "string" || !raw.trim()) continue;
    const value =
      name === "DOI" || name === "PMID" || name === "arXiv"
        ? identifierKey(name, raw)
        : raw.trim().toLowerCase();
    ids[name] = value;
    keys.push(`${name}:${value}`);
  }
  if (!keys.length) {
    const title = normalizeTitle(ref.title || ref.text);
    if (!title) return false;
    keys.push(`title:${title}`);
  }
  const previous = keys
    .map((key) => seen.get(key))
    .find((known) => known && !identifiersConflict(known, ids));
  // Keep identity snapshots separate from the displayed, locally enriched rows.
  const identity = previous ? Object.assign(previous, ids) : ids;
  for (const key of keys) if (!seen.has(key)) seen.set(key, identity);
  return !previous;
}

/** Can anyone be asked who cites this paper? */
export function hasCitationSource(subject: Subject): boolean {
  return Object.values(subjectIdentifiers(subject)).some(Boolean);
}

export async function loadMoreCitations(list: CitationList) {
  const current = () => !!shownView(list);
  if (!current() || list.loading || list.exhausted) return;
  if (!hasCitationSource(list.subject)) return;
  const ids = subjectIdentifiers(list.subject);
  list.loading = true;
  tell(list, "status");
  let failed = false;
  try {
    const pageSize =
      list.openAlexPageSize ??
      Math.max(
        5,
        Math.min(100, Math.trunc(Number(getPref("citationsPageSize"))) || 25),
      );
    const page = await getCitationsByAPI(
      ids,
      list.nextOffset,
      pageSize,
      list.source,
      list.failed ? { cachePolicy: "refresh" } : undefined,
    );
    if (!current()) return;
    if (
      page === null ||
      (page.nextOffset != null &&
        (!Number.isSafeInteger(page.nextOffset) ||
          page.nextOffset <= list.nextOffset))
    ) {
      // Do not commit an invalid cursor or replay it from the HTTP cache.
      failed = true;
    } else {
      list.source = page.source;
      if (page.source === "openalex") list.openAlexPageSize = pageSize;
      list.total = page.total ?? list.total;
      list.nextOffset = page.nextOffset ?? list.nextOffset + page.items.length;
      // S2 can filter out a whole page of missing citingPaper records.
      // Its next cursor, not the displayed row count, determines completion.
      list.exhausted =
        page.source === "semanticscholar"
          ? page.nextOffset == null
          : !page.items.length ||
            (list.total !== undefined && list.nextOffset >= list.total);
      list.refs.push(
        ...page.items.filter((ref) => isNewCitation(list.seen, ref)),
      );
      tell(list, "rows");
    }
  } catch (e) {
    ztoolkit.log("[citations] load failed", e);
    failed = true;
  } finally {
    list.loading = false;
    list.failed = failed;
    tell(list, "status");
  }
}

export function leaveCitations(list: CitationList, view: ListView) {
  cancelSoon(view);
  list.views.delete(view);
}

export function forgetCitations(removed: ReadonlySet<number>) {
  forget(lists, removed, leaveCitations);
}
