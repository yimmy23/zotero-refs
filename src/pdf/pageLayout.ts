import { numAtStart } from "./entryLabels";
import { pageLeft, type TextRow } from "./textRows";

/** Splits a page into the pieces that the bibliography search works with. */

/** Letters of a row. Page numbers, also roman ones, change between pages. */
const lettersOf = (text: string) => {
  const compact = text.replace(/\s+/g, "");
  return /^[ivxlc]{1,6}$/i.test(compact) ? "" : compact.replace(/\d+/g, "");
};

/** The rows of the pages read so far, found by their letters. */
export class RunningMatter {
  private readonly pages = new Map<number, Map<string, TextRow[]>>();
  private readonly reprints = new Map<string, boolean>();

  add(page: number, rows: TextRow[]) {
    if (this.pages.has(page)) return;
    const index = new Map<string, TextRow[]>();
    for (const row of rows) {
      const letters = lettersOf(row.text);
      const known = index.get(letters);
      if (known) known.push(row);
      else index.set(letters, [row]);
    }
    this.pages.set(page, index);
  }

  /**
   * Whether one page reprints most of the other, as the two languages of a
   * bilingual paper do with their reference list.
   */
  private isReprint(page: number, other: number): boolean {
    const key = `${Math.min(page, other)}/${Math.max(page, other)}`;
    let known = this.reprints.get(key);
    if (known === undefined) {
      const words = (of: number) =>
        [...(this.pages.get(of)?.values() ?? [])]
          .flat()
          .map((row) => row.text.trim())
          .filter((text) => text.length > 20);
      const theirs = new Set(words(other));
      const mine = words(page);
      const same = mine.filter((text) => theirs.has(text)).length;
      known = same >= 10 && same > 0.4 * Math.min(mine.length, theirs.size);
      this.reprints.set(key, known);
    }
    return known;
  }

  /** On how many other pages the same words stand in the same place. */
  repeats(page: number, row: TextRow, exactly = false): number {
    const letters = lettersOf(row.text);
    const near = (a: number, b: number) => Math.abs(a - b) <= 1;
    const isTwin = (twin: TextRow) => {
      if (exactly && row.text !== twin.text) return false;
      if (!near(row.y, twin.y) || !near(row.height, twin.height)) return false;
      const left = pageLeft(row) - pageLeft(twin);
      const right = left + row.width - twin.width;
      // A longer page number moves one end of the row, not both. Without any
      // letters the whole extent has to agree.
      return letters.length > 2
        ? near(left, 0) || near(right, 0)
        : near(left, 0) && near(right, 0);
    };
    let count = 0;
    for (const [other, index] of this.pages)
      if (
        other !== page &&
        index.get(letters)?.some(isTwin) &&
        !this.isReprint(page, other)
      )
        count++;
    return count;
  }
}

/** The first row of a figure legend or of a table title. */
export const isFloatTitle = (text: string) =>
  /^(?:supplement(?:ary|al))?(?:table|figure|fig)s?[.:]?s?\d/i.test(
    text.replace(/\s+/g, ""),
  );

/**
 * Numbers the text flows of a page. Within a flow every row lies under the
 * one before it and under some part of the flow; a jump to the page's upper
 * part or out to the side begins the next one.
 */
export function numberFlows(rows: TextRow[], page: number) {
  let flow = -1;
  let left = 0;
  let right = 0;
  let floor = -Infinity;
  for (const row of rows) {
    const end = row.x + row.width;
    if (row.y > floor || row.x > right || end < left) {
      flow++;
      left = row.x;
      right = end;
    }
    left = Math.min(left, row.x);
    right = Math.max(right, end);
    floor = row.y;
    row.column = flow;
    row.pageNum = page;
  }
}

/** Whether two neighbouring rows are set in about the same type size. */
export const sameType = (a: TextRow, b: TextRow) =>
  Math.min(...a.sizes) < 1.3 * Math.max(...b.sizes) &&
  Math.min(...b.sizes) < 1.3 * Math.max(...a.sizes);

/** Cuts rows into blocks at a change of type size or an empty stretch. */
export function splitBlocks(rows: TextRow[]): TextRow[][] {
  const blocks: TextRow[][] = [];
  rows.forEach((row, i) => {
    const above = rows[i - 1];
    const connected =
      above &&
      sameType(above, row) &&
      (above.column !== row.column || above.y - row.y <= 3 * row.height);
    if (connected) blocks[blocks.length - 1].push(row);
    else blocks.push([row]);
  });
  return blocks;
}

/** A title in capitals at the top of a page begins something new. */
export const opensSection = (text: string) =>
  /^(?=.{6,60}$)\p{Lu}{3,}(?:[\s&-]+\p{Lu}{2,})*$/u.test(text.trim());

/**
 * Some pages draw their figures after the text. Such a tail is a long run of
 * labels: a few words each, much narrower than the page's usual rows, undated.
 */
export function withoutTrailingArt(rows: TextRow[]): TextRow[] {
  const widths = rows.map((row) => row.width).sort((a, b) => a - b);
  const usual = widths[Math.floor(widths.length * 0.75)];
  const isLabel = (row: TextRow) =>
    row.width < usual / 2 &&
    row.text.length <= 24 &&
    !/\b(?:19|20)\d{2}\b/.test(row.text);
  const end = rows.findLastIndex((row) => !isLabel(row)) + 1;
  return end > 0 && rows.length - end >= 10 ? rows.slice(0, end) : rows;
}

/** Measures the rows of a block from the margin of their own column. */
export function alignToMargins(block: TextRow[]) {
  const laneOf = (row: TextRow) => `${row.pageNum}/${row.column}`;
  const margins = new Map<string, number>();
  for (const row of block) {
    row.pageX = pageLeft(row);
    const margin = margins.get(laneOf(row)) ?? Infinity;
    margins.set(laneOf(row), Math.min(margin, row.pageX));
  }
  for (const row of block) {
    row.laneX = margins.get(laneOf(row))!;
    row.x = Math.floor(row.pageX! - row.laneX);
  }
}

const surname = (row?: TextRow) =>
  (row?.text.match(/\p{L}[\p{L}'’-]*/u)?.[0] ?? "")
    .normalize("NFD")
    .replace(/[^\p{L}]/gu, "")
    .toLowerCase();

/** The rows of a column that stand at its left margin. */
function marginRows(rows: TextRow[]) {
  const margin = Math.min(...rows.map((row) => row.x));
  return rows.filter((row) => row.x - margin < 0.3 * row.height);
}

/**
 * Finds the place of a column in a list ordered by name, or -1. It has to be
 * set like the list, hold dated entries in alphabetical order and fit by both
 * position and name between the columns around it.
 */
function placeByName(rows: TextRow[], below: TextRow[]): number {
  const starts = marginRows(rows);
  const height = below[0].height;
  if (
    starts.length < 4 ||
    starts.length > 0.7 * rows.length ||
    rows.some((row) => Math.abs(row.height - height) > 0.1 * height) ||
    rows.filter((row) => /\b(?:1[89]|20)\d{2}[a-z]?\b/.test(row.text)).length <
      0.8 * starts.length
  )
    return -1;
  const names = starts.map(surname);
  if (names.some((name, i) => !name || (i > 0 && name < names[i - 1])))
    return -1;
  const left = Math.min(...rows.map((row) => row.x));
  const right = Math.max(...rows.map((row) => row.x + row.width));
  const next = below.findIndex((row) => row.x > left);
  const at = next < 0 ? below.length : next;
  const before = below.slice(0, at);
  const after = below.slice(at);
  if (
    !before.length ||
    before.some((row) => row.x + row.width > left) ||
    after.some((row) => row.x < right)
  )
    return -1;
  const lane = before.filter((row) => row.column === before.at(-1)!.column);
  return surname(marginRows(lane).at(-1)) <= names[0] &&
    (!after.length ||
      names.at(-1)! <=
        surname(
          marginRows(after.filter((row) => row.column === after[0].column))[0],
        ))
    ? at
    : -1;
}

/**
 * A page may draw its right column first. Moves the rows drawn before the
 * heading that go on with the list below it into that list, and returns them.
 */
export function takeColumnDrawnEarly(
  earlier: TextRow[],
  below: TextRow[],
): TextRow[] {
  if (!below.length) return [];
  const last = Math.max(0, ...below.map((row) => numAtStart(row.text)));
  const edge = Math.max(...below.map((row) => row.x + row.width));
  const flows = new Set(earlier.map((row) => row.column));
  for (const flow of flows) {
    const rows = earlier.filter((row) => row.column === flow);
    const first = rows.map((row) => numAtStart(row.text)).find((n) => n > 0);
    const at =
      last && first === last + 1 && rows.every((row) => row.x > edge)
        ? below.length
        : placeByName(rows, below);
    if (at < 0) continue;
    below.splice(at, 0, ...rows);
    return rows;
  }
  return [];
}
