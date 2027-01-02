import type { Subject } from "../core/subject";
import type { RefItem } from "../core/types";
import { keysOf, workOf } from "../core/workKeys";
import type { Dot, Link } from "./chart";
import { holdingOf } from "./holdings";
import { countOf, linksAmong } from "./links";
import type { Relation } from "./list";
import { mentionsOf } from "./mentions";
import { yearOfPaper } from "./years";

/** One of the three lists of a paper, as far as it has been read. */
export interface Listed {
  relation: Relation;
  refs: readonly RefItem[];
  /** How many there are altogether, where that is known. */
  total?: number;
}

/** What the picture of a trail shows. */
export interface Scene {
  /** The paper that all of it is about. */
  own: Dot;
  dots: Dot[];
  links: Link[];
  /** What the size of a dot says, if it says anything. */
  size?: "links" | "mentions";
}

/**
 * One dot for a paper, whichever lists have it: a recommendation is often one
 * of the references, too. The first list that has it gives the colour. `drawn`
 * leads from the other rows to the one that is drawn.
 */
export function dotsOf(lists: readonly Listed[]) {
  const dots: Dot[] = [];
  const drawn = new Map<RefItem, RefItem>();
  const known = new Map<string, RefItem>();
  for (const { relation, refs } of lists) {
    const fresh: Array<[name: string, ref: RefItem]> = [];
    for (const ref of refs) {
      const year = yearOfPaper(ref);
      const item = holdingOf(ref)?.item;
      const names = keysOf(workOf(ref));
      if (item) names.push(`item:${item.id}`);
      const twin = names.map((name) => known.get(name)).find(Boolean);
      if (twin) drawn.set(ref, twin);
      else if (year === undefined) continue;
      else
        dots.push({
          ref,
          relation,
          year,
          held: !!item,
          cited: ref.citationCount ?? countOf(ref),
          weight: 0,
        });
      for (const name of names) fresh.push([name, twin ?? ref]);
    }
    // Rows of one list are all drawn, as the table shows them all.
    for (const [name, ref] of fresh) if (!known.has(name)) known.set(name, ref);
  }
  return { dots, drawn };
}

/**
 * The picture of these dots. While someone is being asked who cites whom,
 * `waiting`, the dots don't get a size that they would lose in a moment.
 */
export function sceneOf(
  subject: Subject,
  ref: RefItem,
  lists: readonly Listed[],
  dots: Dot[],
  waiting: boolean,
): Scene {
  const own = ownDot(subject, ref, lists, dots);
  const all = [own, ...dots];
  const links: Link[] = [];
  let size: Scene["size"];
  for (const [from, to] of linksAmong(
    all.map((dot) => dot.ref),
    subject.libraryID,
  )) {
    const link = { from: all[from], to: all[to] };
    const other = link.from === own ? link.to : link.to === own && link.from;
    // What the lists say of the paper itself is added below.
    if (other && other.relation !== "related") continue;
    links.push(link);
    if (other) continue;
    link.to.weight++;
    size = "links";
  }
  for (const dot of dots) {
    if (dot.relation === "references") links.push({ from: own, to: dot });
    if (dot.relation === "citations") links.push({ from: dot, to: own });
  }
  // Where nobody says that, the text of the paper says what matters in it.
  if (!size && !waiting)
    for (const dot of dots) {
      const mentions = dot.relation === "references" && mentionsOf(dot.ref);
      if (!mentions) continue;
      dot.weight = mentions;
      size = "mentions";
    }
  return { own, dots, links, size };
}

function ownDot(
  { item }: Subject,
  ref: RefItem,
  lists: readonly Listed[],
  dots: readonly Dot[],
): Dot {
  const yearsOf = (relation: Relation) =>
    dots.filter((dot) => dot.relation === relation).map(({ year }) => year);
  const before = yearsOf("references");
  const after = yearsOf("citations");
  const total = lists.find(({ relation }) => relation === "citations")?.total;
  return {
    ref,
    // Without a year it stands between what it cites and who cites it.
    year:
      yearOfPaper(ref) ??
      (before.length
        ? Math.max(...before)
        : after.length
          ? Math.min(...after)
          : new Date().getFullYear()),
    held: !!item,
    cited: ref.citationCount ?? countOf(ref) ?? total,
    weight: 0,
  };
}
