import { getPref } from "../utils/prefs";
import {
  hostIdentifiers,
  identifierKey,
  identifiersConflict,
  normalizeTitle,
} from "../core/text";
import type { CitationQuery, Identifiers, RefItem } from "../core/types";
import { itemAuthors, subjectIdentifiers } from "../core/subject";
import type { Subject } from "../core/subject";
import { getCitationsByAPI } from "../sources";
import type { CitationSource } from "../sources";
import { citationsKnown, citingItems } from "./citedWithin";
import {
  cancelSoon,
  forget,
  isCurrent,
  listFor,
  shownView,
  soon,
  tell,
} from "./list";
import type { ListView, PaperList } from "./list";

/** What has arrived for one question, page by page. */
interface Pages {
  query: CitationQuery;
  refs: RefItem[];
  /** How many papers answer the question, where the source counts them. */
  found?: number;
  nextOffset: number;
  exhausted: boolean;
  /** source that served page 1 — later pages stay on it */
  source?: CitationSource;
  /** Pages are numbered, so another size would move the boundary. */
  pageSize?: number;
  /** identity keys of everything shown, for cross-page dedupe */
  seen: Map<string, Identifiers>;
}

/** An item of the library as a row of a list. */
export function itemRef(paper: Zotero.Item): RefItem {
  const field = (name: string) =>
    String(paper.getField(name as "title") || "") || undefined;
  return {
    identifiers: hostIdentifiers(paper),
    authors: itemAuthors(paper),
    title: field("title"),
    year: field("year"),
    publishDate: field("date"),
    primaryVenue: field("publicationTitle"),
    type: paper.itemType,
    source: "zotero",
    libItemID: paper.id,
  };
}

/** Papers of the library that are known to cite it, as rows of their own. */
function ownCiters({ item }: Subject): RefItem[] {
  if (!item) return [];
  return citingItems(item).flatMap((id): RefItem[] => {
    try {
      const paper = Zotero.Items.get(id);
      return paper && !paper.deleted ? [itemRef(paper)] : [];
    } catch {
      // Some of it isn't loaded yet.
      return [];
    }
  });
}

/** Look again who in the library cites the paper. */
export async function findOwnCiters(list: CitationList) {
  if (!list.subject.item) return;
  await citationsKnown(list.subject.libraryID);
  if (!isCurrent(list)) return;
  const known = new Map(list.own?.map((ref) => [ref.libItemID, ref]));
  const found = ownCiters(list.subject);
  const same =
    found.length === known.size &&
    found.every((ref) => known.has(ref.libItemID));
  if (same) return;
  // Rows are known by their object: keep those that stay.
  list.own = found.map((ref) => known.get(ref.libItemID) ?? ref);
  tell(list, "rows");
}

/** The papers that cite a paper. */
export interface CitationList extends PaperList, Pages {
  /** How many papers cite it, whatever the question is. */
  total?: number;
  /** Its OpenAlex id, once a lookup has told. */
  work?: string;
  /** A new question. The old answer stays until the new one arrives. */
  asking?: Pages;
  /** The last page did not arrive; asking again may bring it. */
  failed: boolean;
  /** Counts the requests: only the latest one is heard. */
  request: number;
}

const lists = new Map<string, CitationList>();

const pagesFor = (query: CitationQuery): Pages => ({
  query,
  refs: [],
  found: undefined,
  nextOffset: 0,
  exhausted: false,
  source: undefined,
  pageSize: undefined,
  seen: new Map(),
});

export function citationsOf(subject: Subject): CitationList {
  return listFor(lists, subject, 150, () => ({
    ...pagesFor({}),
    subject,
    loading: false,
    views: new Set(),
    total: subject.ref?.citationCount,
    failed: false,
    request: 0,
  }));
}

/** A lookup of the paper itself already tells how often it is cited. */
export function noteCitedPaper(subject: Subject, paper: RefItem) {
  const list = citationsOf(subject);
  list.work = paper.identifiers.openAlex;
  list.total ??= paper.citationCount;
  tell(list, "status");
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

/**
 * Show the list in a view. Where it may ask by itself, `question` says what
 * the view wants to know, and the answer follows soon.
 */
export function showCitations(
  list: CitationList,
  view: ListView,
  question?: () => CitationQuery,
) {
  cancelSoon(view);
  list.views.add(view);
  view.update("rows");
  if (question && hasCitationSource(list.subject) && !answers(list, question()))
    soon(
      list,
      view,
      "citations.load",
      () => void askCitations(list, question()),
    );
}

/** The next page, or a failed one again. */
export async function loadMoreCitations(list: CitationList) {
  if (list.loading || (list.exhausted && !list.asking)) return;
  await loadPage(list, list.asking ?? list);
}

const sameQuestion = (a: CitationQuery, b: CitationQuery) =>
  !!a.newest === !!b.newest &&
  !!a.reviews === !!b.reviews &&
  (a.words || "") === (b.words || "");

/** Is this the question whose answer is shown? */
const answers = (list: CitationList, query: CitationQuery) =>
  !list.asking &&
  sameQuestion(query, list.query) &&
  (list.refs.length > 0 || list.exhausted);

/** Sort or narrow the whole list, not only the pages that are here. */
export async function askCitations(list: CitationList, query: CitationQuery) {
  if (!hasCitationSource(list.subject)) return;
  if (list.loading && sameQuestion(query, (list.asking ?? list).query)) return;
  list.asking = sameQuestion(query, list.query) ? undefined : pagesFor(query);
  if (!answers(list, query)) {
    await loadPage(list, list.asking ?? list);
    return;
  }
  // Another question was asked in the meantime: its answer isn't wanted now.
  if (!list.loading && !list.failed) return;
  list.request++;
  list.loading = list.failed = false;
  tell(list, "status");
}

/** The same question once more, past what is remembered of the answer. */
export async function reloadCitations(list: CitationList) {
  list.asking = pagesFor((list.asking ?? list).query);
  await loadPage(list, list.asking, true);
}

async function loadPage(list: CitationList, pages: Pages, refresh = false) {
  if (!shownView(list) || !hasCitationSource(list.subject)) return;
  const request = ++list.request;
  const current = () => list.request === request && !!shownView(list);
  const ids = subjectIdentifiers(list.subject);
  if (list.work) ids.openAlex ??= list.work;
  pages.pageSize ??= Math.max(
    5,
    Math.min(100, Math.trunc(Number(getPref("citationsPageSize"))) || 25),
  );
  list.loading = true;
  tell(list, "status");
  let failed = false;
  try {
    const page = await getCitationsByAPI(
      ids,
      pages.nextOffset,
      pages.pageSize,
      {
        only: pages.source,
        query: pages.query,
        cachePolicy: refresh || list.failed ? "refresh" : "default",
      },
    );
    if (!current()) return;
    if (
      page === null ||
      (page.nextOffset != null &&
        (!Number.isSafeInteger(page.nextOffset) ||
          page.nextOffset <= pages.nextOffset))
    ) {
      // Do not commit an invalid cursor or replay it from the HTTP cache.
      failed = true;
    } else {
      pages.source = page.source;
      pages.found = page.total ?? pages.found;
      // S2 can filter out a whole page of missing citingPaper records.
      // Its next cursor, not the displayed row count, determines completion.
      pages.exhausted =
        page.nextOffset == null || page.nextOffset >= (page.total ?? Infinity);
      pages.nextOffset =
        page.nextOffset ?? pages.nextOffset + page.items.length;
      pages.refs.push(
        ...page.items.filter((ref) => isNewCitation(pages.seen, ref)),
      );
      if (pages === list.asking) {
        list.asking = undefined;
        Object.assign(list, pages);
      }
      if (!list.query.reviews && !list.query.words)
        list.total =
          list.found ?? (list.exhausted ? list.refs.length : list.total);
      tell(list, "rows");
    }
  } catch (e) {
    ztoolkit.log("[citations] load failed", e);
    failed = true;
  } finally {
    if (list.request === request) {
      list.loading = false;
      list.failed = failed;
      tell(list, "status");
    }
  }
}

export function leaveCitations(list: CitationList, view: ListView) {
  cancelSoon(view);
  list.views.delete(view);
  if (list.views.size) return;
  // A search ends with the last one who looks at it.
  const { words, reviews } = list.query;
  if (!list.asking && !words && !reviews) return;
  list.request++;
  list.loading = list.failed = false;
  list.asking = undefined;
  if (words || reviews) Object.assign(list, pagesFor({}));
}

export function forgetCitations(removed: ReadonlySet<number>) {
  forget(lists, removed, leaveCitations);
}
