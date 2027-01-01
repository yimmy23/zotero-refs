import { isRelated, libraryIndex } from "../core/libmatch";
import type { RefItem } from "../core/types";
import { clearTimeout, setTimeout } from "../utils/window";
import { isCurrent, shownView, tell } from "./list";
import type { PaperList } from "./list";

/**
 * Which papers of a list the library already has, and which of those are
 * linked to the paper in view. The library changes on its own, so this is
 * looked up again whenever it did and is never saved with a list.
 */
export interface Holding {
  item?: Zotero.Item;
  linked: boolean;
}

const holdings = new WeakMap<RefItem, Holding>();
const working = new WeakSet<RefItem>();

/** Undefined until the library has been asked. */
export const holdingOf = (ref: RefItem) => holdings.get(ref);

/** It was made from this item, so nobody has to look. */
export const noteHolding = (ref: RefItem, item: Zotero.Item) =>
  void holdings.set(ref, { item, linked: false });

/** Is it being added or linked at this moment? */
export const isWorking = (ref: RefItem) => working.has(ref);

/** Mark a paper while something is done with it. Call the result to end it. */
export function beginWork(list: PaperList, ref: RefItem): () => Promise<void> {
  working.add(ref);
  tell(list, "facts");
  return async () => {
    // First see what it has become: it must not show its old state again.
    await look(list, [ref]).catch(failed);
    working.delete(ref);
    tell(list, "facts");
  };
}

const failed = (error: unknown) =>
  ztoolkit.log("[holdings] library lookup failed", error);

const watched = new Set<PaperList>();
const running = new WeakMap<PaperList, { again: boolean }>();

/** Matching is fast, but a few hundred titles can hold up a scroll. */
const SLICE = 100;

/** True if something is different now. */
async function look(
  list: PaperList,
  refs: readonly RefItem[] = [...(list.own ?? []), ...list.refs],
): Promise<boolean> {
  const { libraryID, item: host } = list.subject;
  let changed = false;
  let count = 0;
  for (const ref of refs) {
    const item = await libraryIndex.match(ref, libraryID);
    if (!isCurrent(list)) return false;
    const linked = !!host && !!item && isRelated(host, item);
    const known = holdings.get(ref);
    if (!known || known.item !== item || known.linked !== linked) {
      holdings.set(ref, { item, linked });
      changed = true;
    }
    if (++count % SLICE === 0) await Zotero.Promise.delay(0);
  }
  return changed;
}

/** Look every paper of the list up in the library, and tell its views. */
export async function takeStock(list: PaperList, always = false) {
  watched.add(list);
  const run = running.get(list);
  if (run) {
    run.again = true;
    return;
  }
  const own = { again: false };
  running.set(list, own);
  try {
    let changed = always;
    do {
      own.again = false;
      changed = (await look(list)) || changed;
    } while (own.again && isCurrent(list));
    if (changed) tell(list, "facts");
  } catch (error) {
    failed(error);
  } finally {
    running.delete(list);
  }
}

/** Imports and syncs report many items one after another. */
const SETTLE = 300;
let timer: number | undefined;

/** Items were added, edited, linked or removed. */
export function libraryChanged() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    timer = undefined;
    if (!addon.data.alive) return;
    for (const list of [...watched]) {
      // A reading status can change where nothing else does.
      if (shownView(list)) void takeStock(list, true);
      else watched.delete(list);
    }
  }, SETTLE);
}
