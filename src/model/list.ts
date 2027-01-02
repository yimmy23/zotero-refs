import { clearTimeout, setTimeout } from "../utils/window";
import { guard } from "../utils/guard";
import { getPref } from "../utils/prefs";
import { isSameSubject } from "../core/subject";
import type { Subject } from "../core/subject";
import type { RefItem } from "../core/types";

/**
 * The three lists of a paper (references, cited by, recommended) are data
 * without a place on screen. Every place that shows one is a view of it:
 * it paints what the list holds and is told when that changes.
 */

/** How the papers of a list relate to the one in view. */
export type Relation = "references" | "citations" | "related";

/**
 * "rows": the papers changed. "facts": the same papers, but more is known
 * about them. "status": only what is said about the list as a whole.
 */
export type Change = "rows" | "facts" | "status";

export interface ListView {
  /** On screen? Work that nobody would see is stopped. */
  live(): boolean;
  update(change: Change): void;
}

export interface PaperList {
  subject: Subject;
  refs: RefItem[];
  /** Papers of the library that belong to the list, shown before it. */
  own?: RefItem[];
  loading: boolean;
  views: Set<ListView>;
}

/** May an answer still be used: same paper, plugin running? */
export function isCurrent(list: PaperList): boolean {
  return addon.data.alive && isSameSubject(list.subject);
}

/** An item edited into another paper no longer shows this list. */
export function isShown(list: PaperList, view: ListView): boolean {
  return view.live() && isCurrent(list);
}

/** Tell every view; one that has left the screen is forgotten. */
export function tell(list: PaperList, change: Change) {
  for (const view of [...list.views]) {
    if (isShown(list, view)) view.update(change);
    else list.views.delete(view);
  }
}

export function shownView(list: PaperList): ListView | undefined {
  return [...list.views].find((view) => isShown(list, view));
}

/** May the lists of this paper ask online without a click? */
export function mayAsk({ item }: Subject): boolean {
  if (!getPref("autoRefresh")) return false;
  const excluded = String(getPref("notAutoRefreshItemTypes") || "")
    .split(",")
    .map((type) => type.trim());
  return !item || !excluded.includes(item.itemType);
}

const timers = new WeakMap<ListView, number>();

/** Lists load by themselves only once the user has stayed on a paper. */
const SETTLE = 250;

export function soon(
  list: PaperList,
  view: ListView,
  name: string,
  run: () => void,
) {
  cancelSoon(view);
  timers.set(
    view,
    setTimeout(
      guard(name, () => {
        timers.delete(view);
        if (!isShown(list, view)) return;
        run();
        // By now it is loading, or there was nothing to do after all.
        view.update("status");
      }),
      SETTLE,
    ),
  );
  view.update("status");
}

/** Will something be done for this view in a moment? */
export const isDue = (view: ListView) => timers.has(view);

export function cancelSoon(view: ListView) {
  clearTimeout(timers.get(view));
  timers.delete(view);
}

/** The list of one paper; the oldest ones go once there are too many. */
export function listFor<T extends PaperList>(
  lists: Map<string, T>,
  subject: Subject,
  limit: number,
  create: () => T,
): T {
  let list = lists.get(subject.key);
  if (!list) {
    list = create();
    if (lists.size >= limit) {
      const oldest = lists.keys().next().value;
      if (oldest !== undefined) lists.delete(oldest);
    }
    lists.set(subject.key, list);
  }
  list.subject = subject;
  return list;
}

/** Forget what was loaded for items that are gone. */
export function forget<T extends PaperList>(
  lists: Map<string, T>,
  removed: ReadonlySet<number>,
  leave: (list: T, view: ListView) => void,
) {
  for (const [key, list] of lists) {
    const id = list.subject.item?.id;
    if (id === undefined || !removed.has(id)) continue;
    for (const view of [...list.views]) leave(list, view);
    lists.delete(key);
  }
}
