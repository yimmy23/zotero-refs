import { isHttpUrl } from "../core/text";

/** A piece of text drawn by the PDF, as pdf.js reports it. */
export interface TextRun {
  str: string;
  dir?: string;
  fontName?: string;
  height: number;
  width: number;
  /** Text matrix; its last two numbers are the drawing position. */
  transform: number[];
}

/** One printed row of text. */
export interface TextRow {
  x: number;
  y: number;
  text: string;
  height: number;
  width: number;
  url?: string;
  /** Type sizes of the runs in this row. */
  sizes: number[];
  /** What the row was joined from, to find the links printed over it. */
  runs?: TextRun[];
  /** Position in the page's drawing order: rises with every new text flow. */
  column?: number;
  pageNum?: number;
  /** Position on the page, once `x` is measured from the column margin. */
  pageX?: number;
  /** Page position of that column margin. */
  laneX?: number;
  /** printed margin page number, reconstructed in geometric glyph order */
  folio?: number;
  /** Reconstructed from marked image spans, not ordinary text objects. */
  tagged?: boolean;
}

/** A clickable area of the page. */
export interface LinkArea {
  /** left, bottom, right, top */
  rect: number[];
  url?: string;
  unsafeUrl?: string;
}

/** Position on the page, whether or not `x` was made relative. */
export const pageLeft = (row: TextRow) => row.pageX ?? row.x;

const tenth = (value: number) => Math.round(value * 10) / 10;

/** Length that two intervals have in common; negative when they are apart. */
const shared = (a: number, b: number, c: number, d: number) =>
  Math.min(b, d) - Math.max(a, c);

const LONE_LABEL = /^[[(]?\d{1,3}[.)\]]?$/;
const PROSE_START = /^[\p{L}[(“"']/u;

/**
 * Collects the runs of one printed row. The size that sets most of the
 * characters is the row's own size, and its baseline is the row's baseline.
 * Raised and lowered marks then belong to the row without changing either.
 */
class RowBuilder {
  private readonly runs: TextRun[] = [];
  private readonly characters = new Map<number, number>();
  private text = "";
  private left = Infinity;
  private right = -Infinity;
  /** Vertical band that a further run has to share. */
  private base = 0;
  private size = 0;

  constructor(run: TextRun) {
    this.add(run);
  }

  private static extent(run: TextRun): [number, number] {
    const at = run.transform[4];
    return run.width < 0 ? [at + run.width, at] : [at, at + run.width];
  }

  /** A number printed in the margin, waiting for the text it counts. */
  private labels(run: TextRun, gap: number): boolean {
    return (
      LONE_LABEL.test(this.text.trim()) &&
      PROSE_START.test(run.str.trim()) &&
      gap >= -1 &&
      gap < 5 * this.size
    );
  }

  /** Adds the run if it is printed in this row. */
  take(run: TextRun): boolean {
    const [from, to] = RowBuilder.extent(run);
    const y = run.transform[5];
    const common = shared(this.base, this.base + this.size, y, y + run.height);
    const half = Math.min(this.size, run.height) / 2;
    const label = common > half && this.labels(run, from - this.right);
    if (!label) {
      // Rows of neighbouring columns share a baseline. Only a word space, not
      // a gutter, may lie between two parts of the same row.
      const apart = -shared(this.left, this.right, from, to);
      if (apart > 3 * Math.max(this.size, run.height, 6)) return false;
      if (common < half && tenth(y) !== tenth(this.base)) return false;
    }
    this.add(run, label);
    return true;
  }

  private add(run: TextRun, afterLabel = false) {
    const [from, to] = RowBuilder.extent(run);
    this.text += this.runs.length ? ` ${run.str}` : run.str;
    this.runs.push(run);
    this.left = Math.min(this.left, from);
    this.right = Math.max(this.right, to);
    const count = this.characters.get(run.height) ?? 0;
    this.characters.set(run.height, count + run.str.trim().length);
    if (this.runs.length === 1 || afterLabel) {
      this.base = run.transform[5];
      this.size = run.height;
    }
  }

  build(): TextRow {
    let size = this.size;
    for (const [height, count] of this.characters)
      if (count > (this.characters.get(size) ?? 0)) size = height;
    const x = tenth(this.left);
    return {
      x,
      y: tenth(this.base),
      text: this.text,
      height: size,
      width: this.right - this.left,
      sizes: this.runs.map((run) => run.height),
      runs: this.runs,
    };
  }
}

/** Joins the runs of a page into printed rows, in drawing order. */
export function buildRows(runs: TextRun[]): TextRow[] {
  const rows: RowBuilder[] = [];
  for (const run of runs)
    if (!rows.at(-1)?.take(run)) rows.push(new RowBuilder(run));
  return rows.map((row) => row.build());
}

/**
 * Gives every row the address of the link printed over it. An area that only
 * touches the next row is not a link of that row, so half of the smaller box
 * has to be covered in both directions. Addresses come from an untrusted file
 * and are opened later: anything but a web address is ignored.
 */
export function attachLinks(rows: TextRow[], areas: LinkArea[]) {
  const links = areas.flatMap(({ rect, url, unsafeUrl }) => {
    const target = url || unsafeUrl;
    return rect && isHttpUrl(target) ? [{ rect, target }] : [];
  });
  const covers = (a: number, b: number, from: number, size: number) => {
    const smaller = Math.min(b - a, size);
    return smaller > 0 && shared(a, b, from, from + size) >= smaller / 2;
  };
  /** Of links on top of each other the last one is in front. */
  const over = ({ transform, width, height }: TextRun) =>
    links.findLast(
      ({ rect: [left, bottom, right, top] }) =>
        covers(bottom, top, transform[5], height) &&
        covers(left, right, transform[4], width),
    )?.target;
  if (!links.length) return;
  for (const row of rows) {
    for (const run of row.runs ?? []) if ((row.url = over(run))) break;
  }
}
