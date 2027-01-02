import { clamp, HALO, writtenYears } from "./chart";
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

export function arcs(
  own: Dot,
  dots: readonly Dot[],
  { width, height, letters }: Page,
): Chart {
  const groups = groupsOf(own, dots);
  const columnsIn = (rows: number) =>
    groups.reduce((sum, { dots }) => sum + Math.ceil(dots.length / rows), 0);
  const most = Math.max(1, ...groups.map(({ dots }) => dots.length));
  const ground = height - 1.5 * letters.size;
  const planFor = (close: number) => {
    const between = close * BETWEEN;
    const fixed = 2 * EDGE + 2 * ASIDE + between * (groups.length - 1);
    const least = close * CLOSEST;
    let rows = 1;
    while ((width - fixed) / columnsIn(rows) < least && rows < most) rows++;
    const columns = Math.max(1, columnsIn(rows));
    const step = clamp((width - fixed) / columns, 0, WIDEST);
    const r = clamp(step / 2 - 1, SMALLEST, LARGE);
    const down = Math.max(least, 2 * r + 2);
    /** From the first row to the ground. */
    const under = r + 4 + (Math.min(rows, most) - 1) * down;
    const fits = step >= least && under <= DEEPEST * ground;
    const left = (width - fixed - step * columns) / 2 + EDGE;
    return { between, rows, step, r, down, under, fits, left };
  };
  // Where there are too many of them, everything gets closer.
  let plan = planFor(1);
  for (let close = 0.9; !plan.fits && close > 0.4; close *= 0.9)
    plan = planFor(close);
  const { between, rows, step, r, down } = plan;
  const row = ground - Math.max(OWN + HALO, plan.under);

  const spots: Spot[] = [];
  const rooms = new Map<number, YearRoom>();
  const widen = (year: number, left: number, right: number) => {
    const known = rooms.get(year);
    if (known) known.right = right;
    else rooms.set(year, { year, left, right });
  };
  let x = plan.left;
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
  const widest = Math.max(1, reach[1] - reach[0]);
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
      const top = row - (wide / widest) ** 0.72 * ((row - 8) / 0.75);
      const bend = wide * 0.12;
      return [
        [from.x, from.y],
        [from.x + bend, top],
        [to.x - bend, top],
        [to.x, to.y],
      ];
    },
  };
}

interface Group {
  year: number;
  dots: Dot[];
  /** The paper itself comes first in it. */
  own?: boolean;
}

/** The papers of each year, and the paper itself between them. */
function groupsOf(own: Dot, dots: readonly Dot[]): Group[] {
  const later = (dot: Dot) =>
    dot.year > own.year ||
    (dot.year === own.year && dot.relation !== "references");
  const lists = [...new Set(dots.map(({ relation }) => relation))];
  const order = [...dots].sort(
    (a, b) =>
      a.year - b.year ||
      Number(later(a)) - Number(later(b)) ||
      lists.indexOf(a.relation) - lists.indexOf(b.relation) ||
      b.weight - a.weight ||
      (b.cited ?? -1) - (a.cited ?? -1),
  );
  const groups: Group[] = [];
  const middle: Group = { year: own.year, dots: [], own: true };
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
