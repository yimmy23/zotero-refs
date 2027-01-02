import type { RefItem } from "../core/types";

/**
 * Where the papers of a trail are drawn. This is geometry alone: a chart is
 * made from papers and a size, knows no screen, and the same papers always
 * give the same chart.
 */

/** A paper in the picture. */
export interface Dot<T extends string = string> {
  ref: RefItem;
  /** The list it comes from. The paper that all of it is about has none. */
  relation?: T;
  year: number;
  /** The library has it. */
  held: boolean;
  /** How often it is cited, where that is known. */
  cited?: number;
  /** How much the others here have to do with it. */
  weight: number;
}

/** One paper cites another one. */
export interface Link<T extends string = string> {
  from: Dot<T>;
  to: Dot<T>;
}

export interface Spot<T extends string = string> {
  dot: Dot<T>;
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

export interface Chart<T extends string = string> {
  width: number;
  height: number;
  /** Papers are above this line, years below it. */
  ground: number;
  spots: Array<Spot<T>>;
  years: YearRoom[];
  /** The years that are written below, and where their middle is. */
  marks: Array<{ year: number; x: number }>;
  /** How high so many citations are. */
  levels: Array<{ count: number; y: number }>;
  /** Papers that nobody has counted the citations of are around here. */
  uncounted?: number;
  /** A line between two papers, as an SVG path. */
  curve(a: Spot<T>, b: Spot<T>): string;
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
    if (marks.every((mark) => Math.abs(mark.x - x) >= 2.8 * size))
      marks.push({ year, x });
  }
  return marks;
}

export interface Name<T extends string = string> {
  spot: Spot<T>;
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
export function namesOf<T extends string>(
  chart: Chart<T>,
  wanted: ReadonlyArray<{ spot: Spot<T>; text: string }>,
  letters: Lettering,
  most = Infinity,
): Array<Name<T>> {
  const { size } = letters;
  const taken = chart.spots.map((spot): Box => {
    const reach = reachOf(spot) + 1;
    return [spot.x - reach, spot.y - reach, spot.x + reach, spot.y + reach];
  });
  const left = Math.min(...chart.years.map((room) => room.left));
  const names: Array<Name<T>> = [];
  for (const { spot, text } of wanted) {
    if (names.length >= most) break;
    if (!text) continue;
    const wide = letters.width(text) + 2;
    const high = size * 1.15;
    const reach = reachOf(spot) + 2;
    const { x, y } = spot;
    const box = (
      [
        [x + reach, y - high / 2],
        [x - reach - wide, y - high / 2],
        [x - wide / 2, y - reach - high],
        [x - wide / 2, y + reach],
      ] as const
    )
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
    taken.push(box);
    names.push({ spot, text, x: box[0] + 1, y: box[3] - size * 0.28 });
  }
  return names;
}
