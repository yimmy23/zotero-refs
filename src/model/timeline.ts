import type { RefItem } from "../core/types";

/** One paper on the time line. */
export interface Dot<T extends string = string> {
  ref: RefItem;
  relation: T;
  held: boolean;
}

/** All papers of a year, or of a few years where there is no room for one. */
export interface Column<T extends string = string> {
  from: number;
  to: number;
  dots: Array<Dot<T>>;
}

export type Years = readonly [from: number, to: number];

/** With more than this a column of dots says nothing but "many". */
export const MOST_DOTS = 12;
/** A dot and the space beside it, in px. */
const NARROWEST = 10;
const SPANS = [1, 2, 5, 10, 20, 50, 100];

export function yearOfPaper({ publishDate, year }: RefItem) {
  const found = String(year || publishDate || "").match(/\b(1[5-9]|20)\d\d\b/);
  return found ? Number(found[0]) : undefined;
}

export const isWithin = (ref: RefItem, [from, to]: Years) => {
  const year = yearOfPaper(ref);
  return year !== undefined && year >= from && year <= to;
};

/**
 * Put papers in the order of time. Every year between the first and the last
 * has its column, also an empty one: gaps are part of the story. `own` is the
 * year of the paper that all of them belong to.
 */
export function timeline<T extends string>(
  dots: ReadonlyArray<Dot<T>>,
  own: number | undefined,
  width: number,
): Array<Column<T>> {
  const years = dots.map(({ ref }) => yearOfPaper(ref));
  const known = [...years, own].filter((year) => year !== undefined);
  if (!known.length) return [];
  const last = known.reduce((a, b) => Math.max(a, b));
  const first = known.reduce((a, b) => Math.min(a, b));
  const room = Math.max(1, Math.floor(width / NARROWEST));
  const span =
    SPANS.find(
      (one) => Math.floor(last / one) - Math.floor(first / one) < room,
    ) ?? SPANS.at(-1)!;
  const start = Math.floor(first / span);
  const columns = Array.from(
    { length: Math.floor(last / span) - start + 1 },
    (_, at): Column<T> => ({
      from: (start + at) * span,
      to: (start + at) * span + span - 1,
      dots: [],
    }),
  );
  dots.forEach((dot, at) => {
    const year = years[at];
    if (year !== undefined)
      columns[Math.floor(year / span) - start].dots.push(dot);
  });
  return columns;
}
