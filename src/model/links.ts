import type { RefItem } from "../core/types";
import { keysOf, workOf } from "../core/workKeys";
import { canLookUp, lookUpCited } from "../sources";
import type { CitedWorks } from "../sources";
import { citingPapers } from "./citedWithin";
import { holdingOf } from "./holdings";

/**
 * Which papers of a trail cite each other. The lists say that only of the
 * paper in view. The rest is from OpenAlex, which is asked once for each
 * paper, and from the lists of papers in the library. A trail goes from one
 * paper to its neighbours, which mostly have the same papers around them.
 */
const known = new Map<string, CitedWorks>();
/** Each paper has two or three names. The oldest ones go. */
const MOST_NAMES = 6000;
/** What was answered is not asked again, even if it was forgotten since. */
const answered = new WeakSet<RefItem>();
/** Papers that are asked about at once; a review can have a thousand. */
const MOST = 400;

/** A preprint and its paper share a title, but not what they cite. */
const namesOf = (ref: RefItem) =>
  keysOf(workOf(ref)).filter((name) => !name.startsWith("title:"));

function knownOf(ref: RefItem): CitedWorks | undefined {
  for (const name of namesOf(ref)) {
    const found = known.get(name);
    if (found) return found;
  }
  return undefined;
}

/** How often a paper is cited, if OpenAlex said so along with the rest. */
export const countOf = (ref: RefItem) => knownOf(ref)?.cited;

/** The papers that OpenAlex could still be asked about. */
export const unasked = (refs: readonly RefItem[]) =>
  refs.filter(
    (ref) => !answered.has(ref) && !knownOf(ref) && canLookUp(ref.identifiers),
  );

/** Ask about those. False if it did not answer for all of them. */
export async function askLinks(refs: readonly RefItem[]): Promise<boolean> {
  const open = unasked(refs).slice(0, MOST);
  if (!open.length) return true;
  const { works, complete } = await lookUpCited(
    open.map(({ identifiers }) => identifiers),
    // It is kept here already.
    { cachePolicy: "no-store" },
  );
  if (!addon.data.alive) return complete;
  open.forEach((ref, at) => {
    // It may not know a paper. Asking again wouldn't change that.
    const work = works[at] ?? (complete ? { cites: [] } : undefined);
    if (!work) return;
    answered.add(ref);
    for (const name of namesOf(ref)) known.set(name, work);
  });
  while (known.size > MOST_NAMES) known.delete(known.keys().next().value!);
  return complete;
}

/** Pairs of papers by their place in the list: the first cites the second. */
export function linksAmong(
  refs: readonly RefItem[],
  libraryID: number,
): Array<[from: number, to: number]> {
  const works = new Map<string, number>();
  const items = new Map<number, number>();
  refs.forEach((ref, at) => {
    const work = knownOf(ref)?.id ?? ref.identifiers.openAlex;
    const item = holdingOf(ref)?.item?.id;
    if (work && !works.has(work)) works.set(work, at);
    if (item && !items.has(item)) items.set(item, at);
  });
  const found = new Map<number, [number, number]>();
  const add = (from?: number, to?: number) => {
    if (from !== undefined && to !== undefined && from !== to)
      found.set(from * refs.length + to, [from, to]);
  };
  refs.forEach((ref, at) => {
    for (const work of knownOf(ref)?.cites ?? []) add(at, works.get(work));
    for (const item of citingPapers(ref, libraryID)) add(items.get(item), at);
  });
  return [...found.values()];
}
