import type { RefItem } from "../core/types";
import type { Relation } from "./list";

/**
 * Where the papers of a trail are drawn. This is geometry alone: a chart is
 * made from papers and a size, knows no screen, and the same papers always
 * give the same chart.
 */

/** A paper in the picture. */
export interface Dot {
  ref: RefItem;
  /** The list it comes from. The paper that all of it is about has none. */
  relation?: Relation;
  year: number;
  /** The library has it. */
  held: boolean;
  /** How often it is cited, where that is known. */
  cited?: number;
  /** How much the others here have to do with it. */
  weight: number;
}

/** One paper cites another one. */
export interface Link {
  from: Dot;
  to: Dot;
}

export interface Spot {
  dot: Dot;
  x: number;
  y: number;
  r: number;
}

/** A year that has papers, and its room from left to right. */
export interface YearRoom {
  year: number;
  left: number;
  right: number;
}

/** What a chart has to know about the small print in it. */
export interface Lettering {
  /** Its size in px. */
  size: number;
  width(text: string): number;
}

type Point = readonly [x: number, y: number];

/** Where a line begins, two points that bend it, and where it ends. */
export type Curve = readonly [Point, Point, Point, Point];

export interface Chart {
  width: number;
  height: number;
  /** Papers are above this line, years below it. */
  ground: number;
  spots: Array<Spot>;
  years: YearRoom[];
  /** The years that are written below, and where their middle is. */
  marks: Array<{ year: number; x: number }>;
  /** How high so many citations are. */
  levels: Array<{ count: number; y: number }>;
  /** Papers that nobody has counted the citations of are around here. */
  uncounted?: number;
  /** The line between two papers. */
  curve(a: Spot, b: Spot): Curve;
}

export interface Page {
  width: number;
  height: number;
  letters: Lettering;
}

/** The soft ring around the paper itself keeps others away. */
export const HALO = 4;
/** Between two papers, in px. */
export const GAP = 2;

export const clamp = (value: number, least: number, most: number) =>
  Math.max(least, Math.min(most, value));

/** How far a paper keeps others away. */
export const reachOf = ({ dot, r }: Spot) => r + (dot.relation ? 0 : HALO);

/** One decimal is enough on any screen. */
export const px = (value: number) => String(Math.round(value * 10) / 10);

/** A line as SVG has it. */
export function pathOf(curve: Curve): string {
  const [start, ...rest] = curve.map(([x, y]) => `${px(x)} ${px(y)}`);
  return `M${start}C${rest.join(" ")}`;
}

/** From left to right, but never so close that two of them touch. */
export function writtenYears(
  rooms: readonly YearRoom[],
  own: number,
  { size }: Lettering,
): Chart["marks"] {
  const marks: Chart["marks"] = [];
  const first = rooms.filter(({ year }) => year === own);
  for (const { year, left, right } of [...first, ...rooms]) {
    const x = (left + right) / 2;
    if (marks.every((mark) => Math.abs(mark.x - x) >= 3.2 * size))
      marks.push({ year, x });
  }
  return marks;
}

export interface Name {
  spot: Spot;
  text: string;
  x: number;
  /** The line the letters stand on. */
  y: number;
}

type Box = [left: number, top: number, right: number, bottom: number];

const meet = (a: Box, b: Box) =>
  a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

/**
 * Names beside papers, wherever one has room. Who comes first in `wanted` is
 * the first to get it.
 */
export function namesOf(
  chart: Chart,
  wanted: ReadonlyArray<{ spot: Spot; text: string; wide: number }>,
  /** Of the letters, in px. */
  size: number,
  most = Infinity,
): Array<Name> {
  const taken = chart.spots.map((spot): Box => {
    const reach = reachOf(spot) + 1;
    return [spot.x - reach, spot.y - reach, spot.x + reach, spot.y + reach];
  });
  const left = Math.min(...chart.years.map((room) => room.left));
  // A name is on the side that the line to the paper itself doesn't leave from.
  const own = chart.spots.find(({ dot }) => !dot.relation)?.x ?? left;
  const names: Array<Name> = [];
  for (const { spot, text, ...name } of wanted) {
    if (names.length >= most) break;
    if (!text) continue;
    const wide = name.wide + 2;
    const high = size * 1.15;
    const reach = reachOf(spot) + 2;
    const { x, y } = spot;
    const beside = [x + reach, x - reach - wide].map((a) => [a, y - high / 2]);
    if (x < own) beside.reverse();
    const aligned = [x - wide / 2, x - reach, x + reach - wide];
    const box = [
      ...beside,
      ...aligned.map((a) => [a, y - reach - high]),
      ...aligned.map((a) => [a, y + reach]),
    ]
      .map(([a, b]): Box => [a, b, a + wide, b + high])
      .find(
        (one) =>
          one[0] >= left &&
          one[2] <= chart.width &&
          one[1] >= 0 &&
          one[3] <= chart.ground &&
          !taken.some((other) => meet(one, other)),
      );
    if (!box) continue;
    // Two names in a row are not one name.
    taken.push([box[0] - size / 2, box[1], box[2] + size / 2, box[3]]);
    names.push({ spot, text, x: box[0] + 1, y: box[3] - size * 0.28 });
  }
  return names;
}

const POINTS = 10;

/** Some points of a line. */
const pointsOf = ([a, b, c, d]: Curve) =>
  Array.from({ length: POINTS }, (_, at): Point => {
    const to = (at + 0.5) / POINTS;
    const from = 1 - to;
    const on = (axis: 0 | 1) =>
      from ** 3 * a[axis] +
      3 * from * from * to * b[axis] +
      3 * from * to * to * c[axis] +
      to ** 3 * d[axis];
    return [on(0), on(1)];
  });

/** Where a card about a paper hides the least of the lines that are about it. */
export function cardBeside(
  { x, y, r }: Spot,
  { wide, high }: { wide: number; high: number },
  [left, top, right, bottom]: Box,
  curves: readonly Curve[],
): Point {
  const away = r + 9;
  const level = clamp(y - high / 2, top, Math.max(top, bottom - high));
  const [middle, ...aligned] = [x - wide / 2, x + away - wide, x - away].map(
    (a) => clamp(a, left, Math.max(left, right - wide)),
  );
  const rows = [y - away - high, y + away];
  const places: Point[] = [
    ...rows.map((b): Point => [middle, b]),
    ...rows.flatMap((b) => aligned.map((a): Point => [a, b])),
    [x - away - wide, level],
    [x + away, level],
  ];
  const points = curves.flatMap(pointsOf);
  let best = places[1];
  let least = Infinity;
  for (const place of places) {
    const [a, b] = place;
    if (a < left || b < top || a + wide > right || b + high > bottom) continue;
    const card: Box = [a, b, a + wide, b + high];
    const hidden = points.filter(([x, y]) => meet(card, [x, y, x, y])).length;
    if (hidden >= least) continue;
    least = hidden;
    best = place;
  }
  return best;
}
