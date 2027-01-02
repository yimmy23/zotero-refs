import type { RefItem } from "../core/types";

export type Years = readonly [from: number, to: number];

export function yearOfPaper({ publishDate, year }: RefItem) {
  const found = String(year || publishDate || "").match(/\b(1[5-9]|20)\d\d\b/);
  return found ? Number(found[0]) : undefined;
}

export const isWithin = (ref: RefItem, [from, to]: Years) => {
  const year = yearOfPaper(ref);
  return year !== undefined && year >= from && year <= to;
};
