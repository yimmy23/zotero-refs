import { clamp, GAP, HALO, reachOf, writtenYears } from "./chart";
import type { Chart, Dot, Page, Spot, YearRoom } from "./chart";

/**
 * 星图: the years from left to right, and the more a paper is cited the
 * higher it is. A paper that many others here cite is larger.
 */

/** The width of a year without papers; one with some has at least 1. */
const EMPTY = 0.16;
/** However many of them follow each other. */
const MOST_EMPTY = 2;
const OWN = 11;
const SMALL = 3.3;
const LARGE = 9.5;
const SMALLEST = 1.4;
/** Papers that are cited a lot are told apart better than those that aren't. */
const LIFT = 1.7;
/** A place beside the right one is as good, as long as it is the same year. */
const SIDEWAYS = 0.2;
/** As much of the picture may be papers. */
const FULL = 0.3;
/** Among papers that are hardly cited at all, one more is not much. */
const SHORTEST = 30;
const LEVELS = [1e6, 1e5, 1e4, 1e3, 100, 10, 1, 3e5, 3e4, 3e3, 300, 30, 3];

/** The scale for these papers ends here. */
const endOf = (dots: readonly Dot[]) =>
  dots.reduce((most, { cited = 0 }) => Math.max(most, cited), SHORTEST);

/** The levels their scale can have. */
export function levelsFor(dots: readonly Dot[]): number[] {
  const end = endOf(dots);
  return LEVELS.filter((count) => count <= end);
}

export function starMap(
  own: Dot,
  dots: readonly Dot[],
  /** `gutter` is for the numbers on the left. */
  { width, height, letters, gutter }: Page & { gutter: number },
): Chart {
  const all = [own, ...dots];
  const ground = height - 1.5 * letters.size;
  // The large ones first: the small ones find a place between them.
  const order = [...dots].sort(
    (a, b) => b.weight - a.weight || (b.cited ?? -1) - (a.cited ?? -1),
  );
  const beside = spread(all);
  const counted = all.some(({ cited }) => cited !== undefined);
  const top = Math.log10(1 + endOf(all));
  const area = (width - gutter) * ground * FULL;
  const needed = dots.reduce(
    (sum, dot) => sum + (2 * sizeOf(dot) + GAP) ** 2,
    0,
  );
  let scale = Math.min(1, Math.sqrt(area / Math.max(1, needed)));
  // In the last resort a year is as wide as it has papers.
  let power = 0.5;
  for (;;) {
    const years = roomsOf(all, own.year, gutter, width - 8, power);
    const room = new Map(years.map((one) => [one.year, one]));
    const smallest = scale * LARGE <= SMALLEST;
    const last = smallest && power === 1;
    const radius = (dot: Dot) =>
      dot === own ? OWN : Math.max(SMALLEST, sizeOf(dot) * scale);
    const lane = counted ? laneFor(all, room, radius, ground) : ground;
    const floor = ground - lane;
    const ceiling = OWN + 5;
    const level = (count: number) =>
      floor - 2 - (Math.log10(1 + count) / top) ** LIFT * (floor - 2 - ceiling);
    const spots: Spot[] = [];
    for (const dot of [own, ...order]) {
      const r = radius(dot);
      const { left, right } = room.get(dot.year)!;
      const known = dot.cited !== undefined;
      const spot: Spot = {
        dot,
        x: (left + right) / 2,
        y: known ? level(dot.cited!) : floor + lane / 2,
        r,
      };
      const reach = reachOf(spot);
      const slack = Math.max(0, (right - left) / 2 - reach - 1);
      const middle = spot.x;
      spot.x += 2 * slack * (beside.get(dot) ?? 0);
      const range: Range = [middle - slack, middle + slack];
      const column: Range = known
        ? [Math.min(1 + reach, floor - reach), floor - reach]
        : [floor + reach, ground - reach - 1];
      const free = freePlace(spot, range, column, spots);
      if (free) [spot.x, spot.y] = free;
      else if (!last) break;
      spots.push(spot);
    }
    if (spots.length < all.length) {
      if (smallest) power = 1;
      else scale *= 0.85;
      continue;
    }
    const levels: Chart["levels"] = [];
    for (const count of counted ? levelsFor(all) : []) {
      const y = level(count);
      if (levels.every((one) => Math.abs(one.y - y) >= 2 * letters.size))
        levels.push({ count, y });
    }
    return {
      width,
      height,
      ground,
      spots,
      years,
      marks: writtenYears(years, own.year, letters),
      levels,
      uncounted: counted && lane ? floor + lane / 2 : undefined,
      curve: (a, b) => {
        const middle = (a.x + b.x) / 2;
        return [
          [a.x, a.y],
          [middle, a.y],
          [middle, b.y],
          [b.x, b.y],
        ];
      },
    };
  }
}

const sizeOf = ({ weight }: Dot) =>
  Math.min(LARGE, SMALL + 1.1 * Math.sqrt(weight));

/** Every year with papers; years without any are narrow, but they are there. */
function roomsOf(
  dots: readonly Dot[],
  own: number,
  from: number,
  to: number,
  power: number,
): YearRoom[] {
  const counts = new Map<number, number>();
  for (const { year } of dots) counts.set(year, (counts.get(year) ?? 0) + 1);
  const years = [...counts.keys()].sort((a, b) => a - b);
  const parts = years.map((year, at) => ({
    year,
    before: at ? Math.min(MOST_EMPTY, EMPTY * (year - years[at - 1] - 1)) : 0,
    // The paper itself is as wide as a few others.
    wide: 1 + 0.75 * (counts.get(year)! + (year === own ? 3 : 0)) ** power,
  }));
  const unit =
    (to - from) /
    parts.reduce((sum, { before, wide }) => sum + before + wide, 0);
  let x = from;
  return parts.map(({ year, before, wide }) => {
    const left = x + before * unit;
    x = left + wide * unit;
    return { year, left, right: x };
  });
}

/**
 * From -0.4 to 0.4, how far to the side each paper of a year would like to
 * be: neighbours in height go to different sides.
 */
function spread(dots: readonly Dot[]) {
  const beside = new Map<Dot, number>();
  const seen = new Map<number, number>();
  const own = dots[0];
  for (const dot of [...dots].sort(
    (a, b) => (b.cited ?? -1) - (a.cited ?? -1),
  )) {
    if (dot === own) continue;
    const at = (seen.get(dot.year) ?? 0) + 1;
    seen.set(dot.year, at);
    beside.set(dot, (((at * 0.618) % 1) - 0.5) * 0.8);
  }
  return beside;
}

/** How high the place for papers without a count has to be. */
function laneFor(
  dots: readonly Dot[],
  room: Map<number, YearRoom>,
  radius: (dot: Dot) => number,
  ground: number,
): number {
  const needed = new Map<number, { count: number; side: number }>();
  for (const dot of dots) {
    if (dot.cited !== undefined) continue;
    const side = 2 * radius(dot) + GAP + (dot.relation ? 0 : 2 * HALO);
    const sum = needed.get(dot.year) ?? { count: 0, side: 0 };
    needed.set(dot.year, {
      count: sum.count + 1,
      side: Math.max(sum.side, side),
    });
  }
  let lane = 0;
  for (const [year, { count, side }] of needed) {
    const { left, right } = room.get(year)!;
    const columns = Math.max(1, Math.floor((right - left) / side));
    lane = Math.max(lane, Math.ceil(count / columns) * side * 1.25 + 2);
  }
  return Math.min(lane, ground * 0.5);
}

/** The height of a shelf, in px. */
const SHELF = 8;

type Range = [from: number, to: number];

/** The nearest place where a paper touches none of the others. */
function freePlace(
  spot: Spot,
  [left, right]: Range,
  [top, bottom]: Range,
  others: readonly Spot[],
): [x: number, y: number] | undefined {
  const reach = reachOf(spot) + GAP;
  const near = others
    .map((other) => ({ x: other.x, y: other.y, apart: reach + reachOf(other) }))
    .filter(({ x, apart }) => x > left - apart && x < right + apart);
  // By height, so that a row looks at those around it only.
  const shelves: Array<typeof near> = [];
  let widest = 0;
  for (const other of near) {
    (shelves[Math.floor(other.y / SHELF)] ??= []).push(other);
    widest = Math.max(widest, other.apart);
  }
  const from = clamp(spot.y, top, Math.max(top, bottom));
  let best: [number, number] | undefined;
  let least = Infinity;
  for (let away = 0; away < least && away <= bottom - top + 1; away++)
    for (const y of away ? [from - away, from + away] : [from]) {
      if (y < top || y > bottom) continue;
      const blocked: Range[] = [];
      const last = Math.floor((y + widest) / SHELF);
      for (let at = Math.floor((y - widest) / SHELF); at <= last; at++)
        for (const other of shelves[at] ?? []) {
          const high = Math.abs(other.y - y);
          if (high >= other.apart) continue;
          const wide = Math.sqrt(other.apart ** 2 - high ** 2);
          blocked.push([other.x - wide, other.x + wide]);
        }
      const x = freeIn(spot.x, [left, right], blocked);
      if (x === undefined) continue;
      const cost = away + SIDEWAYS * Math.abs(x - spot.x);
      if (cost >= least) continue;
      least = cost;
      best = [x, y];
    }
  return best;
}

/** The value nearest to `wish` that lies in none of the blocked ranges. */
function freeIn(
  wish: number,
  [least, most]: Range,
  blocked: Range[],
): number | undefined {
  let best: number | undefined;
  let from = least;
  const gap = (to: number) => {
    if (to < from) return;
    const x = clamp(wish, from, to);
    if (best === undefined || Math.abs(x - wish) < Math.abs(best - wish))
      best = x;
  };
  for (const [a, b] of blocked.sort((one, two) => one[0] - two[0])) {
    gap(Math.min(a, most));
    from = Math.max(from, b);
  }
  gap(most);
  return best;
}
