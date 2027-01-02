import { clamp, HALO, px, writtenYears } from "./chart";
import type { Chart, Dot, Page, Spot, YearRoom } from "./chart";

/**
 * 弧线: the papers in a row, by year, with an arc for each citation. Where a
 * row has no room for all of them, those of a year stand below each other.
 */

const OWN = 10;
/** From one paper to the next, at least and at most. */
const CLOSEST = 7;
const WIDEST = 40;
const LARGE = 4;
const SMALLEST = 0.8;
/** The arcs need the rest of the height. */
const DEEPEST = 0.5;
const EDGE = 12;
/** Between two years. */
const BETWEEN = 5;
/** On both sides of the paper itself. */
const ASIDE = OWN + HALO + 3;

export function arcs<T extends string>(
  own: Dot<T>,
  dots: ReadonlyArray<Dot<T>>,
  { width, height, letters }: Page,
  /** The list whose papers come before the paper itself in its own year. */
  before: T,
): Chart<T> {
  const groups = groupsOf(own, dots, before);
  const columnsIn = (rows: number) =>
    groups.reduce((sum, { dots }) => sum + Math.ceil(dots.length / rows), 0);
  const longestGroup = Math.max(1, ...groups.map(({ dots }) => dots.length));
  const ground = height - 1.5 * letters.size;
  // Where there are too many of them, everything gets closer.
  let close = 1;
  let fixed: number, rows: number, step: number, r: number, down: number;
  let under: number;
  for (;;) {
    fixed =
      2 * EDGE + 2 * ASIDE + close * BETWEEN * Math.max(0, groups.length - 1);
    const least = close * CLOSEST;
    rows = 1;
    while ((width - fixed) / columnsIn(rows) < least && rows < longestGroup)
      rows++;
    step = clamp((width - fixed) / Math.max(1, columnsIn(rows)), 0, WIDEST);
    r = clamp(step / 2 - 1, SMALLEST, LARGE);
    down = Math.max(least, 2 * r + 2);
    under = r + 4 + (Math.min(rows, longestGroup) - 1) * down;
    if (close < 0.45 || (step >= least && under <= DEEPEST * ground)) break;
    close *= 0.9;
  }
  const row = ground - Math.max(OWN + HALO, under);
  const between = close * BETWEEN;

  const spots: Array<Spot<T>> = [];
  const rooms = new Map<number, YearRoom>();
  const widen = (year: number, left: number, right: number) => {
    const known = rooms.get(year);
    if (known) known.right = right;
    else rooms.set(year, { year, left, right });
  };
  let x = (width - fixed - step * columnsIn(rows)) / 2 + EDGE;
  const putOwn = () => {
    spots.push({ dot: own, x: x + ASIDE, y: row, r: OWN });
    widen(own.year, x, x + 2 * ASIDE);
    x += 2 * ASIDE;
  };
  groups.forEach((group, at) => {
    if (at) x += between;
    const wide = Math.ceil(group.dots.length / rows) * step;
    if (group.own) putOwn();
    group.dots.forEach((dot, index) =>
      spots.push({
        dot,
        x: x + (Math.floor(index / rows) + 0.5) * step,
        y: row + (index % rows) * down,
        r,
      }),
    );
    if (group.dots.length) widen(group.year, x, x + wide);
    x += wide;
  });

  const years = [...rooms.values()].sort((a, b) => a.left - b.left);
  const reach = spots.reduce(
    ([least, most], { x }) => [Math.min(least, x), Math.max(most, x)],
    [Infinity, -Infinity],
  );
  const longest = Math.max(1, reach[1] - reach[0]);
  return {
    width,
    height,
    ground,
    spots,
    years,
    marks: writtenYears(years, own.year, letters),
    levels: [],
    curve: (a, b) => {
      const [from, to] = a.x < b.x ? [a, b] : [b, a];
      const wide = to.x - from.x;
      // The top of such a curve is at three quarters of its height.
      const high = (wide / longest) ** 0.72 * ((row - 8) / 0.75);
      return `M${px(from.x)} ${px(from.y)}C${px(from.x + wide * 0.12)} ${px(row - high)} ${px(to.x - wide * 0.12)} ${px(row - high)} ${px(to.x)} ${px(to.y)}`;
    },
  };
}

interface Group<T extends string> {
  year: number;
  dots: Array<Dot<T>>;
  /** The paper itself comes first in it. */
  own?: boolean;
}

/** The papers of each year, and the paper itself between them. */
function groupsOf<T extends string>(
  own: Dot<T>,
  dots: ReadonlyArray<Dot<T>>,
  before: T,
): Array<Group<T>> {
  const later = (dot: Dot<T>) =>
    dot.year > own.year || (dot.year === own.year && dot.relation !== before);
  const lists = [...new Set(dots.map(({ relation }) => relation))];
  const order = [...dots].sort(
    (a, b) =>
      a.year - b.year ||
      Number(later(a)) - Number(later(b)) ||
      lists.indexOf(a.relation) - lists.indexOf(b.relation) ||
      b.weight - a.weight ||
      (b.cited ?? -1) - (a.cited ?? -1),
  );
  const groups: Array<Group<T>> = [];
  const middle: Group<T> = { year: own.year, dots: [], own: true };
  let passed = false;
  for (const dot of order) {
    if (!passed && later(dot)) {
      groups.push(middle);
      passed = true;
    }
    const last = groups.at(-1);
    if (last?.year === dot.year) last.dots.push(dot);
    else groups.push({ year: dot.year, dots: [dot] });
  }
  if (!passed) groups.push(middle);
  return groups;
}
