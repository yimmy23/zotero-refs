import { getPref } from "../utils/prefs";
import { cloneRelatedRef, sameRelatedPaper } from "../core/related";
import type { RelatedCandidate, RelatedResult } from "../core/related";
import { hostIdentifiers, isHttpUrl } from "../core/text";
import type { RefItem } from "../core/types";
import { subjectIdentifiers, subjectTitle } from "../core/subject";
import type { Subject } from "../core/subject";
import { getRelatedByAPI } from "../sources";
import {
  cancelSoon,
  forget,
  isCurrent,
  isShown,
  listFor,
  shownView,
  soon,
  tell,
} from "./list";
import type { ListView, PaperList } from "./list";

/**
 * Papers worth reading next to this one. Links the user made in Zotero come
 * first; recommendations keep the evidence of the source lists they came
 * from, which is a rank and not a probability.
 */
export interface RelatedList extends PaperList {
  /** Why each paper is listed; undefined for the user's own links. */
  evidence: (RelatedCandidate["evidence"] | undefined)[];
  /** The newest answer, which may still be growing. */
  result?: RelatedResult;
  /** When every source had answered. Only such an answer is reused. */
  savedAt?: number;
  /** The user or the settings want recommendations for this paper. */
  requested: boolean;
  /** The request whose answer counts. */
  request: number;
  failed: boolean;
}

const KEEP = 30 * 60 * 1000;
/** Recommendations shown; the user's own links do not count. */
const SHOWN = 20;

const lists = new Map<string, RelatedList>();

export function relatedOf(subject: Subject): RelatedList {
  // Recommendations carry abstracts, so fewer lists are kept than elsewhere.
  return listFor(lists, subject, 40, () => ({
    subject,
    refs: [],
    evidence: [],
    loading: false,
    views: new Set(),
    requested: false,
    request: 0,
    failed: false,
  }));
}

export function hasRelatedSource(subject: Subject): boolean {
  return Object.values(subjectIdentifiers(subject)).some(Boolean);
}

/** The items the user linked to this one in Zotero. */
function zoteroRelated(item: Zotero.Item): RefItem[] {
  return item.relatedItems.flatMap((key: string): RefItem[] => {
    try {
      const related = Zotero.Items.getByLibraryAndKey(item.libraryID, key);
      if (!related || related.deleted || !related.isRegularItem()) return [];
      const url = related.getField("url") as string;
      return [
        {
          identifiers: hostIdentifiers(related),
          authors: related
            .getCreators()
            .map((creator: any) =>
              [creator.firstName, creator.lastName].filter(Boolean).join(" "),
            ),
          title: related.getField("title") as string,
          url: isHttpUrl(url) ? url : undefined,
          type: related.itemType,
          year: related.getField("year") as string,
          libItemID: related.id,
          source: "zotero",
        },
      ];
    } catch {
      return [];
    }
  });
}

/** Put the list together again from the user's links and the last answer. */
function compose(list: RelatedList) {
  const { subject } = list;
  const own = subject.item ? zoteroRelated(subject.item) : [];
  // The fusion layer already deduplicates recommendations and retains
  // ambiguous ID bridges deliberately. Exclude only the paper itself and
  // the user's own links.
  const known: RefItem[] = [
    {
      identifiers: subjectIdentifiers(subject),
      authors: [],
      title: subjectTitle(subject),
    },
    ...own,
  ];
  const recommended = (list.result?.items ?? [])
    .filter(({ ref }) => !known.some((paper) => sameRelatedPaper(paper, ref)))
    .slice(0, SHOWN);
  // Rows enrich local bindings and can be imported. Never hand them the
  // provider's object, which the next answer from memory is built on.
  list.refs = [...own, ...recommended.map(({ ref }) => cloneRelatedRef(ref))];
  list.evidence = [
    ...own.map(() => undefined),
    ...recommended.map(({ evidence }) => evidence),
  ];
}

const isKept = (list: RelatedList) =>
  list.savedAt !== undefined && Date.now() - list.savedAt < KEEP;

export async function loadRelated(list: RelatedList, refresh = false) {
  if (list.loading || !shownView(list)) return;
  if (!hasRelatedSource(list.subject)) return;
  if (!refresh && isKept(list)) return;
  const request = ++list.request;
  const owns = () => request === list.request && !!shownView(list);
  list.requested = true;
  list.loading = true;
  list.failed = false;
  tell(list, "status");
  const accept = (result: RelatedResult) => {
    list.result = result;
    list.savedAt =
      result.complete &&
      result.sources.every(({ status }) => status === "ready")
        ? Date.now()
        : undefined;
    compose(list);
    tell(list, "rows");
  };
  try {
    const result = await getRelatedByAPI(
      subjectIdentifiers(list.subject),
      40,
      (partial) => {
        if (owns()) accept(partial);
      },
      owns,
      { cachePolicy: refresh ? "refresh" : "default" },
    );
    if (owns()) accept(result);
  } catch (error) {
    ztoolkit.log("[related] fetch failed", error);
    if (request === list.request) list.failed = true;
  } finally {
    if (request === list.request) {
      list.loading = false;
      tell(list, "status");
    }
  }
}

function loadSoon(list: RelatedList, view: ListView) {
  if (list.requested && !list.loading && hasRelatedSource(list.subject))
    soon(list, view, "related.load", () => void loadRelated(list));
}

/** Show the list in a view that may be collapsed or hidden for now. */
export function showRelated(list: RelatedList, view: ListView) {
  list.views.add(view);
  if (getPref("loadingRelated")) list.requested = true;
  if (!isShown(list, view)) return;
  compose(list);
  view.update("rows");
  if (!isKept(list)) loadSoon(list, view);
}

/** The view was opened, collapsed, or its window hidden. */
export function toggleRelated(list: RelatedList, view: ListView) {
  cancelSoon(view);
  if (isShown(list, view)) {
    // It was told nothing while it was away.
    list.views.add(view);
    compose(list);
    view.update("rows");
    if (!list.result?.complete) loadSoon(list, view);
  } else stopUnseen(list);
}

function stopUnseen(list: RelatedList) {
  if (shownView(list)) return;
  list.request++;
  list.loading = false;
}

export function leaveRelated(list: RelatedList, view: ListView) {
  cancelSoon(view);
  list.views.delete(view);
  stopUnseen(list);
}

export function forgetRelated(removed: ReadonlySet<number>) {
  forget(lists, removed, leaveRelated);
}
