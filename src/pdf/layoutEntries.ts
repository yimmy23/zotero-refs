import {
  ENTRY_END,
  STANDALONE_TAIL_HEADING,
  hasCitationEvidence,
  joinReferenceText,
  tailNoiseKind,
} from "./citationText";
import { entryStyle, numAtStart } from "./entryLabels";
import { pageLeft, type TextRow } from "./textRows";

/**
 * Splits a bibliography without usable numbers by the way it is set.
 *
 * Three settings occur: entries whose first row sticks out (hanging) or steps
 * in, entries separated by extra space, and plain rows where only the opening
 * words tell. The setting is measured over the whole list before the first
 * decision, and always on page positions, column by column.
 */

const laneOf = (row: TextRow) => `${row.pageNum ?? 0}/${row.column ?? 0}`;
const unit = (row: TextRow) => Math.max(row.height, 1);

/** Range dashes with spaces around them hide the end of an entry. */
const isFinished = (text: string) =>
  ENTRY_END.test(text.replace(/(\d)\s*([-–‒])\s*(?=\d)/g, "$1$2"));

interface Lane {
  rows: TextRow[];
  /** Where the outermost rows of the list start. */
  margin: number;
  /** Distance to the innermost row start. */
  spread: number;
}

/** Column margins. A lone label outside the text does not move a margin. */
function measureLanes(rows: TextRow[]) {
  const lanes = new Map<string, Lane>();
  for (const row of rows) {
    const lane = lanes.get(laneOf(row));
    if (lane) lane.rows.push(row);
    else lanes.set(laneOf(row), { rows: [row], margin: 0, spread: 0 });
  }
  for (const lane of lanes.values()) {
    const at = lane.rows.map(pageLeft).sort((a, b) => a - b);
    const strays = Math.min(4, at.length * 0.2);
    let first = 0;
    for (let i = 1; i <= strays; i++)
      if (at[i] - at[i - 1] > 4 * unit(lane.rows[0])) first = i;
    lane.margin = at[first];
    lane.spread = at[at.length - 1] - lane.margin;
  }
  return lanes;
}

const YEAR = /\b(?:1[5-9]|20)\d{2}[a-z]?\b/;

/**
 * Whether a column without a single wrapped row holds something else than
 * entries: a legend, a note, a stamp in the margin.
 */
function isForeign({ rows }: Lane, usualWidth: number) {
  if (rows.length > 2)
    return rows.filter((row) => YEAR.test(row.text)).length < rows.length / 3;
  // The first row of an entry can stand alone at the foot of a column.
  return !rows.some(
    (row) =>
      YEAR.test(row.text) ||
      (entryStyle(row.text) && row.width > usualWidth * 0.6),
  );
}

/** Most frequent distance of the other rows from the entry position, or 0. */
function wrappedShift(rows: TextRow[], offset: (row: TextRow) => number) {
  const votes = new Map<number, number>();
  const start = offset(rows[0]);
  for (const row of rows) {
    const shift = Math.round(offset(row) - start);
    const size = Math.abs(shift) / unit(rows[0]);
    if (size > 0.3 && size < 10) votes.set(shift, (votes.get(shift) ?? 0) + 1);
  }
  const support = (shift: number) =>
    [-1, 0, 1].reduce((sum, d) => sum + (votes.get(shift + d) ?? 0), 0);
  let best = 0;
  for (const shift of votes.keys())
    if (!best || support(shift) > support(best)) best = shift;
  return best;
}

/** Rows set off by more than the usual leading, when that marks entries. */
function spacedStarts(rows: TextRow[]): Set<TextRow> | null {
  const gaps: { row: TextRow; gap: number }[] = [];
  rows.forEach((row, i) => {
    const above = rows[i - 1];
    if (above && laneOf(above) === laneOf(row) && above.y > row.y)
      gaps.push({ row, gap: above.y - row.y });
  });
  if (gaps.length < 6) return null;
  const sorted = gaps.map(({ gap }) => gap).sort((a, b) => a - b);
  const leading = sorted[Math.floor(sorted.length / 4)];
  const wide = gaps.filter(({ gap }) => gap > 1.2 * leading);
  if (wide.length < 3 || wide.length > 0.7 * gaps.length) return null;
  const opening = wide.filter(({ row }) => entryStyle(row.text)).length;
  return opening >= 0.85 * wide.length
    ? new Set(wide.map(({ row }) => row))
    : null;
}

/** A larger section title followed by its own first subsection. */
function opensAppendix(entry: TextRow, row: TextRow, next?: TextRow) {
  const letter = row.text.match(/^([A-Z])\s+[A-Z\s]+$/)?.[1];
  return (
    !!letter &&
    !!next &&
    (row.pageNum ?? 0) > (entry.pageNum ?? 0) &&
    row.height > 1.15 * entry.height &&
    (ENTRY_END.test(entry.text) ||
      /\d[-–‒]\d+[,;]?\s+(?:1\d|20)\d{2}\.?$/.test(entry.text)) &&
    next.pageNum === row.pageNum &&
    next.y < row.y &&
    row.y - next.y < 4 * row.height &&
    Math.abs(pageLeft(next) - pageLeft(row)) < row.height &&
    next.text.startsWith(`${letter}.1 `)
  );
}

/** Author profiles replace the hanging setting with a block of prose. A title
 * such as "Dr. ..." alone is not evidence of one. */
function opensBiography(entry: TextRow, following: TextRow[]) {
  if (!isFinished(entry.text)) return false;
  const [first] = following;
  const end = following.findIndex(
    (row) =>
      laneOf(row) !== laneOf(first) ||
      Math.abs(pageLeft(row) - pageLeft(first)) >=
        Math.max(1, first.height * 0.2),
  );
  const block = end < 0 ? following : following.slice(0, end);
  return (
    block.length >= 3 &&
    !/\b(?:1\d|20)\d{2}\b/.test(first.text) &&
    !block.some((row) => hasCitationEvidence(row.text)) &&
    /\b(?:his|her|their)\s+research\s+(?:interests?|areas?|focuses)|\b(?:he|she)\s+(?:is|has|completed)\b/i.test(
      block.map((row) => row.text).join(" "),
    )
  );
}

const PUBLISHER_NOTICE = /^(?:publisher['’]?s\s*note|springer nature remains)/i;
/** "Received 1 May 2020". "Received doses..." can be a title. */
const HISTORY_DATE =
  /^received:?(?:(?:january|february|march|april|may|june|july|august|september|october|november|december)(?:\d{1,2},)?\d{4}|\d{1,2}[a-z]+\d{4})(?=[;,.]|revised|accepted|$)/i;

/** Opening words of notices that no citation starts with, without spaces: they
 * can be letter-spaced or broken at ligatures. */
const NOTICE =
  /^(?:(?:conflicts?ofinterests?|competinginterests?)(?:statement)?[:.]?theauthors?declare|theauthors?declares?(?:that|no)|(?:supportinginformation)?additionalsupportinginformation(?:may|can)befound|publisher'?snote:?springernatureremainsneutral|(?:howto)?citethisarticle(?:as)?:)/i;
const BIOGRAPHY = /^(?:(?:authors?'?)?biograph(?:y|ies)|abouttheauthors?):?$/i;
/** Key points or questions in a box, unlike a mark before a citation. */
const opensBullets = (entry: TextRow, rows: TextRow[]) =>
  /^[•●]\s/.test(rows[0].text) &&
  !/^[•●]/.test(entry.text) &&
  !rows.some((row) => YEAR.test(row.text) || hasCitationEvidence(row.text));
function opensNotice(rows: TextRow[]) {
  const text = rows.map((row) => row.text).join("");
  return NOTICE.test(text.replace(/\s+/g, "").replace(/[‘’]/g, "'"));
}

/** Whether a year follows before the next notice begins. */
function isDated(rows: TextRow[]) {
  const next = rows.findIndex((row, k) => k > 0 && tailNoiseKind(row.text));
  return rows
    .slice(0, next < 0 ? rows.length : next)
    .some((row) => YEAR.test(row.text.replace(/(?:©|copyright)\s.*$/i, "")));
}

/** Whether the list is over before row `i`. */
function endsList(entry: TextRow, rows: TextRow[], i: number) {
  const row = rows[i];
  const text = row.text.trim();
  const kind = isFinished(entry.text) ? tailNoiseKind(text) : null;
  // Titles and organisations can begin with the same words, but then a year
  // follows soon. The year of a copyright line below is not one of those.
  if (kind && !isDated(rows.slice(i, i + 4)))
    return kind === "heading" || laneOf(row) === laneOf(rows[i - 1]);
  return (
    STANDALONE_TAIL_HEADING.test(text) ||
    HISTORY_DATE.test(text.replace(/\s+/g, "")) ||
    opensNotice(rows.slice(i, i + 2)) ||
    BIOGRAPHY.test(text.replace(/\s+/g, "")) ||
    opensBullets(entry, rows.slice(i)) ||
    (PUBLISHER_NOTICE.test(text) &&
      tailNoiseKind(text) === "boilerplate" &&
      (isFinished(entry.text) || hasCitationEvidence(entry.text))) ||
    opensAppendix(entry, row, rows[i + 1])
  );
}

export interface LayoutSpan {
  /** Index of the first row of every entry. */
  starts: number[];
  /** Index after the last row that belongs to the list. */
  end: number;
}

export function splitByLayout(rows: TextRow[], span?: LayoutSpan): TextRow[] {
  if (!rows.length) return [];
  const lanes = measureLanes(rows);
  const offset = (row: TextRow) =>
    pageLeft(row) - lanes.get(laneOf(row))!.margin;
  const style = entryStyle(rows[0].text);
  const start = offset(rows[0]);
  const shift = wrappedShift(rows, offset);
  const spaced = shift ? null : spacedStarts(rows);
  const enclosed = style === "bracket" || style === "parenthesis";
  const widths = rows.map((row) => row.width).sort((a, b) => a - b);
  const usualWidth = widths[Math.floor(widths.length * 0.75)];
  const reach = shift ? Math.abs(shift) / 2 : unit(rows[0]) / 2;

  const inPosition = (row: TextRow) => Math.abs(offset(row) - start) < reach;
  // The first entry of a list by name can begin with a number, as in
  // "40 CFR 51". Then it is not 1, and few other entries have one.
  const label = numAtStart(rows[0].text);
  const labelled = () => {
    const openings = rows.filter(inPosition);
    const numbered = openings.filter((row) => numAtStart(row.text) > 0);
    return numbered.length * 4 > openings.length;
  };
  const hanging = shift > 0 && (!label || (label > 1 && !labelled()));
  const opens = (row: TextRow, entry: TextRow) => {
    if (enclosed) return entryStyle(row.text) === style;
    if (spaced)
      return (
        spaced.has(row) ||
        (laneOf(row) !== laneOf(entry) &&
          entryStyle(row.text) === style &&
          isFinished(entry.text))
      );
    return inPosition(row) && (hanging || entryStyle(row.text) === style);
  };
  // Behind this row nothing takes the position of a new entry any more.
  const lastInPosition = rows.findLastIndex(
    (row) => inPosition(row) && entryStyle(row.text) === style,
  );

  const entries: TextRow[] = [];
  const starts: number[] = [];
  /** Page positions at which entries were seen to start. */
  const margins = new Set<number>();
  let lane = "";
  let skipping = false;
  let aside = false;
  let entry!: TextRow;
  let end = rows.length;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (i && laneOf(row) !== lane) {
      // A margin column with acknowledgements can stand between two columns of
      // the list. The list is not over while dated rows follow behind it.
      const after = rows
        .slice(i)
        .filter((other) => laneOf(other) !== laneOf(row));
      aside =
        STANDALONE_TAIL_HEADING.test(row.text.trim()) &&
        after.length > 5 &&
        after.filter((other) => YEAR.test(other.text)).length >
          after.length * 0.2;
    }
    if (i && laneOf(row) !== lane && hanging) {
      skipping =
        tailNoiseKind(row.text) === "boilerplate" &&
        (isFinished(entry.text) || /[.。]\s*$/.test(entry.text));
      // A column can hold nothing but the wrapped rows of one long entry. Its
      // own margin then is the wrapped position of a column seen before.
      const own = lanes.get(laneOf(row))!;
      const wrapped =
        own.spread < shift / 2 &&
        [...margins].some(
          (margin) =>
            Math.abs(own.margin - shift - margin) <=
            Math.max(1, row.height * 0.2),
        );
      const open =
        !/[.。]\s*$/.test(entry.text) ||
        (!ENTRY_END.test(row.text) && !hasCitationEvidence(row.text));
      if (wrapped && open && !ENTRY_END.test(entry.text)) own.margin -= shift;
      else if (own.spread < shift / 2) skipping ||= isForeign(own, usualWidth);
      else if (own.rows.length > 3 && /[.。]\s*$/.test(entry.text))
        skipping ||= !own.rows.some((other) => YEAR.test(other.text));
    }
    lane = laneOf(row);
    if (
      entries.length >= 2 &&
      !aside &&
      (endsList(entry, rows, i) ||
        (hanging && opensBiography(entry, rows.slice(i, i + 6))))
    ) {
      end = i;
      break;
    }
    if (skipping || aside) continue;
    if (!i || opens(row, entry)) {
      entry = { ...row };
      entries.push(entry);
      starts.push(i);
      margins.add(pageLeft(row));
      continue;
    }
    // Page furniture and captions stand far outside the two positions that
    // rows of the list take. Behind the last entry they end the list.
    const outside = Math.max(
      -offset(row),
      offset(row) - Math.max(start, start + shift),
    );
    if (outside > 5 * unit(row)) {
      if (i < lastInPosition) continue;
      end = i;
      break;
    }
    entry.text = joinReferenceText(entry.text, row.text, entry.url, row.url);
    if (row.url) entry.url = row.url;
  }
  if (span) {
    span.starts.push(...starts);
    span.end = end;
  }
  return entries;
}
