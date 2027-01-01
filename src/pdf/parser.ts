import { refTextToInfo, isHttpUrl, extractIdentifiers } from "../core/text";
import type { RefItem } from "../core/types";
import {
  marginStart,
  recoverNumbered,
  refineBoundaries,
  reviewBatches,
  type BoundaryReviewer,
} from "./boundaryEngine";
import {
  ENTRY_END,
  STANDALONE_TAIL_HEADING,
  continuationEvidence,
  hasBookPublicationEvidence,
  hasCitationEvidence,
  joinReferenceText,
  startsNewBlock,
  tailNoiseKind,
} from "./citationText";
import {
  REFERENCE_NUMBER_PREFIX,
  compactLeadingDigits,
  entryShare,
  entryStyle,
  numAtStart,
} from "./entryLabels";
import { splitByLayout, type LayoutSpan } from "./layoutEntries";
import {
  RunningMatter,
  alignToMargins,
  isFloatTitle,
  numberFlows,
  opensSection,
  sameType,
  splitBlocks,
  takeColumnDrawnEarly,
  withoutTrailingArt,
} from "./pageLayout";
import { PageReads } from "./pageReads";
import {
  attachLinks,
  buildRows,
  pageLeft,
  type LinkArea,
  type TextRow,
  type TextRun,
} from "./textRows";
import { taggedReferenceRows } from "./taggedText";
import { mergeFlatAuthorYearReferences } from "./groupedReferences";
import {
  segmentGroupedStudyReferences,
  type GroupedStudyDecision,
  type GroupedStudyEntry,
} from "./groupedStudyReferences";
import { getPref } from "../utils/prefs";
import { getString } from "../utils/locale";
import {
  PDFReadSession,
  PDFReadInterrupted,
  type PDFReadOptions,
} from "./parserSession";

/**
 * Finds the bibliography of a PDF and splits it into entries.
 *
 * 1. `textRows` joins the drawn text into rows, `pageLayout` finds running
 *    matter, text flows and blocks.
 * 2. `findBibliography` searches the pages from the back for the list.
 * 3. `splitEntries` follows the printed numbers. Only lists without usable
 *    numbers are split by their setting, in `layoutEntries`.
 *
 * Every rule here answers a real PDF. Compare the results on the regression
 * scripts and the open-access corpus (scripts/parser-corpus) before and after
 * a change.
 */

export interface ParseProgress {
  (message: string, pct: number): void;
}

/**
 * Restore two-column reading order only when the numbering independently
 * proves it. Some PDFs emit 1, 4, 2, 5, 3, 6 down both columns together.
 * Never sort an arbitrary page by x/y: that would pull captions into its
 * bibliography. Ambiguous bands, reset numbers and large block gaps keep
 * their original order.
 */
function restoreNumberedColumnOrder(lines: TextRow[]): TextRow[] {
  const starts = lines.filter((line) => numAtStart(line.text) > 0);
  if (starts.length < 4) return lines;
  const numbers = starts.map((line) => numAtStart(line.text));
  if (!numbers.some((n, i) => i > 0 && n < numbers[i - 1])) return lines;
  if (new Set(numbers).size !== numbers.length) return lines;
  const unit = Math.max(6, ...starts.map((line) => line.height));
  const bands: TextRow[][] = [];
  for (const line of starts) {
    const band = bands.find((group) => Math.abs(group[0].x - line.x) <= unit);
    if (band) band.push(line);
    else bands.push([line]);
  }
  if (bands.length !== 2 || bands.some((band) => band.length < 2)) return lines;
  bands.sort((a, b) => a[0].x - b[0].x);
  const leftEdge = Math.max(...bands[0].map((line) => line.x + line.width));
  const rightEdge = Math.min(...bands[1].map((line) => line.x));
  if (rightEdge - leftEdge < 2 * unit) return lines;
  const ordered = bands.flat().map((line) => numAtStart(line.text));
  if (ordered.some((n, i) => i > 0 && n !== ordered[i - 1] + 1)) return lines;

  const boundary = (leftEdge + rightEdge) / 2;
  const first = lines.indexOf(starts[0]);
  const last = lines.indexOf(starts[starts.length - 1]);
  const grouped: TextRow[][] = [[], []];
  let end = first;
  for (; end < lines.length; end++) {
    const line = lines[end];
    const band =
      line.x + line.width <= boundary ? 0 : line.x >= boundary ? 1 : -1;
    if (band < 0) break;
    const prev = grouped[band][grouped[band].length - 1];
    const top = bands[band][0];
    if (line.x < top.x - unit || line.y > top.y + unit) break;
    if (prev && (line.y > prev.y + unit || prev.y - line.y > 4.5 * unit)) break;
    grouped[band].push(line);
  }
  if (end <= last) return lines;
  return [
    ...lines.slice(0, first),
    ...grouped[0],
    ...grouped[1],
    ...lines.slice(end),
  ];
}

/**
 * Puts the left column first when a page draws its right column before it.
 * The numbers have to prove it: down the left margin and then down the right
 * one, they count on without a gap. Wrapped rows can open with a number too,
 * but stand at neither margin.
 */
function restoreSwappedColumns(lines: TextRow[]): TextRow[] {
  const margins: TextRow[][] = [];
  for (const line of lines) {
    if (!numAtStart(line.text)) continue;
    const margin = margins.find(([row]) => Math.abs(row.x - line.x) <= 3);
    if (margin) margin.push(line);
    else margins.push([line]);
  }
  const [first, second] = margins.sort((a, b) => b.length - a.length);
  if (!second || second.length < 2) return lines;
  const [left, right] =
    first[0].x < second[0].x ? [first, second] : [second, first];
  const numbers = [...left, ...right].map((line) => numAtStart(line.text));
  if (numbers.some((n, i) => i > 0 && n !== numbers[i - 1] + 1)) return lines;
  const gutter = right[0].x;
  const inLeft = (line?: TextRow) => !!line && line.x + line.width <= gutter;
  const inRight = (line?: TextRow) => !!line && line.x >= gutter - 3;
  // The first rows of a column can still belong to the entry before it.
  let rightStart = lines.indexOf(right[0]);
  while (inRight(lines[rightStart - 1])) rightStart--;
  let leftStart = lines.indexOf(left[0]);
  if (leftStart < lines.indexOf(right[right.length - 1])) return lines;
  while (
    inLeft(lines[leftStart - 1]) &&
    lines[leftStart - 1].y > lines[leftStart].y &&
    lines[leftStart - 1].y - lines[leftStart].y < 3 * lines[leftStart].height
  )
    leftStart--;
  let leftEnd = lines.indexOf(left[left.length - 1]) + 1;
  while (inLeft(lines[leftEnd]) && lines[leftEnd].y < lines[leftEnd - 1].y)
    leftEnd++;
  if (!lines.slice(leftStart, leftEnd).every(inLeft)) return lines;
  // A running head drawn between the columns belongs to neither.
  const early = lines.slice(rightStart, leftStart);
  return [
    ...lines.slice(0, rightStart),
    ...early.filter((line) => !inRight(line)),
    ...lines.slice(leftStart, leftEnd),
    ...early.filter(inRight),
    ...lines.slice(leftEnd),
  ];
}

/** index of the line that starts a numbered list at 1 (2 must follow soon) */
function findNumberedStart(lines: TextRow[], within = 12): number {
  for (let i = 0; i < Math.min(lines.length, within); i++) {
    if (numAtStart(lines[i].text) !== 1) continue;
    const probe = lines
      .slice(i + 1, i + 40)
      .some((l) => numAtStart(l.text) === 2);
    if (probe) return i;
  }
  return -1;
}

type Verdict = "accept" | "stray" | "end";

/** A separately drawn continuation remains in its justified text row. */
function sameBaselineTail(
  prev: TextRow,
  line: TextRow,
  columnRight: number,
): boolean {
  const h = Math.max(prev.height, line.height, 6);
  return (
    line.pageNum === prev.pageNum &&
    (!ENTRY_END.test(prev.text) ||
      /^(?:doi|pmid|pmcid|url|available|accessed|retrieved|epub|published|cited|updated|online)\s*:?$/i.test(
        line.text.trim(),
      ) ||
      /^(?:https?:\/\/\S+|10\.\d{4,9}\/\S+)/i.test(line.text.trim())) &&
    Math.abs(line.y - prev.y) <= 0.2 * h &&
    pageLeft(line) >= pageLeft(prev) + prev.width - 1 &&
    pageLeft(line) - (pageLeft(prev) + prev.width) < 8 * h &&
    pageLeft(line) + line.width <= columnRight + h
  );
}

/**
 * May `line` continue the entry whose most recent accepted line is `prev`?
 *
 * The text stream of a page is NOT reading order: figures, axis labels,
 * captions, running heads and footers are frequently drawn AFTER the body
 * text, so the lines that follow an entry in the stream can sit anywhere on
 * the page (JAMA draws the whole figure after the references — 45 lines of
 * axis labels were glued to the last entry). Geometry decides:
 *  - a later page continues the entry (the cut-off tail of the last entry
 *    of page N is the top of page N+1);
 *  - below `prev` in the same column band (entry starts and wrapped lines
 *    differ by the hanging indent only) without a block-sized vertical gap
 *    continues it — double-spaced manuscripts put ~2.4 heights between
 *    wrapped lines, so 4.5 is generous;
 *  - above `prev` and clearly to its RIGHT is the top of the next column;
 *  - anything else is a stray line of another block: dropped, and the
 *    entry goes on with its next plausible line (a running footer drawn
 *    between the two halves of an entry must not cost the second half).
 *
 * The LAST entry has no following number to bound the damage, so it gets
 * stricter treatment: after a stray line no more column jumps; a column
 * jump must look like a column line (not an axis label, not a page-wide
 * caption); and once the entry reads as complete (ENTRY_END) a line that
 * starts like a new block ends it.
 */
function continuationVerdict(
  prev: TextRow,
  line: TextRow,
  ctx: {
    isLast: boolean;
    strayed: boolean;
    firstWidth: number;
    columnRight: number;
    row?: TextRow;
  },
): Verdict {
  const pp = prev.pageNum ?? 0;
  const lp = line.pageNum ?? 0;
  const closes =
    ctx.isLast && ENTRY_END.test(prev.text) && startsNewBlock(line.text);
  if (lp !== pp) {
    if (lp < pp) return "stray";
    // Once the final citation is complete, the top of another page is
    // usually running matter. Its page number/lowercase text must not
    // bypass the capital-letter new-block guard. Explicit citation
    // addenda (DOI, PMID, availability/access dates) may still continue.
    if (
      ctx.isLast &&
      ENTRY_END.test(prev.text) &&
      !/^(?:doi[:\s]|PMID[:\s]|PMCID[:\s]|URL[:\s]|(?:Available|Accessed|Retrieved|Epub|Published|Updated|Cited)\b|https?:\/\/|10\.\d{4,9}\/)/i.test(
        line.text.trim(),
      )
    )
      return "end";
    return closes ? "end" : "accept";
  }
  // floor the unit so PDFs that report tiny text heights (some OCR text
  // layers say 1) do not reject every continuation line
  const h = Math.max(prev.height, line.height, 6);
  const px = pageLeft(prev);
  const lx = pageLeft(line);
  // Widely justified rows may draw their final word separately. A shared
  // baseline inside the already-established column is not a column jump.
  if (sameBaselineTail(prev, line, ctx.columnRight)) {
    return closes ? "end" : "accept";
  }
  // A rejected fragment of this composite row cannot become a column
  // jump: its gap, column bound and complete-citation guards still apply.
  if (ctx.row === prev && Math.abs(line.y - prev.y) <= 0.2 * h) return "stray";
  if (line.y < prev.y) {
    if (Math.abs(lx - px) < 5 * h && prev.y - line.y < 4.5 * h) {
      return closes ? "end" : "accept";
    }
    return "stray";
  }
  if (lx > px + 4 * h) {
    // Moving upward within the known column is another block, not a jump
    // to a new column (for example, an appendix table label above the tail).
    if (lx < ctx.columnRight - h) return "stray";
    // a one- or two-letter run up there is a logo ("ll"), not a column
    const compact = line.text.replace(/\s+/g, "");
    const rangeTail =
      /\d[-–‒]\s*$/.test(prev.text) && /^\d+[.,;]?$/.test(compact);
    if (compact.length < 4 && !rangeTail) return "stray";
    if (!ctx.isLast) return "accept";
    if (ctx.strayed && !rangeTail) return "stray";
    const w = ctx.firstWidth;
    if (!rangeTail && w > 0 && (line.width < 0.5 * w || line.width > 1.3 * w)) {
      return "stray";
    }
    return "accept";
  }
  return "stray";
}

/** Look ahead only to disambiguate title words that resemble tail headings. */
const TAIL_HEADING_LOOKAHEAD = 32;
/** Existing bounded evidence probe for an out-of-sequence numbered start. */
const CITATION_EVIDENCE_LOOKAHEAD = 12;
/** Emergency text budget, independent of narrow columns or wrapped author lists.
 * Geometry, completion evidence and tail headings remain the normal boundaries. */
const MAX_TAIL_CHARACTERS = 32_768;

function labelStyle(text: string) {
  return compactLeadingDigits(text.trim())
    .match(REFERENCE_NUMBER_PREFIX)?.[0]
    .replace(/[\d\s]/g, "");
}

/** Only resolve a local two-entry interval with both neighbours intact.
 * Keep original coordinates; a shared line with a link is indivisible
 * because its annotation cannot safely be assigned to either citation. */
function repairNumberedPairs(lines: TextRow[], nums: number[]) {
  const counts = new Uint32Array(1000);
  for (const n of nums) counts[n]++;
  const result: TextRow[] = [];
  let from = 0;
  for (let i = 1; i + 1 < lines.length; i++) {
    const prev = nums[i - 1];
    if (prev < 3 || counts[prev] !== 1 || counts[prev + 3] !== 1) continue;
    const inline = nums[i] === prev + 1 && nums[i + 1] === prev + 3;
    const reversed =
      nums[i] === prev + 2 &&
      nums[i + 1] === prev + 1 &&
      nums[i + 2] === prev + 3;
    if (
      (!inline && !reversed) ||
      counts[prev + 1] !== 1 ||
      counts[prev + 2] !== (inline ? 0 : 1)
    )
      continue;

    const before = lines[i - 1];
    const style = labelStyle(before.text);
    const group = lines.slice(i - 1, i + (inline ? 2 : 3));
    if (
      !style ||
      group.some(
        (line, k) =>
          line.pageNum !== before.pageNum ||
          line.column !== before.column ||
          Math.abs(pageLeft(line) - pageLeft(before)) > before.height ||
          labelStyle(line.text) !== style ||
          (k > 0 &&
            !(
              group[k - 1].y > line.y &&
              group[k - 1].y - line.y < 4.5 * before.height
            )),
      )
    )
      continue;

    let first = lines[i + 1];
    let second = lines[i];
    if (inline) {
      if (second.url) continue;
      const end = second.text.match(/\b10\.\d{4,9}\/\S+\s+/);
      if (!end) continue;
      const at = end.index! + end[0].length;
      first = { ...second, text: second.text.slice(0, at).trimEnd() };
      second = { ...second, text: second.text.slice(at) };
      if (
        numAtStart(second.text) !== prev + 2 ||
        labelStyle(second.text) !== style
      )
        continue;
    }
    // Require one distinct DOI and independent publication evidence on
    // each side. A citation followed by a numbered note is not a pair.
    const ids = [first, second].map(({ text }) => {
      const tokens = text.match(/\b10\.\d{4,9}\/\S+/g);
      if (
        tokens?.length !== 1 ||
        !continuationEvidence(text.replace(tokens[0], ""))
      )
        return;
      return extractIdentifiers(text).DOI?.toLowerCase();
    });
    if (!ids[0] || !ids[1] || ids[0] === ids[1]) continue;
    while (from < i) result.push(lines[from++]);
    result.push(first, second);
    if (reversed) i++;
    from = i + 1;
  }
  if (!from) return lines;
  while (from < lines.length) result.push(lines[from++]);
  return result;
}

// Missing text runs sometimes leave their original space on the page.
// Only project a short blank interval when complete, single-line citations
// on both sides independently imply the same distance per printed number.
function consistentBlankGap(
  lines: TextRow[],
  nums: number[],
  i: number,
  height: number,
) {
  const before = lines[i - 2],
    left = lines[i - 1],
    right = lines[i],
    after = lines[i + 1];
  const drop = left.y - right.y;
  const steps = nums[i] - nums[i - 1];
  if (
    !before ||
    !after ||
    steps < 2 ||
    drop > CITATION_EVIDENCE_LOOKAHEAD * height ||
    !nums[i - 1] ||
    nums[i - 2] !== nums[i - 1] - 1 ||
    nums[i + 1] !== nums[i] + 1 ||
    before.pageNum !== left.pageNum ||
    before.column !== left.column ||
    !continuationEvidence(before.text) ||
    !continuationEvidence(left.text)
  )
    return false;
  return [before.y - left.y, right.y - after.y].every(
    (stride) =>
      stride >= height &&
      stride <= 3.5 * height &&
      Math.abs(drop - stride * steps) <= height * 0.5,
  );
}

/** A gap is a boundary only when the next three starts share the established
 * margin, label style and reading order. Probe the entries separately so a DOI
 * on one line cannot vouch for unrelated numbered prose on another. */
function inspectNumberedRun(
  lines: TextRow[],
  nums: number[],
  start: number,
  previous: TextRow,
  limit: number,
) {
  const prefix = labelStyle(previous.text);
  const height = previous.height;
  let supported = 0;
  let i = start;
  for (let step = 0; step < 3; step++) {
    if (
      i >= limit ||
      nums[i] !== nums[start] + step ||
      labelStyle(lines[i].text) !== prefix
    )
      return null;
    const first = i;
    let text = "";
    do {
      if (
        step === 2 &&
        i > first &&
        STANDALONE_TAIL_HEADING.test(lines[i].text.trim())
      )
        break;
      if (i >= limit) return null;
      const line = lines[i];
      const drop = lines[i - 1].y - line.y;
      if (
        line.pageNum !== previous.pageNum ||
        line.column !== previous.column ||
        !(line.height >= height * 0.75 && line.height <= height * 1.25) ||
        !(
          drop > 0 &&
          (drop <= 3.5 * height ||
            (i === start && consistentBlankGap(lines, nums, i, height)))
        ) ||
        !(
          Math.abs(pageLeft(line) - pageLeft(previous)) <=
          (first === i ? 1 : 3) * height
        ) ||
        tailNoiseKind(line.text)
      )
        return null;
      text += " " + line.text;
      i++;
    } while (i < lines.length && !nums[i]);
    if (continuationEvidence(text)) supported++;
  }
  return { supported, end: i };
}

/**
 * Numbered bibliographies (the vast majority of biomedical journals): a
 * line normally starts a new entry at the NEXT number in sequence.
 * Monotonic numbering is far more robust than the indent geometry below,
 * which breaks across columns / pages / justified layouts.
 * Returns null when the input is not a numbered list starting at 1.
 */
function mergeNumberedRefs(
  input: TextRow[],
  diagnostics?: PDFParseDiagnostics,
  phase: "probe" | "final" = "final",
): TextRow[] | null {
  if (!input.length) return null;
  const startIdx = findNumberedStart(input);
  if (startIdx < 0) return null;
  input = input.slice(startIdx);
  let nums = input.map((l) => numAtStart(l.text));
  if (phase === "final") {
    const repaired = repairNumberedPairs(input, nums);
    if (repaired !== input) {
      input = repaired;
      nums = input.map((l) => numAtStart(l.text));
      if (diagnostics) {
        if (diagnostics.status === "not-found") diagnostics.status = "partial";
        diagnostics.warnings.push("recovered-numbered-pair");
      }
    }
  }
  // last index at which each number starts a line — tells whether more
  // entries can still follow the current one
  const lastIdx = new Map<number, number>();
  nums.forEach((n, i) => {
    if (n > 0) lastIdx.set(n, i);
  });
  const moreToCome = (i: number, expected: number) =>
    (lastIdx.get(expected) ?? -1) > i || (lastIdx.get(expected + 1) ?? -1) > i;
  // Build this only for a plausible gap. A lower number still to come can
  // mean displaced text or a restarted list, regardless of the gap's size.
  let suffixMin: Uint16Array | undefined;
  const lowestRemaining = (i: number) => {
    if (!suffixMin) {
      suffixMin = new Uint16Array(nums.length);
      let lowest = 1000; // numAtStart accepts at most three digits
      for (let j = nums.length - 1; j >= 0; j--) {
        if (nums[j]) lowest = Math.min(lowest, nums[j]);
        suffixMin[j] = lowest;
      }
    }
    return suffixMin[i] ?? Infinity;
  };

  const out: TextRow[] = [];
  let cur: TextRow | undefined;
  // the lines accepted into `cur`, in order; its text is rebuilt from them
  // when the entry closes, so a line can still be retracted
  let entryLines: TextRow[] = [];
  // the line most recently merged into `cur` (geometry of the entry's tail)
  let last: TextRow | undefined;
  // Composite row geometry advances its right edge without moving the
  // left-hand anchor needed by the next wrapped line. Raw lines stay intact.
  let row: { line: TextRow; columnRight?: number } | undefined;
  // The last line known to sit in the entry's own column flow (the entry
  // start, or a line found directly below one). Lines accepted through the
  // page-change / column-jump rules are only PROVISIONAL: the first line
  // of a new page is as likely a running head or footer as the entry's
  // continuation. When a later line does not follow the provisional run
  // but does follow the anchor (same rules, and it is a real column line),
  // the run was the running head — retract it and take that line instead.
  let anchor: TextRow | undefined;
  let provisional: TextRow[] = [];
  let expected = 1;
  let recovered = false;
  let numberedLines = 0;
  // after trailing matter (licence text, "Publisher's note"…) lines are
  // dropped until the numbering resumes — Nature-family papers number
  // their Methods references (69–83) after a block of front matter
  let skipping = false;
  let strayed = false;
  let entryCharacters = 0;
  const truncations: NonNullable<PDFParseDiagnostics["truncations"]> = [];
  let strayCount = 0;
  let endedAt = "";
  const joinLines = (lines: TextRow[]) =>
    lines.reduce(
      (acc, l, i) => joinReferenceText(acc, l.text, lines[i - 1]?.url, l.url),
      "",
    );
  const closeEntry = () => {
    if (!cur) return;
    cur.text = joinLines(entryLines);
    for (const l of entryLines) if (l.url) cur.url = l.url;
  };
  const accept = (line: TextRow, solid: boolean) => {
    entryLines.push(line);
    if (solid) {
      anchor = line;
      provisional = [];
    } else {
      provisional.push(line);
    }
    last = line;
    row = { line };
    entryCharacters += line.text.length + 1;
  };
  for (let i = 0; i < input.length; i++) {
    if (
      phase === "final" &&
      nums[i] > expected + 1 &&
      cur &&
      last &&
      out.length >= 3 &&
      !skipping &&
      !strayed &&
      input[i - 1] === last &&
      entryLines.length <= CITATION_EVIDENCE_LOOKAHEAD &&
      !entryLines.slice(1).some((l) => numAtStart(l.text)) &&
      lowestRemaining(i) > expected + 1 &&
      continuationEvidence(joinLines(entryLines))
    ) {
      const limit = Math.min(input.length, i + CITATION_EVIDENCE_LOOKAHEAD);
      let run = inspectNumberedRun(input, nums, i, cur, limit);
      // A numbered table must not be appended to a finished citation. Only
      // cross it for a closer, independently verified run in the same budget.
      if (run?.supported === 0 && ENTRY_END.test(last.text)) {
        if (nums[run.end] !== lowestRemaining(i) || nums[run.end] >= nums[i])
          break;
        i = run.end;
        run = inspectNumberedRun(input, nums, i, cur, limit);
        if (run?.supported !== 3) break;
      }
      if (run?.supported === 3 && lowestRemaining(run.end) > nums[i] + 2) {
        recovered = true;
        expected = nums[i];
      }
    }
    const line = input[i];
    let n = nums[i];
    const text = line.text;
    // A wrapped quantity ("phase" / "3 trial") can impersonate the next
    // label. Prefer its nearby punctuated twin at the established margin.
    if (
      n === expected &&
      cur &&
      labelStyle(text) === "" &&
      pageLeft(line) > pageLeft(cur) + 0.5 * line.height
    ) {
      const j = lastIdx.get(n)!;
      const twin = input[j];
      if (
        j > i &&
        j - i <= CITATION_EVIDENCE_LOOKAHEAD &&
        line.pageNum === cur.pageNum &&
        twin.pageNum === line.pageNum &&
        twin.column === line.column &&
        line.column === cur.column &&
        Math.abs(pageLeft(twin) - pageLeft(cur)) <= 0.4 * line.height &&
        labelStyle(twin.text) &&
        labelStyle(twin.text) === labelStyle(cur.text)
      )
        n = 0;
    }
    if (n) numberedLines++;
    if (
      n === expected ||
      // one entry lost to OCR/layout: accept a single skip once the
      // current entry already has real content
      (n === expected + 1 &&
        cur &&
        joinLines(entryLines).length >= 40 &&
        (lastIdx.get(expected) ?? -1) < i)
    ) {
      closeEntry();
      cur = { ...line, text: text.trim() };
      entryLines = [line];
      last = line;
      row = { line };
      anchor = line;
      provisional = [];
      out.push(cur);
      expected = n + 1;
      skipping = false;
      strayed = false;
      entryCharacters = line.text.length;
      continue;
    }
    if (!cur || !last || !anchor) continue; // leading noise before entry 1
    if (skipping) continue;
    const isLast = !moreToCome(i, expected);
    const bandWidth = 5 * Math.max(last.height, 6);
    let columnRight = pageLeft(last) + last.width;
    for (const candidate of entryLines) {
      if (
        candidate.pageNum === last.pageNum &&
        Math.abs(pageLeft(candidate) - pageLeft(last)) < bandWidth
      ) {
        columnRight = Math.max(
          columnRight,
          pageLeft(candidate) + candidate.width,
        );
      }
    }
    const currentRow = row?.line ?? last;
    columnRight = row?.columnRight ?? columnRight;
    const ctx = {
      isLast,
      strayed,
      firstWidth: cur.width,
      columnRight,
      row: currentRow === last ? undefined : currentRow,
    };
    let verdict: Verdict = continuationVerdict(currentRow, line, ctx);
    if (verdict === "stray") {
      // does it follow the anchor instead, as a real column line?
      if (
        !isLast &&
        provisional.length &&
        line.width >= 0.5 * cur.width &&
        continuationVerdict(anchor, line, ctx) === "accept"
      ) {
        strayCount += provisional.length;
        const drop = new Set(provisional);
        entryLines = entryLines.filter((l) => !drop.has(l));
        provisional = [];
        accept(line, false);
        continue;
      }
      strayed = true;
      strayCount++;
      continue;
    }
    // Trailing matter is only trailing when it sits where the list would
    // continue (geometry above). A block heading ("Acknowledgments",
    // "Figure legends", "Supplementary Table 1") ends the list wherever it
    // is. Boilerplate ("Open Access This article is licensed…", "© 2024…",
    // "Accepted Article") ends it when it opens a block directly below the
    // entry on the same page (the licence paragraph), or below the LAST
    // entry, or on a later page once the entry reads as complete; a lone
    // boilerplate line — a footer or watermark the stream placed between
    // the two halves of an entry — is only dropped.
    // A page number and divider can precede the copyright mark. Keep
    // copyright text in titles and in-line citations intact.
    if (
      !line.url &&
      line.y < 65 &&
      line.pageNum === last.pageNum &&
      last.y - line.y > 2 * line.height &&
      input[i + 1]?.pageNum !== line.pageNum &&
      /^\d{1,5}\s*\|\s*©\s*(?:19|20)\d{2}\b/.test(text.trim())
    ) {
      strayCount++;
      continue;
    }
    let noise = out.length > 1 ? tailNoiseKind(text) : null;
    // Heading words also open real titles ("Supplementary oxygen…",
    // "Funding mechanisms…"). Preserve a wrapped title while its citation
    // is incomplete and the line remains in the same typographic flow.
    if (
      noise === "heading" &&
      !STANDALONE_TAIL_HEADING.test(text.trim()) &&
      !ENTRY_END.test(joinLines(entryLines)) &&
      line.pageNum === last.pageNum &&
      line.y < last.y &&
      last.y - line.y <= 3 * Math.max(last.height, line.height, 6) &&
      Math.abs(pageLeft(line) - pageLeft(last)) <
        5 * Math.max(last.height, 6) &&
      line.height <= 1.25 * Math.max(last.height, 6)
    ) {
      const continuation: TextRow[] = [];
      for (
        let j = i;
        j < input.length && continuation.length <= TAIL_HEADING_LOOKAHEAD;
        j++
      ) {
        if (j > i && nums[j] > 0) break;
        if (
          j > i &&
          continuationVerdict(input[j - 1], input[j], ctx) !== "accept"
        )
          break;
        continuation.push(input[j]);
      }
      if (
        hasCitationEvidence(joinLines(continuation)) ||
        hasBookPublicationEvidence(joinLines(continuation))
      )
        noise = null;
    }
    if (noise) {
      const lp = line.pageNum ?? 0;
      const pp = last.pageNum ?? 0;
      const below = lp === pp && line.y < last.y;
      const next = input[i + 1];
      const blockFollows =
        !!next &&
        nums[i + 1] === 0 &&
        next.pageNum === line.pageNum &&
        next.y < line.y;
      if (
        noise === "heading" ||
        (below && (isLast || blockFollows)) ||
        (lp > pp && ENTRY_END.test(currentRow.text))
      ) {
        skipping = true;
        endedAt ||= `tail noise "${text.trim().slice(0, 40)}"`;
      } else {
        strayCount++;
      }
      continue;
    }
    if (
      verdict === "accept" &&
      isLast &&
      entryCharacters + line.text.length + 1 > MAX_TAIL_CHARACTERS
    ) {
      truncations.push({
        reason: "tail-character-budget",
        entryOrdinal: out.length,
        printedNumber: numAtStart(cur.text) || null,
        limit: MAX_TAIL_CHARACTERS,
        retainedText: joinLines(entryLines),
        firstOmittedLine: {
          text: line.text,
          page: line.pageNum ?? null,
          x: pageLeft(line),
          y: line.y,
        },
      });
      verdict = "end";
    }
    if (verdict === "end") {
      skipping = true;
      endedAt ||= `#${out.length} closed before "${text.trim().slice(0, 40)}"`;
      continue;
    }
    if (sameBaselineTail(currentRow, line, columnRight)) {
      // Advance only the accepted row edge/text, with its original column
      // bound fixed; keep last/anchor at the row's left for wrapped lines.
      row = {
        columnRight,
        line: {
          ...currentRow,
          text: joinReferenceText(
            currentRow.text,
            line.text,
            currentRow.url,
            line.url,
          ),
          width: pageLeft(line) + line.width - pageLeft(currentRow),
          url: line.url ?? currentRow.url,
        },
      };
      entryLines.push(line);
      if (provisional.length) provisional.push(line);
      entryCharacters += line.text.length + 1;
      continue;
    }
    // solid = directly below a line of the entry's own flow
    const solid =
      provisional.length === 0 &&
      line.pageNum === last.pageNum &&
      line.y < last.y;
    accept(line, solid);
  }
  closeEntry();
  if (strayCount || endedAt) {
    ztoolkit.log(
      `[pdfparser] numbered merge: ${strayCount} stray line(s) dropped${endedAt ? "; " + endedAt : ""}`,
    );
  }
  // A scrambled text stream (OCR'd scans) carries its numbered starts out
  // of order; the walk above then stalls after a couple of entries and
  // appends the whole rest of the block to them. Detect that stall — a
  // handful of entries against many numbered starts — and hand the block
  // back to the indent-based merge, which does not need the numbers to be
  // in sequence. Deliberately tight: a healthy bibliography whose block
  // also carries numeric noise (tables, page fragments) must not qualify.
  if (out.length <= 5 && numberedLines >= out.length * 4) {
    ztoolkit.log(
      `[pdfparser] numbering out of sequence (${out.length} of ${numberedLines}) — indent merge`,
    );
    return null;
  }
  if (recovered && diagnostics) {
    if (diagnostics.status === "not-found") diagnostics.status = "partial";
    diagnostics.warnings.push("recovered-numbered-run");
  }
  if (out.length >= 3 && diagnostics && truncations.length) {
    diagnostics.status = "limited";
    diagnostics.truncations = truncations;
    diagnostics.warnings.push("tail-character-budget", "reference-truncated");
  }
  return out.length >= 3 ? out : null;
}

/** Splits bibliography rows into entries, by number where there are numbers. */
function splitEntries(
  input: TextRow[],
  diagnostics?: PDFParseDiagnostics,
  phase: "probe" | "final" = "probe",
  span?: LayoutSpan,
): TextRow[] {
  return (
    mergeNumberedRefs(input, diagnostics, phase) ??
    mergeFlatAuthorYearReferences(input, joinReferenceText) ??
    splitByLayout(input, span)
  );
}

/* ------------------------------------------------------------------ */
/* page reading                                                        */
/* ------------------------------------------------------------------ */

/**
 * Drop the line numbers of a manuscript page (submitted / accepted
 * manuscripts, pre-proofs, bioRxiv: "427 428 429…" down the left or right
 * margin). They are bare-integer text runs that share a column in the
 * margin, run consecutively down the page and sit beside (almost) every
 * text line; merged into the lines they corrupt both the entry numbers
 * ("456 1 0 . Hosny A") and the text ("…RGPM, 454 Granton P"). Entry
 * numbers set as their own run (BMJ, JAMA) also live in the margin and
 * also count up — but beside one line in three or four, not beside every
 * line, which is what the coverage test separates.
 */
function findLineNumbers(items: TextRun[]): Set<TextRun> {
  const drop = new Set<TextRun>();
  const ints: TextRun[] = [];
  const texts: TextRun[] = [];
  for (const it of items) {
    const t = it.str.trim();
    if (/^\d{1,4}$/.test(t)) ints.push(it);
    else if (/\p{L}/u.test(t)) texts.push(it);
  }
  if (ints.length < 8 || texts.length < 8) return drop;
  const pct = (arr: number[], q: number) => {
    const a = [...arr].sort((x, y) => x - y);
    return a[Math.min(a.length - 1, Math.floor(q * a.length))];
  };
  const x = (it: TextRun) => it.transform[4];
  const y = (it: TextRun) => it.transform[5];
  const wide = texts.filter((t) => t.width >= 30);
  if (wide.length < 4) return drop;
  const bodyLeft = pct(wide.map(x), 0.1);
  const bodyRight = pct(
    wide.map((t) => x(t) + t.width),
    0.9,
  );
  const bands = [...new Set(texts.map((t) => Math.round(y(t))))];
  // cluster the margin integers by x — the line-number column is the big one
  const margin = ints.filter(
    (it) => x(it) + it.width <= bodyLeft + 1.5 || x(it) >= bodyRight - 1.5,
  );
  // (left-aligned columns share x, right-aligned ones — "9" under "10" —
  // share the right edge)
  const clusters: TextRun[][] = [];
  for (const it of margin) {
    const c = clusters.find(
      (k) =>
        Math.abs(x(it) - x(k[0])) <= 3 ||
        Math.abs(x(it) + it.width - (x(k[0]) + k[0].width)) <= 3,
    );
    if (c) c.push(it);
    else clusters.push([it]);
  }
  for (const c of clusters) {
    if (c.length < 8) continue;
    c.sort((a, b) => y(b) - y(a));
    const v = c.map((it) => Number(it.str.trim()));
    let consecutive = 0;
    for (let i = 1; i < v.length; i++) if (v[i] - v[i - 1] === 1) consecutive++;
    if (consecutive < 0.8 * (v.length - 1)) continue;
    const covered = bands.filter((b) =>
      c.some((it) => Math.abs(y(it) - b) <= Math.max(2, 0.5 * it.height)),
    ).length;
    if (covered < 0.6 * bands.length) continue;
    for (const it of c) drop.add(it);
  }
  return drop;
}

/**
 * Does this document carry manuscript line numbers? Decided on BODY pages
 * (the second page and the middle one), never on the bibliography itself:
 * a published review whose 189 one-line references carry bare numbers in
 * the margin looks exactly like a line-numbered page, but its body pages
 * do not. Manuscripts number every page.
 */
async function hasLineNumbers(
  pages: any[],
  reads: PageReads,
): Promise<boolean> {
  // a handful of body pages from the first third of the document: the
  // title page has none, a pre-proof cover sheet has no text, and pages
  // further in may already be the bibliography (a review's one-line
  // references with bare numbers in the margin would pass for line numbers)
  const n = pages.length;
  const probes = new Set<number>(
    [1, 2, 3, Math.floor(n / 4), Math.floor(n / 3)].filter(
      (i) => i > 0 && i < n,
    ),
  );
  for (const i of probes) {
    try {
      const { items } = await reads.probe(pages[i].pdfPage);
      if (findLineNumbers(items).size > 0) return true;
    } catch (error) {
      if (error instanceof PDFReadInterrupted) throw error;
      // unreadable page — no evidence
    }
  }
  return false;
}

/**
 * Some publishers draw each bare label after its entire citation. A label
 * on the last entry can merge into a neighbouring column if we wait until
 * after line formation. Match both margins, including a change of digits.
 */
function restoreBareGutter(items: TextRun[]): TextRun[] {
  type Pair = { n: number; label: number; head: number };
  const columns = new Map<number, Pair[]>();
  for (const [label, mark] of items.entries()) {
    if (!/^[1-9]\d{0,2}$/.test(mark.str.trim())) continue;
    const h = mark.height,
      right = mark.transform[4] + mark.width;
    if (!(h > 0 && mark.width > 0 && mark.width <= 3 * h)) continue;
    // Restrict the search to the preceding entry, even on dense tables.
    let head = -1;
    for (let j = label - 1; j >= Math.max(0, label - 64); j--) {
      const run = items[j],
        gap = run.transform[4] - right;
      if (
        gap < 0.3 * h ||
        gap > 2 * h ||
        Math.abs(run.transform[5] - mark.transform[5]) > 0.25 * h ||
        !/^\p{L}/u.test(run.str.trim())
      )
        continue;
      if (head < 0 || run.transform[4] < items[head].transform[4]) head = j;
    }
    if (head >= 0) {
      const key = Math.round(right);
      const column = columns.get(key) ?? [];
      column.push({ n: Number(mark.str), label, head });
      columns.set(key, column);
    }
  }

  const pairs: Pair[] = [];
  // A list can begin at the foot of a page. Two labels are enough there when
  // they are 1 and 2 and the heading of the list stands before them.
  const begins = (column: Pair[]) =>
    column.length === 2 &&
    column[0].n === 1 &&
    column[1].n === 2 &&
    items
      .slice(Math.max(0, column[0].head - 4), column[0].head)
      .some(({ str }) => /^(?:references|参考文献)$/i.test(str.trim()));
  let begun = false;
  for (const column of columns.values()) {
    const first = begins(column);
    if (column.length < 3 && !first) continue;
    begun ||= first;
    const x = items[column[0].head].transform[4];
    let publications = 0;
    for (const [i, { head, label }] of column.entries()) {
      const mark = items[label];
      if (
        Math.abs(items[head].transform[4] - x) > 1 ||
        (i &&
          items[column[i - 1].label].transform[5] - mark.transform[5] <
            2 * mark.height)
      )
        return items;
      if (
        hasCitationEvidence(
          items
            .slice(head, label)
            .map((l) => l.str)
            .join(" "),
        )
      )
        publications++;
    }
    // The second of two entries may end on the next page.
    if (publications * 3 < (first ? 1 : 2) * column.length) return items;
    pairs.push(...column);
  }
  if (pairs.length < 6 && !begun) return items;
  pairs.sort((a, b) => a.head - b.head);
  if (
    pairs.some(
      ({ head, n }, i) =>
        i && (n !== pairs[i - 1].n + 1 || head <= pairs[i - 1].label),
    )
  )
    return items;
  const labels = new Set(pairs.map((p) => p.label));
  const heads = new Map(pairs.map((p) => [p.head, p.n]));
  return items.flatMap((item, i) => {
    if (labels.has(i)) return [];
    const n = heads.get(i);
    return n ? [{ ...item, str: n + " " + item.str }] : [item];
  });
}

/** Restore only a proven numbered margin drawn after its citation text. */
function restoreGutterNumberItems(items: TextRun[]): TextRun[] {
  const restored = restoreBareGutter(items);
  if (restored !== items) return restored;
  const number = (item: TextRun) => {
    const m = compactLeadingDigits(item.str.trim()).match(
      /^(?:\[(\d{1,3})\]|(\d{1,3})[.)])$/,
    );
    return m ? Number(m[1] || m[2]) : 0;
  };
  const numbered = items
    .map((item, index) => ({ item, index, n: number(item) }))
    .filter(
      ({ item, n }) => n > 0 && item.width <= 4 * Math.max(item.height, 6),
    );
  if (numbered.length < 2) return items;
  const body = items
    .map((item, index) => ({ item, index }))
    .filter(
      ({ item }) =>
        /^[\p{L}“"']/u.test(item.str.trim()) &&
        item.width >= 3 * Math.max(item.height, 6),
    );
  const groups: (typeof numbered)[] = [];
  for (const entry of numbered) {
    const group = groups.find(
      (g) => Math.abs(g[0].item.transform[4] - entry.item.transform[4]) < 2,
    );
    if (group) group.push(entry);
    else groups.push([entry]);
  }
  const before = new Map<number, TextRun>();
  const moved = new Set<TextRun>();
  for (const group of groups) {
    const bracketedPair =
      group.length === 2 &&
      group.every((entry) =>
        /^\[\d{1,3}\]$/.test(compactLeadingDigits(entry.item.str.trim())),
      );
    const minimum = bracketedPair ? 2 : 3;
    if (group.length < minimum) continue;
    group.sort((a, b) => b.item.transform[5] - a.item.transform[5]);
    if (
      group.filter((entry, i) => i > 0 && entry.n === group[i - 1].n + 1)
        .length < (bracketedPair ? 1 : Math.max(2, group.length - 2))
    )
      continue;
    const targets = group.map((entry) => {
      const n = entry.item,
        h = Math.max(n.height, 6);
      const target = body
        .filter(
          ({ item }) =>
            Math.abs(item.transform[5] - n.transform[5]) <
              0.35 * Math.max(item.height, h) &&
            item.transform[4] >= n.transform[4] + n.width - 1 &&
            item.transform[4] - (n.transform[4] + n.width) < 5 * h,
        )
        .sort((a, b) => a.item.transform[4] - b.item.transform[4])[0];
      return { entry, target };
    });
    if (
      targets.filter((x) => x.target).length <
      Math.max(minimum, 0.8 * group.length)
    )
      continue;
    const min = Math.min(
      ...targets.flatMap((x) =>
        x.target ? [x.target.index, x.entry.index] : [],
      ),
    );
    const max = Math.max(
      ...targets.flatMap((x) =>
        x.target ? [x.target.index, x.entry.index] : [],
      ),
    );
    if (
      items.slice(min, max + 1).filter((item) => hasCitationEvidence(item.str))
        .length < (bracketedPair ? 1 : 2)
    )
      continue;
    for (const { entry, target } of targets)
      if (target && entry.index > target.index && !before.has(target.index)) {
        before.set(target.index, entry.item);
        moved.add(entry.item);
      }
  }
  if (!moved.size) return items;
  return items.flatMap((item, index) =>
    moved.has(item)
      ? []
      : before.has(index)
        ? [before.get(index)!, item]
        : [item],
  );
}

/** read one pdf.js page into merged TextRow objects */
async function readPage(
  pdfPage: any,
  reads: PageReads,
  session: PDFReadSession,
  lineNumbered: () => Promise<boolean>,
): Promise<TextRow[]> {
  const textContent = await reads.text(pdfPage);
  // Annotation enrichment belongs to this parse, never mutate pdf.js caches.
  let items: TextRun[] = textContent.items
    .filter((item: TextRun) => item.str.trim().length)
    .map((item: TextRun) => ({ ...item, transform: [...item.transform] }));
  // Some tagged PDFs expose only a running footer and a vertical stamp
  // through getTextContent. Never overlay alternate text on readable rows.
  const view = pdfPage._pageInfo?.view;
  let tagged = false;
  if (
    view?.length === 4 &&
    items.length <= 64 &&
    items.every((item) => {
      const [, , , , x, y] = item.transform;
      const edge = (view[3] - view[1]) * 0.08;
      return (
        item.str.trim().length === 1 ||
        y < view[1] + edge ||
        y > view[3] - edge ||
        x < view[0] + 24 ||
        x > view[2] - 24
      );
    })
  ) {
    const rows = await taggedReferenceRows(pdfPage, session, items);
    if (rows?.length) {
      items = rows;
      tagged = true;
    }
  }
  if (!items.length) return [];
  // Very large diagonal watermarks are a different typographic layer.
  // Establish normal horizontal body type before excluding such a layer;
  // a rotated or vertical document must retain its actual text.
  const angleOf = (item: TextRun) => {
    const degrees = Math.abs(
      (Math.atan2(item.transform[1], item.transform[0]) * 180) / Math.PI,
    );
    return Math.min(degrees, 180 - degrees);
  };
  const horizontalItems = items.filter(
    (item) => angleOf(item) < 5 && /\p{L}/u.test(item.str),
  );
  const horizontalHeights = horizontalItems
    .map((item) => item.height)
    .sort((a, b) => a - b);
  const bodyHeight =
    horizontalHeights[Math.floor(horizontalHeights.length / 2)];
  if (
    bodyHeight > 0 &&
    horizontalHeights.length >= 8 &&
    items.some((item) => {
      if (item.height <= 2.5 * bodyHeight) return false;
      const angle = angleOf(item);
      return angle > 15 && angle < 75;
    })
  ) {
    const horizontalBands = new Map<number, TextRun[]>();
    for (const item of horizontalItems) {
      const y = Math.round(item.transform[5]);
      if (!horizontalBands.has(y)) horizontalBands.set(y, []);
      horizontalBands.get(y)!.push(item);
    }
    const pageView = pdfPage._pageInfo?.view;
    const pageWidth =
      pageView?.length >= 4 ? pageView[2] - pageView[0] : Infinity;
    const pageHeight =
      pageView?.length >= 4 ? pageView[3] - pageView[1] : Infinity;
    // PDF text runs may be individual words. Measure connected horizontal
    // rows, and require long rows inside the body rather than a few header
    // fragments above genuinely slanted main text. This also admits a short
    // final bibliography whose entire height is below 15% of the page.
    let wideBodyRows = 0;
    for (const [y, band] of horizontalBands) {
      const height = Math.max(...band.map((item) => item.height));
      if (
        !pageView ||
        y <= pageView[1] + 0.1 * pageHeight ||
        y + height >= pageView[3] - 0.1 * pageHeight
      )
        continue;
      const ordered = band
        .slice()
        .sort((a, b) => a.transform[4] - b.transform[4]);
      let left = Infinity,
        right = -Infinity,
        width = 0;
      for (const item of ordered) {
        const x = item.transform[4];
        if (x - right > 2 * height) left = x;
        right = Math.max(right, x + item.width);
        width = Math.max(width, right - left);
      }
      if (width >= 0.2 * pageWidth) wideBodyRows++;
    }
    if (
      horizontalHeights.length >= 8 &&
      horizontalBands.size >= 4 &&
      wideBodyRows >= 2
    ) {
      items = items.filter((item) => {
        const angle = angleOf(item);
        return !(
          bodyHeight > 0 &&
          angle > 15 &&
          angle < 75 &&
          item.height > 2.5 * bodyHeight
        );
      });
    }
  }
  const drop = findLineNumbers(items);
  if (drop.size && (await lineNumbered())) {
    ztoolkit.log(`[pdfparser] page: ${drop.size} margin line numbers dropped`);
    items = items.filter((it) => !drop.has(it));
  }
  const lines = restoreNumberedColumnOrder(
    restoreSwappedColumns(buildRows(restoreGutterNumberItems(items))),
  );
  if (tagged) for (const line of lines) line.tagged = true;
  if (view?.length >= 4) {
    const pageHeight = view[3] - view[1];
    for (const line of lines) {
      if (
        !/^\d{1,5}$/.test(line.text.replace(/\s+/g, "")) ||
        (line.y > view[1] + pageHeight * 0.12 &&
          line.y < view[3] - pageHeight * 0.12)
      )
        continue;
      // Some journals draw right-aligned page digits in reverse stream
      // order. Only the margin folio uses geometric order; reference text
      // and the general line-merging rules remain untouched.
      const digits = items
        .filter(
          (item) =>
            /^\d+$/.test(item.str.trim()) &&
            Math.abs(item.transform[5] - line.y) <=
              Math.max(1, line.height * 0.2) &&
            item.transform[4] >= line.x - 1 &&
            item.transform[4] + item.width <= line.x + line.width + 1,
        )
        .sort((a, b) => a.transform[4] - b.transform[4]);
      const value = digits.map((item) => item.str.trim()).join("");
      if (/^\d{1,5}$/.test(value)) line.folio = Number(value);
    }
  }
  return lines;
}

/**
 * Links are read last and only for the pages of the list. For pdf.js they are
 * a large part of the work on a page, and most pages looked at hold no entry.
 */
async function readLinks(
  rows: TextRow[],
  pages: any[],
  session: PDFReadSession,
) {
  const byPage = new Map<number, TextRow[]>();
  for (const row of rows) {
    if (row.pageNum === undefined) continue;
    const known = byPage.get(row.pageNum);
    if (known) known.push(row);
    else byPage.set(row.pageNum, [row]);
  }
  await Promise.all(
    [...byPage].map(async ([page, rowsOfPage]) => {
      try {
        const areas = await session.wait<LinkArea[]>(
          () => pages[page].pdfPage.getAnnotations(),
          "page-annotations",
        );
        attachLinks(rowsOfPage, areas);
      } catch (error) {
        if (error instanceof PDFReadInterrupted) throw error;
        // The list is there, only without the links of this page.
        ztoolkit.log(`[pdfparser] links of p${page} could not be read`, error);
      }
    }),
  );
}

/**
 * Get the pdf.js PDFViewerApplication from a Zotero 7 reader, polling for
 * up to ~5s while the internal view boots. Resolves null when unavailable.
 */
async function getViewerApp(
  reader: any,
  captureManualPage: boolean,
  session: PDFReadSession,
): Promise<{ app: any; manualPage?: unknown } | null> {
  for (let i = 0; i < 25; i++) {
    session.check("viewer");
    try {
      const internal = (reader as any)?._internalReader;
      const view =
        internal?._primaryView ?? internal?._lastView ?? internal?._views?.[0];
      const app = view?._iframeWindow?.PDFViewerApplication;
      if (app?.pdfLoadingTask && app?.pdfViewer) {
        session.bind(reader, view, app);
        if (!captureManualPage) return { app };
        try {
          return { app, manualPage: app.page };
        } catch {
          return { app, manualPage: undefined };
        }
      }
    } catch (error) {
      if (error instanceof PDFReadInterrupted) throw error;
      // reader still initializing
    }
    await session.wait(() => Zotero.Promise.delay(200), "viewer");
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* bibliography line extraction                                        */
/* ------------------------------------------------------------------ */

interface ContinuationMarker {
  direction: "forward" | "back";
  folio: number;
  line: TextRow;
}

function continuationMarkers(lines: TextRow[]): ContinuationMarker[] {
  return lines.flatMap((line) => {
    const match = line.text
      .normalize("NFKC")
      .replace(/\s+/g, "")
      .match(/^[([]?(下转|下接|上接)第?(\d{1,5})页[)\]]?[。.]?$/);
    if (!match) return [];
    return [
      {
        direction: match[1] === "上接" ? "back" : "forward",
        folio: Number(match[2]),
        line,
      },
    ];
  });
}

function pageFolios(lines: TextRow[]): number[] {
  return [
    ...new Set(lines.flatMap((line) => (line.folio ? [line.folio] : []))),
  ];
}

/** A standalone continuation notice must actually border numbered references. */
function bibliographyMarker(marker: ContinuationMarker, lines: TextRow[]) {
  const h = Math.max(6, marker.line.height);
  const nearby = lines.filter((line) =>
    marker.direction === "forward"
      ? line.y > marker.line.y && line.y - marker.line.y < 8 * h
      : line.y <= marker.line.y + h / 2 && marker.line.y - line.y < 8 * h,
  );
  const center = marker.line.x + marker.line.width / 2;
  return nearby.some(
    (start) =>
      numAtStart(compactLeadingDigits(start.text)) > 0 &&
      center >= start.x - h &&
      center <= start.x + Math.max(start.width, 4 * h) + h &&
      continuationEvidence(
        nearby
          .filter((line) => line.x >= start.x - h && line.x < start.x + 4 * h)
          .map((line) => line.text)
          .join(" "),
      ),
  );
}

/**
 * Crop an explicitly marked bibliography block before combining pages. The
 * marker bounds the vertical region; numbering proves physical column order.
 * A small top tolerance retains a wrapped tail on the first right-column line.
 */
function continuationSegment(
  lines: TextRow[],
  pageNum: number,
  top: TextRow,
  bottom: TextRow | null,
  first: number,
): TextRow[] | null {
  const h = Math.max(6, top.height);
  const band = lines.filter(
    (line) =>
      line !== top &&
      line !== bottom &&
      line.folio === undefined &&
      line.y <= top.y + h / 2 &&
      (!bottom || line.y > bottom.y + h / 2) &&
      !continuationMarkers([line]).length,
  );
  const starts = band.filter(
    (line) =>
      numAtStart(compactLeadingDigits(line.text)) === first &&
      top.y - line.y < 6 * h &&
      top.x + top.width / 2 >= line.x - h &&
      top.x + top.width / 2 <= line.x + Math.max(line.width, 4 * h) + h,
  );
  if (starts.length !== 1) return null;
  const left = starts[0].x;
  const relevant = band.filter((line) => line.x >= left - h);
  const numbered = relevant.filter(
    (line) => numAtStart(compactLeadingDigits(line.text)) > 0,
  );
  const columns: number[] = [];
  for (const line of [...numbered].sort((a, b) => a.x - b.x))
    if (!columns.some((x) => Math.abs(x - line.x) < 2 * h))
      columns.push(line.x);
  if (!columns.length || columns.length > 3) return null;
  const ordered = relevant
    .map((line) => ({
      ...line,
      text: compactLeadingDigits(line.text),
      pageX: line.x,
      pageNum,
      column: Math.max(0, columns.filter((x) => line.x >= x - h).length - 1),
    }))
    .sort((a, b) => a.column - b.column || b.y - a.y);
  const firstIndex = ordered.findIndex(
    (line) => numAtStart(compactLeadingDigits(line.text)) === first,
  );
  const selected = ordered.slice(firstIndex);
  const numbers = selected
    .map((line) => numAtStart(compactLeadingDigits(line.text)))
    .filter(Boolean);
  if (numbers.length < 2 || numbers.some((n, i) => n !== first + i))
    return null;
  return selected;
}

/**
 * Numbered journal continuations can share a page with another article.
 * null = no relevant marker (use normal parsing); [] = ambiguous marked
 * layout (do not silently pick the neighbouring article's bibliography).
 * Extra page reads are capped and reused through the existing page cache.
 */
async function markedContinuation(
  pages: any[],
  pageLines: Record<number, TextRow[]>,
  totalPageNum: number,
  readRows: (index: number) => Promise<TextRow[]>,
  preloadedEmptyPages: Set<number>,
  diagnostics: PDFParseDiagnostics | undefined,
  session: PDFReadSession,
): Promise<TextRow[] | null> {
  const relevantMarkers = () =>
    Object.entries(pageLines).flatMap(([page, lines]) =>
      continuationMarkers(lines)
        .filter((marker) => bibliographyMarker(marker, lines))
        .map((marker) => ({ ...marker, page: Number(page) })),
    );
  const initialMarkers = relevantMarkers();
  if (!initialMarkers.length) return null;
  // A later independent chapter keeps the ordinary backward-selection rules.
  // A heading above a back marker on the same page belongs to the mixed-page
  // case, so only strictly later pages can override the marked region.
  const latestMarkedPage = Math.max(
    ...initialMarkers.map((marker) => marker.page),
  );
  for (const [page, lines] of Object.entries(pageLines)) {
    if (Number(page) <= latestMarkedPage || Number(page) >= totalPageNum)
      continue;
    for (const heading of lines) {
      if (
        !/^(?:参考文献|references?|bibliography)$/i.test(
          heading.text.replace(/\s+/g, ""),
        )
      )
        continue;
      const segment = continuationSegment(
        lines,
        Number(page),
        heading,
        null,
        1,
      );
      if (!segment) continue;
      const merged = splitEntries(segment.map((line) => ({ ...line })));
      if (
        merged.length >= 3 &&
        merged.filter((line) => continuationEvidence(line.text)).length >=
          merged.length * 0.5
      )
        return null;
    }
  }
  let reads = 0;
  const failedPages = new Set<number>();
  const LIMIT = 64;
  const read = async (index: number) => {
    session.check("continuation-page");
    // Empty preload reads used to consume this lookup budget on reread.
    // Keep that search boundary while reusing their already-known empty lines.
    if (preloadedEmptyPages.has(index)) {
      if (reads >= LIMIT) return false;
      reads++;
      preloadedEmptyPages.delete(index);
      return true;
    }
    if (!(index in pageLines)) {
      if (reads >= LIMIT || failedPages.has(index)) return false;
      reads++;
      try {
        pageLines[index] = await readRows(index);
        session.check("continuation-page");
      } catch (error) {
        if (error instanceof PDFReadInterrupted) throw error;
        failedPages.add(index);
        ztoolkit.log(
          `[pdfparser] continuation lookup could not read p${index}`,
        );
        return false;
      }
    }
    return true;
  };
  // First locate the source within the already-authorized backward range.
  // A back marker alone never authorizes reading beyond a manual page limit.
  for (let i = totalPageNum - 1; i >= 0 && reads < LIMIT; i--) await read(i);
  const sources = relevantMarkers()
    .filter(
      (marker) => marker.direction === "forward" && marker.page < totalPageNum,
    )
    .flatMap((marker) => {
      const lines = pageLines[marker.page];
      const headings = lines.filter(
        (line) =>
          /^(?:参考文献|references?|bibliography)$/i.test(
            line.text.replace(/\s+/g, ""),
          ) && line.y > marker.line.y,
      );
      return headings.flatMap((heading) => {
        const segment = continuationSegment(
          lines,
          marker.page,
          heading,
          marker.line,
          1,
        );
        if (!segment) return [];
        const merged = splitEntries(segment.map((line) => ({ ...line })));
        if (
          merged.length < 3 ||
          merged.filter((line) => continuationEvidence(line.text)).length <
            merged.length * 0.5
        )
          return [];
        const folios = pageFolios(lines);
        return [{ marker, segment, folios }];
      });
    });
  if (sources.length !== 1) {
    if (diagnostics) {
      diagnostics.status = "ambiguous";
      diagnostics.warnings.push("continuation-source-ambiguous");
    }
    return [];
  }
  const source = sources[0];
  const partial = () => {
    if (diagnostics) {
      diagnostics.status = "partial";
      diagnostics.warnings.push("continuation-target-unverified");
    }
    return source.segment;
  };
  // No reliable source folio means we can keep its local bibliography,
  // but cannot prove that a continuation belongs to this article.
  if (source.folios.length !== 1) return partial();
  for (let i = totalPageNum; i < pages.length && reads < LIMIT; i++)
    await read(i);
  // Do not call a partially searched document unique when the lookup cap
  // prevented ruling out another page carrying the same printed folio.
  if (Object.keys(pageLines).length - preloadedEmptyPages.size < pages.length)
    return partial();
  // The back notice must point to a unique source page too (bound volumes
  // may reuse printed page numbers across several articles).
  if (
    Object.values(pageLines).filter((lines) =>
      lines.some((line) => line.folio === source.folios[0]),
    ).length !== 1
  )
    return partial();
  const targets = Object.entries(pageLines).filter(([, lines]) =>
    lines.some((line) => line.folio === source.marker.folio),
  );
  if (targets.length !== 1 || Number(targets[0][0]) <= source.marker.page)
    return partial();
  const [targetPage, targetLines] = targets[0];
  if (pageFolios(targetLines).length !== 1) return partial();
  const backs = continuationMarkers(targetLines).filter(
    (marker) =>
      marker.direction === "back" && marker.folio === source.folios[0],
  );
  if (backs.length !== 1) return partial();
  // More continuation notices in the target region are not an unambiguous
  // two-part bibliography; leave that unresolved rather than follow cycles.
  if (
    continuationMarkers(targetLines).some(
      (marker) =>
        marker !== backs[0] &&
        marker.line !== backs[0].line &&
        marker.line.y < backs[0].line.y,
    )
  )
    return partial();
  const next =
    Math.max(...source.segment.map((line) => numAtStart(line.text))) + 1;
  const tail = continuationSegment(
    targetLines,
    Number(targetPage),
    backs[0].line,
    null,
    next,
  );
  if (!tail) return partial();
  const merged = splitEntries(
    [...source.segment, ...tail].map((line) => ({ ...line })),
  );
  if (
    merged.length !==
      next - 1 + tail.filter((line) => numAtStart(line.text) > 0).length ||
    !merged.slice(next - 1).some((line) => continuationEvidence(line.text))
  )
    return partial();
  ztoolkit.log(
    `[pdfparser] verified continuation p${source.marker.page} -> p${targetPage}, ${merged.length} references`,
  );
  return [...source.segment, ...tail];
}

/** Repeated study-status labels distinguish a grouped bibliography category. */
function isGroupedStudyBibliography(lines: TextRow[]): boolean {
  return (
    lines.filter((line) =>
      /\{(?:published(?: and unpublished)?|unpublished) data(?: only)?\}/i.test(
        line.text,
      ),
    ).length >= 3 &&
    lines.some((line) =>
      /^references to (?:studies included in this review|studies excluded from this review|studies awaiting assessment|ongoing studies|other published versions of this review)$/i.test(
        line.text.trim().replace(/\s+/g, " "),
      ),
    )
  );
}

/**
 * Walk the PDF backwards page by page and return the lines belonging to the
 * bibliography. See the class comment for the heuristics involved.
 */
const TABLE_CAPTION =
  /^(?:(?:Supplementary|Supplemental|Extended Data)\s+)?(?:Table|TABLE)\s*(?:S?\d+|[IVX]+|[A-Z]\.?\d+)(?:\s*[.:|]|\s*$|\s+[A-Z(])|^表\s*\d+/;

/** Does a block of lines read like bibliography entries rather than cells? */
function isCitationBlock(lines: TextRow[], laneWidth: number): boolean {
  const text = lines.map((line) => line.text.trim()).join(" ");
  if (hasCitationEvidence(text)) return true;
  const YEAR = /\b(?:1[89]|20)\d{2}[a-z]?\b/;
  if (!YEAR.test(text)) return false;
  if (
    entryStyle(lines[0].text) &&
    (hasBookPublicationEvidence(text) ||
      (ENTRY_END.test(text) && lines[0].width >= 0.6 * laneWidth))
  )
    return true;
  // Journals without a DOI or a "year;volume:pages" tail: full-width lines
  // with a year about once per entry and at least one page range.
  return (
    lines.length >= 3 &&
    lines.filter((line) => line.width >= 0.6 * laneWidth).length >=
      lines.length * 0.5 &&
    lines.filter((line) => YEAR.test(line.text)).length >= lines.length / 7 &&
    /\d\s*[-–‒]\s*\d/.test(text)
  );
}

/** Does a block of lines read like running text rather than cells? */
function isProseBlock(lines: TextRow[], laneWidth: number): boolean {
  const text = lines.map((line) => line.text).join("");
  return (
    lines.length >= 3 &&
    lines.filter((line) => line.width >= 0.6 * laneWidth).length >=
      0.6 * lines.length &&
    (text.match(/\d/g)?.length ?? 0) < 0.15 * text.length
  );
}

/**
 * The table rows at the top of a block that also holds text, for a table
 * set so close to the text below it that no gap separates them. Only a run of
 * mostly short cells counts, and it ends at the widest space before a
 * full-width line that starts a citation, running text or a heading.
 */
function cellsAbove(
  block: TextRow[],
  laneWidth: number,
  isHeading: (text: string) => boolean,
): TextRow[] {
  let cut = 0;
  let widest = 0;
  for (let i = 4; i < block.length; i++) {
    const above = block.slice(0, i);
    if (
      above.some((line) => isHeading(line.text)) ||
      isCitationBlock(above, laneWidth)
    )
      break;
    const line = block[i];
    const gap = block[i - 1].y - line.y;
    if (
      gap > widest + 0.5 &&
      !/^(?:Notes?|Sources?)\s*[:.]/i.test(line.text.trim()) &&
      above.filter((cell) => cell.width < 0.5 * laneWidth).length >=
        0.6 * above.length &&
      (isHeading(line.text) ||
        (line.width >= 0.6 * laneWidth &&
          (isCitationBlock(block.slice(i, i + 6), laneWidth) ||
            isProseBlock(block.slice(i, i + 6), laneWidth))))
    ) {
      cut = i;
      widest = gap;
    }
  }
  return block.slice(0, cut);
}

/**
 * Remove tables printed on a bibliography page. A float at the top of the page
 * joins the entries carried over from the previous page, and its numeric cells
 * hide the real entries underneath it. Work from an explicit caption down to
 * the first block that is a citation, a bibliography heading or, once cells
 * have been seen, running text. When table and entries cannot be told apart
 * nothing is removed: losing an entry is worse than keeping a cell.
 */
function dropTableBlocks(
  lines: TextRow[],
  isHeading: (text: string) => boolean,
): TextRow[] {
  const captions = lines.filter((line) => TABLE_CAPTION.test(line.text.trim()));
  if (!captions.length) return lines;
  const left = Math.min(...lines.map((line) => line.x));
  const right = Math.max(...lines.map((line) => line.x + line.width));
  // Prose-length lines reveal the text columns; short table cells do not.
  const prose = lines
    .filter((line) => line.text.length >= 35)
    .map((line) => line.width)
    .sort((a, b) => a - b);
  const share = prose.length
    ? prose[Math.floor(prose.length / 2)] / (right - left)
    : 1;
  const laneCount = share <= 0.36 ? 3 : share <= 0.55 ? 2 : 1;
  const laneWidth = (right - left) / laneCount;
  const laneOf = (line: TextRow) =>
    Math.min(laneCount - 1, Math.floor((line.x - left + 1) / laneWidth));
  const dropped = new Set<TextRow>();
  for (const caption of captions) {
    if (dropped.has(caption)) continue;
    const below = lines
      .filter((line) => line !== caption && line.y <= caption.y)
      .sort((a, b) => b.y - a.y);
    const own = below.filter((line) => laneOf(line) === laneOf(caption));
    const gaps = own
      .slice(1)
      .map((line, i) => own[i].y - line.y)
      .filter((gap) => gap > 1)
      .sort((a, b) => a - b);
    const limit = 1.8 * (gaps[Math.floor(gaps.length / 2)] ?? Infinity);
    const table: TextRow[] = [];
    for (let start = 0; start < own.length;) {
      let end = start + 1;
      while (end < own.length && own[end - 1].y - own[end].y <= limit) end++;
      const block = own.slice(start, end);
      if (
        block.some((line) => isHeading(line.text)) ||
        isCitationBlock(block, laneWidth)
      ) {
        table.push(...cellsAbove(block, laneWidth, isHeading));
        break;
      }
      // A long caption is running text too, so look for the cells first. The
      // table must end here: the other columns are searched down to its end.
      const isCell = (line: TextRow) => line.width < 0.5 * laneWidth;
      if (table.filter(isCell).length >= 4 && isProseBlock(block, laneWidth))
        break;
      const above = cellsAbove(block, laneWidth, isHeading);
      if (above.length) {
        table.push(...above);
        break;
      }
      table.push(...block);
      start = end;
    }
    if (!table.length) continue;
    dropped.add(caption);
    for (const line of table) dropped.add(line);
    // A full-width table also fills the other columns: short cells on the same
    // baselines. References beside a one-column table are long and are kept.
    const tableEnd = table[table.length - 1].y - 1;
    for (let lane = 0; lane < laneCount; lane++) {
      if (lane === laneOf(caption)) continue;
      const cells = below.filter(
        (line) => laneOf(line) === lane && line.y >= tableEnd,
      );
      if (
        cells.length &&
        !cells.some((line) => isHeading(line.text)) &&
        !isCitationBlock(cells, laneWidth) &&
        cells.filter((line) => line.width < 0.5 * laneWidth).length >=
          0.6 * cells.length &&
        cells.filter((cell) =>
          table.some((line) => Math.abs(line.y - cell.y) <= 1),
        ).length >=
          0.6 * cells.length
      )
        for (const line of cells) dropped.add(line);
    }
  }
  if (dropped.size)
    ztoolkit.log(`[pdfparser] ignored ${dropped.size} table lines`);
  return lines.filter((line) => !dropped.has(line));
}

async function findBibliography(
  app: any,
  fromCurrentPage: boolean,
  manualCurrentPage: unknown,
  onProgress: ParseProgress,
  reads: PageReads,
  diagnostics: PDFParseDiagnostics | undefined,
  session: PDFReadSession,
): Promise<TextRow[] | { recovered: TextRow[]; count: number }> {
  await session.wait(() => app.pdfLoadingTask.promise, "loading");
  await session.wait(() => app.pdfViewer.pagesPromise, "pages");
  session.check("pages");
  const pages: any[] = app.pdfViewer._pages;
  if (!pages?.length) {
    ztoolkit.log("[pdfparser] no pages");
    return [];
  }
  // Ctrl+refresh support for theses: treat the invocation's captured page as
  // the last page, so an asynchronous viewer page change cannot move the
  // chapter boundary while loading or probing body pages.
  let totalPageNum = pages.length;
  if (fromCurrentPage) {
    if (
      typeof manualCurrentPage !== "number" ||
      !Number.isFinite(manualCurrentPage) ||
      !Number.isInteger(manualCurrentPage) ||
      manualCurrentPage < 1 ||
      manualCurrentPage > pages.length
    ) {
      if (diagnostics) {
        diagnostics.status = "unavailable";
        diagnostics.pageCount = pages.length;
        diagnostics.searchEndPage = null;
        diagnostics.warnings.push("manual-page-unavailable");
      }
      ztoolkit.log("[pdfparser] manual current page unavailable");
      return [];
    }
    totalPageNum = manualCurrentPage;
  }
  const pageLines: Record<number, TextRow[]> = {};
  // Track only which empty preloads would previously have been reread.
  const preloadedEmptyPages = new Set<number>();
  // Asked only once a page has a margin that looks like line numbers, so most
  // documents are spared the extra pages.
  let lineNumbers: Promise<boolean> | undefined;
  const lineNumbered = () => (lineNumbers ??= hasLineNumbers(pages, reads));
  const readRows = (index: number) =>
    readPage(pages[index].pdfPage, reads, session, lineNumbered);
  if (diagnostics) {
    diagnostics.pageCount = pages.length;
    diagnostics.searchEndPage = totalPageNum - 1;
  }
  const report = (read: number, of: number, percent: number) =>
    onProgress(`${getString("parser-read-text")} ${read}/${of}`, percent);

  // Running heads show only by comparison, so a few pages are read ahead.
  const wanted = Math.floor(Number(getPref("preLoadingPageNum")));
  const ahead = Math.min(totalPageNum, wanted >= 1 ? wanted : 4);
  report(0, ahead, 1);
  for (let read = 1; read <= ahead; read++)
    reads.ahead(pages[totalPageNum - read].pdfPage);
  for (let read = 1; read <= ahead; read++) {
    const index = totalPageNum - read;
    const rows = await readRows(index);
    pageLines[index] = rows;
    // An empty text layer is a completed read, not a cache miss.
    if (rows.length) report(read, ahead, Math.min(90, (read / ahead) * 100));
    else preloadedEmptyPages.add(index);
  }

  const marked = await markedContinuation(
    pages,
    pageLines,
    totalPageNum,
    readRows,
    preloadedEmptyPages,
    diagnostics,
    session,
  );
  if (marked !== null) return marked;

  // Search from the back. Text that is no bibliography is kept in blocks: the
  // list may go on there, behind the page that carries its heading.
  const parts: TextRow[][] = [];
  const setAside = (blocks: TextRow[][]) => {
    for (const block of [...blocks].reverse()) {
      alignToMargins(block);
      parts.push(block);
    }
  };
  /** Top block of the page behind the current one; it may begin on this one. */
  let pending: TextRow[] | null = null;
  /** The list under construction, in reading order. */
  let list: { rows: TextRow[]; heading?: TextRow } | null = null;
  let refPart: TextRow[] = [];
  let refHeading: TextRow | undefined;
  const running = new RunningMatter();
  const standaloneRefHeadings: TextRow[] = [];
  const closedHeadings = new Set<TextRow>();
  const standaloneHeadingPages = new Map<
    number,
    { lines: TextRow[]; headings: TextRow[] }
  >();
  // A bibliography found late in the document may not be THE bibliography:
  // manuscripts append a separately numbered "Methods References" /
  // "Supplementary References", and bundled supplements carry their own
  // three-entry list. When the heading is qualified like that, or the list
  // is tiny, keep walking and prefer an earlier plain "References" list
  // (a plain one over a qualified one, or one at least twice as long).
  const PLAIN_HEADING =
    /^(\d+[.．]?)?(references?|referencelist|bibliography|参考文献|literaturecited|workscited|references?(?:and|&)notes|notesandreferences|sourcesandcredits)[.:：．]?$/i;
  const citationAt = (lines: TextRow[], start: number, nums?: number[]) => {
    let text = lines[start].text;
    for (
      let i = start + 1;
      i < Math.min(lines.length, start + CITATION_EVIDENCE_LOOKAHEAD + 1);
      i++
    ) {
      if (
        (nums?.[i] ?? numAtStart(lines[i].text)) ||
        tailNoiseKind(lines[i].text)
      )
        break;
      text += " " + lines[i].text;
    }
    return hasCitationEvidence(text);
  };
  const headingTextOf = (text: string) =>
    text
      .trim()
      // An ornament can stand before the title: "■ REFERENCES".
      .replace(/^[^\p{L}\p{N}\s[(]\s+(?=\p{L})/u, "")
      .replace(/^\[(.+)\]$/, "$1")
      .replace(/^(?:[A-Z]\.)?\d+(?:\.\d+)*(?:[.．]|\s*[-–—])?\s+/i, "")
      .replace(/^(?:[A-Z]|[IVX]{2,4})[.．]\s*/i, "")
      .replace(/\s+/g, "");
  let stash: {
    lines: TextRow[];
    heading?: TextRow;
    qualified: boolean;
  } | null = null;
  for (let pageNum = totalPageNum - 1; pageNum >= 0; pageNum--) {
    const depth = totalPageNum - pageNum;
    // The normal backward walk has now consumed the old empty-page miss.
    const emptyPreload = preloadedEmptyPages.delete(pageNum);
    const known = pageLines[pageNum];
    // No list so far: the page before this one will be needed as well.
    if (!list && pageNum > 0 && !pageLines[pageNum - 1])
      reads.ahead(pages[pageNum - 1].pdfPage);
    let lines = known ?? (await readRows(pageNum));
    // Report an empty page that was read ahead, but do not read it again.
    if (known && emptyPreload) report(depth, depth, 90);
    if (!known) {
      pageLines[pageNum] = lines;
      const markers = continuationMarkers(lines);
      if (markers.some((marker) => bibliographyMarker(marker, lines))) {
        const linked = await markedContinuation(
          pages,
          pageLines,
          totalPageNum,
          readRows,
          preloadedEmptyPages,
          diagnostics,
          session,
        );
        if (linked !== null) return linked;
      }
      report(depth, depth, 90);
    }
    if (!lines.length) continue;

    // Only page-edge material can be a running header/footer. References
    // in either body column may differ only by year/volume/page digits.
    const atPageEdge = (line: TextRow, pg: number) => {
      const view = pages[pg].pdfPage._pageInfo.view;
      const height = view[3] - view[1];
      const width = view[2] - view[0];
      return (
        line.y <= view[1] + 0.12 * height ||
        line.y + line.height >= view[3] - 0.12 * height ||
        line.x >= view[2] - 0.12 * width ||
        line.x + line.width <= view[0] + 0.12 * width
      );
    };
    const folioRow = new Set<TextRow>();
    for (const folio of lines.filter(
      (line) => line.folio && atPageEdge(line, pageNum),
    )) {
      const headers = lines.filter(
        (line) =>
          line !== folio &&
          /\p{L}/u.test(line.text) &&
          Math.abs(line.y - folio.y) <
            0.2 * Math.min(line.height, folio.height) &&
          Math.max(line.height, folio.height) <
            1.5 * Math.min(line.height, folio.height) &&
          Math.max(
            line.x - folio.x - folio.width,
            folio.x - line.x - line.width,
          ) >
            5 * Math.max(line.height, folio.height),
      );
      if (!headers.length) continue;
      // A folio must advance with the physical pages already read. A
      // bibliography number beside its text is not enough to drop a row.
      const corroborated = Object.entries(pageLines).some(
        ([pg, page]) =>
          Number(pg) !== pageNum &&
          page.some(
            (other) =>
              other.folio !== undefined &&
              other.folio - Number(pg) === folio.folio! - pageNum &&
              atPageEdge(other, Number(pg)) &&
              Math.abs(other.y - folio.y) <
                2 * Math.max(other.height, folio.height),
          ),
      );
      if (corroborated) {
        folioRow.add(folio);
        headers.forEach((header) => folioRow.add(header));
      }
    }
    lines = lines.filter((line) => !folioRow.has(line));

    const wrappedRanges = new Set(
      lines.filter(
        (line) =>
          /^\s*\d+\s*[-–‒]\s*\d+[.,;]?\s*$/.test(line.text) &&
          lines.some(
            (previous) =>
              /\p{L}/u.test(previous.text) &&
              previous.y > line.y &&
              previous.y - line.y <
                3 * Math.max(previous.height, line.height, 6) &&
              Math.abs(pageLeft(previous) - pageLeft(line)) <
                5 * Math.max(previous.height, line.height, 6),
          ),
      ),
    );
    for (const [page, rows] of Object.entries(pageLines))
      running.add(Number(page), rows);
    lines = lines.filter((line) => {
      // Away from the edges only a stamp stands on several pages, unchanged.
      if (!atPageEdge(line, pageNum))
        return (
          !/\p{L}{3}/u.test(line.text) ||
          running.repeats(pageNum, line, true) < 2
        );
      return (
        !running.repeats(pageNum, line) ||
        wrappedRanges.has(line) ||
        // Without its digits, "Table 6" repeats a "Table 5" printed at the
        // same position of another page. dropTableBlocks needs the caption.
        TABLE_CAPTION.test(line.text.trim())
      );
    });
    if (!lines.length) continue;

    lines = dropTableBlocks(lines, (text) =>
      /^(?:.{0,14})(?:参考文献|references?|referencelist|bibliography|literaturecited|workscited|references?(?:and|&)notes|notesandreferences|sourcesandcredits)[.:：．]?$/i.test(
        headingTextOf(text),
      ),
    );
    if (!lines.length) continue;

    lines = lines.filter((line) => !isFloatTitle(line.text));
    if (!lines.length) continue;
    numberFlows(lines, pageNum);

    // a bibliography heading: 参考文献 / References / Bibliography, short
    const isRefBreak = (text: string) => {
      // Letter-spaced headings are long, but not as long as a line of prose.
      if (text.length > 120) return false;
      text = headingTextOf(text);
      if (
        text.toLowerCase() === "additionalreferences" &&
        isGroupedStudyBibliography(lines)
      )
        return false;
      // A whole heading, not a table's "1 [Reference]" or a sentence fragment
      // containing that word. Qualified lists retain the existing stash rules.
      return /^(?:\d+[.．]?)?(?:(?:supplementary|supplemental|methods?|additional|selected|electronic|e))?(?:参考文献|references?|referencelist|bibliography|literaturecited|workscited|references?(?:and|&)notes|notesandreferences|sourcesandcredits)[.:：．]?$/i.test(
        text,
      );
    };
    const headingIndexes = lines
      .map((line, index) => (isRefBreak(line.text) ? index : -1))
      .filter((index) => index >= 0);
    if (headingIndexes.length) {
      // The reverse walk normalizes line coordinates while committing parts.
      // Keep one filtered, immutable source snapshot for a later ownership
      // decision that must use physical geometry rather than stream columns.
      const snapshot = lines.map((line) => ({
        ...line,
        sizes: [...line.sizes],
      }));
      standaloneHeadingPages.set(pageNum, {
        lines: snapshot,
        headings: headingIndexes.map((index) => snapshot[index]),
      });
      // The backwards walk stops at its first heading. Apply the same
      // plain-over-qualified preference within a column before that happens.
      for (let j = headingIndexes.length - 1; j > 0; j--) {
        const start = headingIndexes[j - 1];
        const split = headingIndexes[j];
        const main = lines[start];
        const next = numAtStart(lines[split + 1]?.text ?? "");
        if (
          !next ||
          main.column !== lines[split].column ||
          !PLAIN_HEADING.test(headingTextOf(main.text)) ||
          PLAIN_HEADING.test(headingTextOf(lines[split].text))
        )
          continue;
        const entries = mergeNumberedRefs(
          lines.slice(start + 1, split),
          undefined,
          "probe",
        );
        if (
          !entries ||
          entries.filter((entry) => continuationEvidence(entry.text)).length <
            Math.max(3, entries.length / 2)
        )
          continue;
        // A repeated title between consecutive entries is a continuation.
        // A restart or a jump after a qualified heading owns its later pages.
        if (
          next === numAtStart(entries[entries.length - 1].text) + 1 &&
          citationAt(lines, split + 1)
        ) {
          lines.splice(split, 1);
        } else {
          closedHeadings.add(main);
          lines = lines.slice(0, split);
        }
        break;
      }
    }
    // Judge the text under a heading. A list that starts with entry 1, or has
    // no numbers, is complete; otherwise its beginning is on an earlier page.
    const judge = (
      heading: TextRow,
      block: TextRow[],
    ): "rejected" | "begun" | "complete" => {
      if (!block.length) return list ? "complete" : "rejected";
      let part = block;
      // A bibliography may have an explanatory preface. Keep the verified
      // numbered sequence, without borrowing paragraphs preceding entry 1.
      const numberedStart = findNumberedStart(part, part.length);
      const preface = part.slice(0, Math.max(0, numberedStart));
      const years = preface.filter((row) =>
        /\b(?:19|20)\d{2}\b/.test(row.text),
      );
      if (preface.length && years.length < 0.15 * preface.length)
        part = part.slice(numberedStart);
      // false heading (Science's supplementary list says "References
      // (160–200)", box titles mention "reference"…): the block under a
      // real heading looks like references
      const refLike = entryShare(part);
      const startsAtOne = part.some((l) => numAtStart(l.text) === 1);
      const dated = part.some((line) =>
        /\b(?:1\d|20)\d{2}\b/.test(
          line.text
            .replace(/https?:\/\/\S+/gi, "")
            .normalize("NFKC")
            .replace(/(\d)\s+(?=\d)/g, "$1"),
        ),
      );
      const linkedUndated =
        part.some((line) => /\bn\s*\.\s*d\s*\./i.test(line.text)) &&
        part.some((line) => /https?:\/\/\S+|\b10\.\d{4,9}\//i.test(line.text));
      const shortNumberedStart =
        part.length < 3 && numAtStart(part[0].text) === 1;
      if (
        (part.length < 3 && !startsAtOne) ||
        (refLike < 0.25 && !(numberedStart >= 0 && citationAt(part, 0))) ||
        (!dated && !linkedUndated && numberedStart < 0 && !shortNumberedStart)
      ) {
        ztoolkit.log(
          `[pdfparser] ignoring heading: block below is not references (n=${part.length}, refLike=${refLike.toFixed(2)}, dated=${dated})`,
        );
        return "rejected";
      }
      list = { rows: [...part, ...(list?.rows ?? [])], heading };
      const firstNumber = numAtStart(part[0].text);
      // Numbers that never follow each other, such as "40 CFR 51", do not
      // count the entries of a longer list.
      const numbers = new Set(part.map((row) => numAtStart(row.text)));
      const counted =
        part.length < 8 ||
        [...numbers].some((number) => number && numbers.has(number + 1));
      const complete = firstNumber <= 1 || !counted;
      ztoolkit.log(
        `[pdfparser] list p${part[0].pageNum} n=${part.length} complete=${complete}`,
      );
      return complete ? "complete" : "begun";
    };

    // Some pages draw the heading after the entries below it. The missing
    // beginning is then among the rows drawn before the heading.
    const prependStart = (earlier: TextRow[]) => {
      if (!list) return false;
      const start = findNumberedStart(earlier, earlier.length);
      const wanted = numAtStart(list.rows[0].text) - 1;
      const begin = start < 0 ? [] : earlier.slice(start);
      if (!begin.some((row) => numAtStart(row.text) === wanted)) return false;
      alignToMargins(begin);
      list = { ...list, rows: [...begin, ...list.rows] };
      return true;
    };

    let complete = false;
    let rest = withoutTrailingArt(lines);
    for (;;) {
      const at = rest.findLastIndex((line) => isRefBreak(line.text));
      const blocks = splitBlocks(rest.slice(at + 1));
      if (at >= 0 && blocks.length === 1) {
        const column = takeColumnDrawnEarly(rest.slice(0, at), blocks[0]);
        if (column.length) rest = rest.filter((row) => !column.includes(row));
      }
      // Text runs on over the page break when the type stays the same.
      if (pending) {
        const last = blocks.at(-1);
        if (
          !opensSection(pending[0].text) &&
          (last ? sameType(last.at(-1)!, pending[0]) : at >= 0)
        )
          blocks.splice(-1, 1, [...(last ?? []), ...pending]);
        else setAside([pending]);
        pending = null;
      }
      if (at < 0) {
        // The page before this one, or no page, decides about the first block.
        if (pageNum > 0) pending = blocks.shift() ?? null;
        setAside(blocks);
        break;
      }
      const heading = rest.findLast((line) => isRefBreak(line.text))!;
      if (!standaloneRefHeadings.includes(heading))
        standaloneRefHeadings.push(heading);
      const [below = [], ...others] = blocks;
      setAside(others);
      setAside([below].filter((block) => block.length));
      const verdict = judge(heading, below);
      complete =
        verdict === "complete" ||
        (verdict === "begun" &&
          prependStart(rest.slice(0, rest.indexOf(heading))));
      if (verdict !== "rejected") break;
      // Not a bibliography: an earlier heading of the page can still be one.
      rest = rest.slice(0, rest.indexOf(heading));
    }
    if (complete && list) {
      const { rows: lines, heading } = list as {
        rows: TextRow[];
        heading?: TextRow;
      };
      const headingText = headingTextOf(heading?.text ?? "");
      const qualified = !!heading && !PLAIN_HEADING.test(headingText);
      const starts = lines.filter((l) => numAtStart(l.text) > 0).length;
      const dated = lines.filter((l) =>
        /\b(1[89]|20)\d{2}\b/.test(l.text),
      ).length;
      if (!stash) {
        // "tiny" is judged on numbered entry starts, not lines: the walk
        // may have split a double-spaced heading page into parts that the
        // completion step only adds later
        // A table column titled "References" can be longer, but has few dates.
        const undated = dated < 0.1 * lines.length;
        const tiny = starts < 6 && (lines.length < 40 || undated);
        if ((qualified || tiny) && pageNum > 0) {
          ztoolkit.log(
            `[pdfparser] bibliography on p${pageNum} is ${qualified ? `"${headingText}"` : "tiny"} (${lines.length} lines, ${starts} numbered) — looking for an earlier one`,
          );
          stash = { lines, heading, qualified: qualified || undated };
          list = null;
          continue;
        }
        refPart = lines;
        refHeading = heading;
        break;
      }
      // second list: the earlier one wins when it is the plain bibliography
      // (the later was qualified) or clearly the larger of two plain ones —
      // and it must read like a bibliography itself (one year per entry,
      // so ≥ 15% of lines): a manuscript's front matter also survives the
      // heading guard
      const better =
        !qualified &&
        dated >= 0.15 * lines.length &&
        (stash.qualified || lines.length >= 2 * stash.lines.length);
      if (better) {
        ztoolkit.log(
          `[pdfparser] using the earlier bibliography on p${pageNum} (${lines.length} lines)`,
        );
        refPart = lines;
        refHeading = heading;
      } else {
        refPart = stash.lines;
        refHeading = stash.heading;
      }
      break;
    }
  }
  if (!refPart.length && stash) {
    refPart = stash.lines;
    refHeading = stash.heading;
  }

  // The bibliography may CONTINUE past the page that carries the heading
  // (NEJM/Lancet: heading + refs 1–11 at the bottom of page N, refs 12–31
  // at the top of page N+1). Pages after N were walked first and their
  // blocks sit in `parts` as ordinary parts — append the reference-like
  // ones, in page/reading order, so the list is complete.
  if (refPart.length) {
    // page that carries the heading = the earliest page in refPart. Lines
    // from later pages can only be a small carry-over (typically the next
    // page's running head that survived footer removal), never the block.
    const lastRefPage = Math.min(
      ...refPart.map((l) => l.pageNum ?? Number.MAX_SAFE_INTEGER),
    );
    const unnumberedContinuation = (lines: TextRow[]) => {
      if (entryShare(lines) < 0.25) return false;
      const entries = splitEntries(lines.map((line) => ({ ...line })));
      // An uppercase word opens both an author name and an ordinary
      // paragraph. Demand the publication years of a bibliography too.
      return (
        entries.length > 0 &&
        entries.filter((entry) => /\b(1[89]|20)\d{2}\b/.test(entry.text))
          .length >=
          entries.length * 0.5
      );
    };
    // numbered bibliographies: the continuation must pick up at the next
    // number ("11." on page N → a line starting "12." / "[12]" on N+1)
    // strict form (a real entry start, not a stray "839." page fragment)
    const numOf = (t: string) => numAtStart(t);
    // A lone numbered footnote beside an author-year bibliography does not
    // turn its next page into a numbered continuation starting at footnote+1.
    let numberedBibliography = findNumberedStart(refPart, refPart.length) >= 0;
    const bibliographyHeight = refPart[0].height;
    const smallNumberedFootnote = (line: TextRow) =>
      !numberedBibliography &&
      /^\d{1,3}\s+https?:\/\/\S+\s*$/i.test(line.text.trim()) &&
      !refPart.some(
        (other) =>
          other.pageNum === line.pageNum &&
          other.y < line.y &&
          other.height >= 0.85 * bibliographyHeight &&
          /\p{L}/u.test(other.text),
      ) &&
      line.height < 0.85 * bibliographyHeight;
    refPart = refPart.filter((line) => !smallNumberedFootnote(line));
    // A bare number may open a wrapped title or a volume fragment. Advance
    // only the established entry sequence, rather than taking its maximum.
    const sequenceEnd = (lines: TextRow[], first = 0) => {
      const nums = lines.map((line) => numOf(line.text));
      const positions = new Map<number, number>();
      nums.forEach((n, i) => {
        if (n) positions.set(n, i);
      });
      let current = first;
      nums.forEach((n, i) => {
        if (
          n === current + 1 ||
          (current > 0 &&
            n > current + 1 &&
            (positions.get(current + 1) ?? -1) < i &&
            (n === current + 2 ||
              ((positions.get(n + 1) ?? -1) > i && citationAt(lines, i, nums))))
        )
          current = n;
      });
      return current;
    };
    let lastNum = numberedBibliography ? sequenceEnd(refPart) : 0;
    const numberedCount = (p: TextRow[]) =>
      p.filter((l) => numOf(l.text) > 0).length;
    const picksUp = (p: TextRow[]) =>
      lastNum > 0 &&
      numberedCount(p) >= 2 &&
      p.some((l) => numOf(l.text) === lastNum + 1);
    // The final page may contain just one entry. Require the exact next
    // number, a publication year and a complete citation ending before
    // accepting this weaker continuation signal.
    const singleContinuation = (p: TextRow[]) => {
      if (lastNum < 3 || numberedCount(p) !== 1) return false;
      const start = p.findIndex((line) => numOf(line.text) === lastNum + 1);
      if (start < 0) return false;
      const text = p
        .slice(start)
        .map((line) => line.text.trim())
        .join(" ");
      return (
        /\b(1[89]|20)\d{2}\b/.test(text) &&
        ENTRY_END.test(text) &&
        hasCitationEvidence(text)
      );
    };
    // Heading page: the walk (bottom-up, breaking parts on big gaps) may
    // have committed the entries between the heading and the page bottom
    // as ordinary parts before it reached the heading — double-spaced
    // manuscripts split every entry into its own part. Take the lines of
    // the heading page that come AFTER the heading in reading order.
    //
    // "After" must be judged spatially, not by stream order: the stream
    // column index only says "drawn later", and JAMA draws the figure at
    // the top of the page after the references. So a line qualifies when
    // it is (1) below the heading inside the heading's column band and
    // chained to the block without a block-sized gap (rules out the page
    // footer), or (2) in a column to the right of the heading's and that
    // right-hand block really continues the bibliography — it picks up
    // the numbering, or (unnumbered lists) its entries carry publication
    // years. Axis labels, legends and captions fail both.
    const heading = refHeading;
    if (heading && heading.pageNum === lastRefPage) {
      const have = new Set(refPart);
      const onPage = (l: TextRow) => l.pageNum === lastRefPage;
      const pageLinesAll = [
        ...refPart.filter(onPage),
        ...parts.flat().filter((l) => onPage(l) && !have.has(l)),
      ];
      const colLines = pageLinesAll.filter((l) => l.column === heading.column);
      const spanL = Math.min(pageLeft(heading), ...colLines.map(pageLeft));
      const spanR = Math.max(
        pageLeft(heading) + heading.width,
        ...colLines.map((l) => pageLeft(l) + l.width),
      );
      const hh = Math.max(heading.height, 6);
      const inSpan = (l: TextRow) =>
        pageLeft(l) < spanR - hh && pageLeft(l) + l.width > spanL + hh;
      const candidates = pageLinesAll.filter((l) => !have.has(l));
      const extra: TextRow[] = [];
      // (1) below the heading, in its column band, chained downward
      let floorY = Math.min(
        heading.y,
        ...refPart
          .filter((l) => onPage(l) && l.column === heading.column)
          .map((l) => l.y),
      );
      const below = candidates
        .filter((l) => l.y < heading.y && inSpan(l))
        .sort((a, b) => b.y - a.y);
      for (const l of below) {
        if (floorY - l.y > 5 * Math.max(l.height, hh)) {
          // A missing stretch of the text layer can split the heading
          // column into two parts. Admit only a locally verified run;
          // never bridge a footer, another column or an arbitrary gap.
          if (
            l !== below[0] ||
            lastNum < 3 ||
            numAtStart(l.text) <= lastNum + 2
          )
            break;
          const prior = refPart
            .filter((row) => onPage(row) && row.column === heading.column)
            .slice(-2);
          if (
            prior.length !== 2 ||
            prior[1].y !== floorY ||
            numAtStart(prior[1].text) !== lastNum
          )
            break;
          const probe = prior.concat(
            below.slice(0, CITATION_EVIDENCE_LOOKAHEAD),
          );
          const labels = probe.map((row) => numAtStart(row.text));
          if (
            inspectNumberedRun(probe, labels, 2, prior[1], probe.length)
              ?.supported !== 3
          )
            break;
        }
        if (smallNumberedFootnote(l)) continue;
        extra.push(l);
        floorY = Math.min(floorY, l.y);
      }
      // (2) columns to the right of the heading's column
      const right = candidates
        .filter((l) => pageLeft(l) >= spanR - hh)
        .sort((a, b) => (a.column ?? 0) - (b.column ?? 0) || b.y - a.y);
      if (right.length >= 2) {
        const YEAR = /\b(1[89]|20)\d{2}\b/;
        const probe = splitEntries(right.map((l) => ({ ...l })));
        const dated = probe.filter((e) => YEAR.test(e.text)).length;
        // the merge may over-split a block whose entry numbers are set as
        // separate runs (NEJM 2006: 48 "entries" for 14 references), so
        // also judge the raw lines: a justified text column (most lines
        // near the block's full width) in which years occur at the rate
        // of one per entry (≥ 1 in 7 lines — 3-column layouts wrap an
        // entry over ~6 lines). Axis labels fail the width test, legends
        // and captions the year rate.
        const widths = right.map((l) => l.width).sort((a, b) => a - b);
        const wide = widths[Math.floor(widths.length * 0.9)] || 0;
        const columnLike =
          right.filter((l) => l.width >= 0.7 * wide).length >=
          right.length * 0.5;
        const yearLines = right.filter((l) => YEAR.test(l.text)).length;
        const continues =
          (lastNum > 0 && picksUp(right)) ||
          (probe.length > 0 && dated / probe.length >= 0.5) ||
          (columnLike && yearLines >= right.length / 7);
        if (continues) extra.push(...right);
        else
          ztoolkit.log(
            `[pdfparser] heading page: ${right.length} lines right of the heading column are not references (lastNum=${lastNum}, entries=${probe.length}, dated=${dated}, yearLines=${yearLines}, columnLike=${columnLike})`,
          );
      }
      const dropped = candidates.length - extra.length;
      if (dropped)
        ztoolkit.log(
          `[pdfparser] heading page: ${dropped} lines not after the heading in reading order`,
        );
      if (extra.length) {
        const merged = [
          ...refPart.filter((l) => l.pageNum === lastRefPage),
          ...extra,
        ].sort((a, b) => (a.column ?? 0) - (b.column ?? 0) || b.y - a.y);
        refPart = [
          ...merged,
          ...refPart.filter((l) => l.pageNum !== lastRefPage),
        ];
        ztoolkit.log(
          `[pdfparser] heading page completed with ${extra.length} more lines`,
        );
        numberedBibliography ||=
          findNumberedStart(refPart, refPart.length) >= 0;
        if (numberedBibliography) lastNum = sequenceEnd(refPart);
      }
    }

    // The recovery cursor starts after heading-page completion, which can add
    // lines that the reverse walk committed separately. It advances only
    // through supported, orderly pages before a prospective ownership page.
    const recoveryBaseLastNum = numberedBibliography
      ? sequenceEnd(refPart.filter((line) => line.pageNum === lastRefPage))
      : 0;
    const advanceRecoveryCursor = (cursor: number, lines: TextRow[]) => {
      if (cursor < 1 || !lines.some((line) => numOf(line.text) === cursor + 1))
        return cursor;
      const end = sequenceEnd(lines, cursor);
      if (end <= cursor) return cursor;
      const entries = splitEntries(lines.map((line) => ({ ...line })));
      const entriesByNumber = new Map(
        entries.map((line) => [numOf(line.text), line]),
      );
      for (let number = cursor + 1; number <= end; number++) {
        const entry = entriesByNumber.get(number);
        if (!entry || !hasCitationEvidence(entry.text)) return cursor;
      }
      return end;
    };

    // Parts may straddle pages (the walk carries an unbroken block from
    // page N+1 into page N) and double-spaced manuscripts split every
    // entry into its own part — so judge per PAGE: the union of all lines
    // on each later page, restored to reading order (column, then top→down).
    const byPage = new Map<number, TextRow[]>();
    for (const p of parts) {
      for (const l of p) {
        const pg = l.pageNum ?? -1;
        if (pg > lastRefPage) {
          if (!byPage.has(pg)) byPage.set(pg, []);
          byPage.get(pg)!.push(l);
        }
      }
    }
    const continuation: TextRow[][] = [];
    const supportedRestart = (lines: TextRow[]) => {
      if (sequenceEnd(lines) < 2) return false;
      const entries = splitEntries(lines.map((line) => ({ ...line })));
      const supported = entries.filter((entry) =>
        hasCitationEvidence(entry.text),
      ).length;
      return supported >= 2 && supported >= entries.length * 0.5;
    };
    const restartedBibliography = (page: number, pageLines: TextRow[]) => {
      if (!numberedBibliography || lastNum < 1) return false;
      const headings = standaloneRefHeadings.filter(
        (heading) => heading.pageNum === page,
      );
      if (!headings.length) return false;
      const ordered = [...new Set([...pageLines, ...headings])].sort(
        (a, b) => (a.column ?? 0) - (b.column ?? 0) || b.y - a.y,
      );
      const headingSet = new Set(headings);
      const expected = lastNum + 1;
      const expectedIndex = ordered.findIndex(
        (line) => numOf(line.text) === expected,
      );
      if (expectedIndex < 0) return false;
      for (const heading of headings) {
        const headingIndex = ordered.indexOf(heading);
        // A later restarted bibliography cannot invalidate a valid
        // continuation prefix that already supplied the expected number.
        if (headingIndex < 0 || headingIndex >= expectedIndex) continue;
        const freshIndex = ordered.findIndex(
          (line, index) =>
            index > headingIndex &&
            index < expectedIndex &&
            numOf(line.text) === 1,
        );
        if (freshIndex < 0) continue;
        const restarted = ordered
          .slice(freshIndex, expectedIndex)
          .filter((line) => !headingSet.has(line));
        // A heading word and numbered table rows are not ownership evidence.
        // Require a fresh sequence plus multiple complete citations before
        // treating the expected number as part of another bibliography.
        if (supportedRestart(restarted)) return true;
      }
      return false;
    };
    const recoverSamePagePrefix = (page: number) => {
      const snapshot = standaloneHeadingPages.get(page);
      if (!snapshot) return null;
      const priorByPage = new Map<number, TextRow[]>();
      for (const line of refPart) {
        const priorPage = line.pageNum ?? -1;
        if (priorPage <= lastRefPage || priorPage >= page) continue;
        if (!priorByPage.has(priorPage)) priorByPage.set(priorPage, []);
        priorByPage.get(priorPage)!.push(line);
      }
      // Accepted ordinary continuations supersede stray carried lines from
      // the same page, matching the final append behavior below.
      for (const accepted of continuation) {
        const priorPage = accepted[0]?.pageNum ?? -1;
        if (priorPage > lastRefPage && priorPage < page)
          priorByPage.set(priorPage, accepted);
      }
      let recoveryLastNum = recoveryBaseLastNum;
      for (const priorPage of [...priorByPage.keys()].sort((a, b) => a - b)) {
        const prior = priorByPage
          .get(priorPage)!
          .slice()
          .sort((a, b) => (a.column ?? 0) - (b.column ?? 0) || b.y - a.y);
        recoveryLastNum = advanceRecoveryCursor(recoveryLastNum, prior);
      }
      if (!numberedBibliography || recoveryLastNum < 1) return null;
      const headingSet = new Set(snapshot.headings);
      const expected = recoveryLastNum + 1;
      for (const heading of [...snapshot.headings].sort((a, b) => b.y - a.y)) {
        const tolerance = 3 * Math.max(heading.height, 6);
        const headingX = pageLeft(heading);
        const sameLane = (line: TextRow) =>
          Math.abs(pageLeft(line) - headingX) <=
          Math.max(tolerance, 3 * Math.max(line.height, 6));
        const above = snapshot.lines.filter(
          (line) => !headingSet.has(line) && line.y > heading.y,
        );
        const expectedLines = above.filter(
          (line) => numOf(line.text) === expected,
        );
        // More than one physical candidate, or a candidate in another x lane,
        // is not an ownership boundary we can resolve conservatively.
        if (expectedLines.length !== 1 || !sameLane(expectedLines[0])) continue;
        if (
          snapshot.lines.some((line) => numOf(line.text) > 0 && !sameLane(line))
        )
          continue;

        const below = snapshot.lines
          .filter(
            (line) =>
              !headingSet.has(line) && line.y < heading.y && sameLane(line),
          )
          .sort((a, b) => b.y - a.y);
        const freshIndex = below.findIndex((line) => numOf(line.text) === 1);
        if (freshIndex !== 0 || !supportedRestart(below)) continue;

        const laneAbove = above.filter(sameLane).sort((a, b) => b.y - a.y);
        const expectedIndex = laneAbove.indexOf(expectedLines[0]);
        if (
          expectedIndex < 0 ||
          laneAbove.slice(0, expectedIndex).some((line) => numOf(line.text) > 0)
        )
          continue;
        let start = expectedIndex;
        while (start > 0 && numOf(laneAbove[start - 1].text) === 0) {
          const previous = laneAbove[start - 1];
          const current = laneAbove[start];
          if (
            previous.y - current.y >
            3 * Math.max(previous.height, current.height, 6)
          )
            break;
          start--;
        }

        let next = expected;
        let acceptedEnd = -1;
        for (let index = expectedIndex; index < laneAbove.length;) {
          if (numOf(laneAbove[index].text) !== next) break;
          let following = index + 1;
          while (
            following < laneAbove.length &&
            numOf(laneAbove[following].text) === 0
          )
            following++;
          const entryText = laneAbove
            .slice(index, following)
            .map((line) => line.text.trim())
            .join(" ");
          if (!hasCitationEvidence(entryText)) break;
          acceptedEnd = following;
          next++;
          if (following >= laneAbove.length) break;
          index = following;
        }
        if (
          acceptedEnd < 0 ||
          laneAbove.slice(acceptedEnd).some((line) => numOf(line.text) > 0)
        )
          continue;
        const recovered = laneAbove.slice(start, acceptedEnd);
        const numbered = recovered.slice(expectedIndex - start);
        if (next === expected + 1) {
          if (recoveryLastNum < 3 || numberedCount(numbered) !== 1) continue;
          const text = numbered.map((line) => line.text.trim()).join(" ");
          if (
            !/\b(1[89]|20)\d{2}\b/.test(text) ||
            !ENTRY_END.test(text) ||
            !hasCitationEvidence(text)
          )
            continue;
        } else if (next <= expected + 1) continue;

        const laneOffset = Math.min(...recovered.map(pageLeft));
        const normalized = recovered.map((line) => ({
          ...line,
          sizes: [...line.sizes],
        }));
        normalized.forEach((line) => {
          line.pageX = pageLeft(line);
          line.laneX = laneOffset;
          line.x = parseInt((line.pageX - laneOffset).toFixed(1));
          line.column = 0;
        });
        return normalized;
      }
      return null;
    };
    const continuationPages = new Set([
      ...byPage.keys(),
      ...[...standaloneHeadingPages.keys()].filter(
        (page) => page > lastRefPage,
      ),
    ]);
    if (heading && closedHeadings.has(heading)) {
      refPart = refPart.filter((line) => line.pageNum === lastRefPage);
      continuationPages.clear();
    }
    let ownershipBoundaryPage: number | null = null;
    for (const pg of [...continuationPages].sort((a, b) => a - b)) {
      const recovered = recoverSamePagePrefix(pg);
      if (recovered) {
        continuation.push(recovered);
        ownershipBoundaryPage = pg;
        ztoolkit.log(
          `[pdfparser] recovered continuation prefix before restarted bibliography p${pg} n=${recovered.length}`,
        );
        break;
      }
      const pageParts = byPage.get(pg);
      if (!pageParts) continue;
      const lines = pageParts.sort(
        (a, b) => (a.column ?? 0) - (b.column ?? 0) || b.y - a.y,
      );
      if (restartedBibliography(pg, lines)) {
        ztoolkit.log(
          `[pdfparser] ordinary continuation stopped at restarted bibliography p${pg}`,
        );
        break;
      }
      if (
        (lines.length >= 3 &&
          (lastNum > 0 ? picksUp(lines) : unnumberedContinuation(lines))) ||
        singleContinuation(lines)
      ) {
        continuation.push(lines);
        // the next page must pick up where THIS page ends, not where the
        // heading page ended — double-spaced manuscripts split every page
        // into parts, so nothing but this step carries the count forward
        if (numberedBibliography) {
          lastNum = sequenceEnd(lines, lastNum);
        }
      } else if (continuation.length) {
        break; // the list ended on the previous page
      }
    }
    if (continuation.length) {
      // the carried-over stray lines from those pages are superseded by
      // the complete blocks (they were the running head / a fragment)
      const contPages = new Set(continuation.map((p) => p[0].pageNum));
      refPart = refPart.filter(
        (line) =>
          !contPages.has(line.pageNum) &&
          (ownershipBoundaryPage === null ||
            (line.pageNum ?? -1) < ownershipBoundaryPage),
      );
    }
    for (const p of continuation) {
      ztoolkit.log(
        `[pdfparser] appending continuation page p${p[0].pageNum} n=${p.length}`,
      );
      refPart = [...refPart, ...p];
    }
    // Earlier continuation pages can be recovered after a later page was
    // already carried into refPart. Preserve each page's existing line order.
    refPart.sort((a, b) => (a.pageNum ?? 0) - (b.pageNum ?? 0));
  }

  // A child-category recovery must stop at the next major study section.
  if (isGroupedStudyBibliography(refPart)) {
    const heights = refPart
      .map((line) => line.height)
      .filter((height) => height > 0)
      .sort((a, b) => a - b);
    const bodyHeight = heights[Math.floor(heights.length / 2)] ?? 0;
    const end = refPart.findIndex((line, index) => {
      if (
        !/^characteristicsofstudies$/i.test(line.text.replace(/\s+/g, "")) ||
        !(bodyHeight > 0 && line.height >= bodyHeight * 1.2)
      )
        return false;
      // Ignore smaller structural legends, but never skip an open author/title line.
      const previous = refPart
        .slice(0, index)
        .reverse()
        .find((prior) => prior.height >= bodyHeight * 0.85);
      if (!previous || !ENTRY_END.test(previous.text)) return false;
      // A title alone can also be an authorless publication. Confirm the
      // following study-table structure in the already-read page, even when
      // the bibliography block contains only its major heading.
      const following = (pageLines[line.pageNum ?? -1] ?? [])
        .filter(
          (next) =>
            next.y < line.y &&
            line.y - next.y <= 30 * bodyHeight &&
            Math.abs(pageLeft(next) - pageLeft(line)) <= 2 * bodyHeight,
        )
        .sort((a, b) => b.y - a.y)
        .slice(0, 32);
      const subheading = following.find((next) =>
        /^characteristicsof(?:included|excluded)studies(?:\[orderedbystudyid\])?$/i.test(
          next.text.replace(/\s+/g, ""),
        ),
      );
      if (!subheading) return false;
      const fields = following.filter(
        (next) =>
          next.y < subheading.y &&
          /^(?:methods|participants|interventions|outcomes|notes)$/i.test(
            next.text.trim(),
          ),
      );
      const alignedFields = fields.some(
        (first) =>
          new Set(
            fields
              .filter(
                (next) =>
                  Math.abs(pageLeft(next) - pageLeft(first)) <= bodyHeight,
              )
              .map((next) => next.text.trim().toLowerCase()),
          ).size >= 2,
      );
      if (!alignedFields) return false;
      return (
        (line.pageNum ?? 0) > (previous.pageNum ?? 0) ||
        (line.pageNum === previous.pageNum &&
          line.column === previous.column &&
          previous.y - line.y > 3 * bodyHeight)
      );
    });
    if (end >= 0) refPart = refPart.slice(0, end);
  }

  // Reuse pages already read for the failed region search. Do not cross a
  // manual page limit, reopen the document or retry an interrupted search.
  const recover = async () => {
    if (diagnostics?.status !== "not-found") return [];
    session.check("recovery");
    const source = Object.values(pageLines).flat();
    // Links are evidence here. Fewer than six labels are not enough anyway.
    if (source.filter((row) => numAtStart(row.text) > 0).length < 6) return [];
    await readLinks(source, pages, session);
    const groups = recoverNumbered(source.map(boundaryLine));
    if (!groups) return [];
    diagnostics.status = "partial";
    diagnostics.warnings.push("recovered-numbered-region");
    return {
      recovered: groups.map((indices) =>
        joinSpan(indices.map((i) => source[i])),
      ),
      count: groups.reduce((n, g) => n + g.length, 0),
    };
  };
  onProgress(getString("parser-analyze"), 95);
  if (!refPart.length) {
    // Without a heading the blocks compete: a list numbered from 1 first, by
    // the number of its labels, then the one with most rows like entries.
    if (!parts.length) {
      ztoolkit.log("[pdfparser] no text parts found");
      return recover();
    }
    const ranking = parts
      .map((block) => {
        const first = findNumberedStart(block, block.length);
        const numbered =
          first < 0
            ? 0
            : block.slice(first).filter((row) => numAtStart(row.text)).length;
        return { block, numbered, share: entryShare(block) };
      })
      .sort(
        (a, b) =>
          b.numbered - a.numbered ||
          b.share * b.block.length - a.share * a.block.length,
      );
    let foundFallback = false;
    for (const { block: rawPart, numbered, share } of ranking) {
      // Conference abstracts, posters and letters may contain isolated
      // reference-like lines. Keep the existing eligibility gate, but let a
      // higher-ranked junk block yield to the next candidate.
      if (numbered < 3 && (rawPart.length < 3 || share < 0.5)) continue;
      let candidate = rawPart;
      if (numbered >= 3) {
        const start = findNumberedStart(candidate, candidate.length);
        if (start > 0) candidate = candidate.slice(start);
      }
      // A numbered block is not automatically a bibliography: author
      // affiliation lists, statistics tables, search strategies and section
      // headings all number their lines too. Apply the established merged
      // entry gates once per candidate, in the established rank order.
      const probe = splitEntries(candidate.map((line) => ({ ...line })));
      const dated = probe.filter((entry) =>
        /\b(1[89]|20)\d{2}\b/.test(entry.text),
      ).length;
      const supported = probe.filter(({ text }) => {
        if (hasCitationEvidence(text)) return true;
        // AIP and other physical-science journals put the year after the
        // volume and comma-separated pages. In older AIP text layers %
        // can encode the range dash. A recognized author and venue still
        // have to corroborate this publication suffix.
        if (
          !/\b\d{1,4}\s*(?:\(\d{1,3}\)\s*)?,\s*[A-Za-z]?\d{1,7}(?:\s*[-–‒%]\s*\d{1,7})?\s*\(\s*(?:18|19|20)\d{2}\s*\)\s*\.?\s*$/.test(
            text,
          )
        )
          return false;
        const citation = numAtStart(text)
          ? compactLeadingDigits(text.trim()).replace(
              REFERENCE_NUMBER_PREFIX,
              "",
            )
          : text;
        const parsed = refTextToInfo(citation);
        return parsed.authors.length > 0 && !!parsed.primaryVenue;
      }).length;
      if (
        probe.length < 3 ||
        dated / probe.length < 0.5 ||
        supported / probe.length < 0.5
      ) {
        ztoolkit.log(
          `[pdfparser] fallback block lacks citation evidence (dated=${dated}/${probe.length}, supported=${supported}/${probe.length}) — trying next candidate`,
        );
        continue;
      }
      refPart = candidate;
      foundFallback = true;
      ztoolkit.log(
        `[pdfparser] no heading — fallback part p${refPart[0]?.pageNum} n=${refPart.length} numbered=${numbered}`,
      );
      break;
    }
    if (!foundFallback) {
      ztoolkit.log("[pdfparser] no heading and no valid reference-like block");
      return recover();
    }
  }
  return refPart;
}

function boundaryLine(line: TextRow) {
  return {
    text: line.text,
    x: pageLeft(line),
    y: line.y,
    height: line.height,
    width: line.width,
    page: line.pageNum!,
    column: line.column,
    url: line.url,
  };
}

function joinSpan(lines: TextRow[]) {
  const head = { ...lines[0], pageX: pageLeft(lines[0]) };
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    head.text = joinReferenceText(head.text, line.text, head.url, line.url);
    if (line.url) head.url = line.url;
  }
  return head;
}

/** Only the final selected layout is eligible for inference. Probes and
 * protected, explicitly structured bibliographies never invoke a reviewer. */
async function segmentRegion(
  region: Awaited<ReturnType<typeof findBibliography>>,
  options: PDFParseOptions,
  diagnostics: PDFParseDiagnostics,
  session: PDFReadSession,
): Promise<TextRow[]> {
  if (!Array.isArray(region)) {
    diagnostics.segmentation = {
      strategy: "recovered-numbering",
      sourceLineCount: region.count,
    };
    return region.recovered;
  }
  const refLines = region;
  if (!refLines.length) return [];
  if (refLines.some((line) => line.tagged)) {
    if (diagnostics.status === "not-found") diagnostics.status = "partial";
    diagnostics.warnings.push("tagged-reference-text");
  }
  const grouped = segmentGroupedStudyReferences(refLines);
  if (grouped) {
    diagnostics.segmentation = {
      strategy: "grouped-study",
      sourceLineCount: refLines.length,
      entries: grouped.entries,
      decisions: grouped.decisions,
      sourceLines: refLines.map((line, lineIndex) => ({
        lineIndex,
        page: line.pageNum!,
        column: line.column!,
        x: pageLeft(line),
        y: line.y,
      })),
    };
    return grouped.refs;
  }
  const summary: NonNullable<PDFParseDiagnostics["segmentation"]> = {
    strategy: "legacy-merge",
    sourceLineCount: refLines.length,
  };
  diagnostics.segmentation = summary;
  const layout = { starts: [] as number[], end: 0 };
  const merged = splitEntries(refLines, diagnostics, "final", layout);
  if (diagnostics.status !== "not-found") return merged;
  const end = marginStart(merged.map(boundaryLine));
  if (end < merged.length) {
    merged.length = end;
    diagnostics.warnings.push("excluded-repeated-margin");
    if (layout.end) {
      layout.end = layout.starts[end];
      layout.starts.length = end;
    }
  }
  if (!layout.end || layout.starts.some((i) => numAtStart(refLines[i].text)))
    return merged;

  const reviewer = options.review;
  const result = await refineBoundaries(
    refLines.slice(0, layout.end).map(boundaryLine),
    layout.starts,
    reviewer
      ? (windows) => {
          session.check("review");
          options.onProgress?.(getString("parser-review"), 97);
          return session.review((signal) =>
            reviewBatches(windows, signal, reviewer),
          );
        }
      : undefined,
  );
  if (result.failed) summary.reviewFailed = true;
  if (result.reviewed) summary.reviewed = result.reviewed;
  if (result.starts === layout.starts) return merged;
  diagnostics.status = "partial";
  diagnostics.warnings.push("check-inferred-boundaries");
  summary.strategy = "refined-layout";
  return result.starts.map((i, k) =>
    joinSpan(
      refLines
        .slice(i, result.starts[k + 1] ?? layout.end)
        .filter((_, j) => !result.ignored.has(i + j)),
    ),
  );
}

/* ------------------------------------------------------------------ */
/* public API                                                          */
/* ------------------------------------------------------------------ */

/**
 * Parse the bibliography of the PDF open in a Zotero reader.
 *
 * @param reader Zotero ReaderInstance (internals accessed defensively)
 * @param options.fromCurrentPage treat the current page as the last page
 *   (Ctrl+refresh for theses whose chapters end with their own bibliography)
 * @param options.onProgress progress callback, e.g. ("Read text 3/4", 45)
 * @returns parsed references; [] when nothing can be extracted (logged)
 */
async function parsePDFReferencesImpl(
  reader: any,
  options: PDFParseOptions,
  diagnostics: PDFParseDiagnostics,
): Promise<RefItem[]> {
  const session = new PDFReadSession(reader, options);
  const onProgress: ParseProgress = (...args) => {
    session.check("progress");
    options.onProgress?.(...args);
    session.check("progress");
  };
  const reads = new PageReads(session);
  try {
    const viewer = await getViewerApp(
      reader,
      !!options.fromCurrentPage,
      session,
    );
    if (!viewer) {
      if (diagnostics) diagnostics.status = "unavailable";
      ztoolkit.log("[pdfparser] PDFViewerApplication unavailable");
      return [];
    }
    const region = await findBibliography(
      viewer.app,
      !!options.fromCurrentPage,
      viewer.manualPage,
      onProgress,
      reads,
      diagnostics,
      session,
    );
    if (Array.isArray(region))
      await readLinks(region, viewer.app.pdfViewer._pages, session);
    session.check("segmentation");
    const merged = await segmentRegion(region, options, diagnostics, session);
    session.check("segmentation");
    if (!merged.length) return [];
    onProgress(getString("parser-done"), 100);
    ztoolkit.log(`[pdfparser] ${merged.length} references`);
    const references: RefItem[] = [];
    // Year-first citations can be numbered ("1. 2018. ..."). Keep the
    // general number detector strict around decimals/DOIs; allow stripping
    // this form only when the complete output independently proves 1..N.
    const yearFirstNumber = (text: string) =>
      Number(
        compactLeadingDigits(text.trim()).match(
          /^[[(]?(\d{1,3})(?:[\])][.．]?|[.)．])\s+(?=(?:1\d|20)\d{2}[.\s])/,
        )?.[1] ?? 0,
      );
    const sequentialNumbers =
      merged.length >= 3 &&
      merged.every(
        (line, i) =>
          (numAtStart(line.text) || yearFirstNumber(line.text)) === i + 1,
      );
    // In a list by name, a number that opens a single entry belongs to it:
    // "40 CFR 51", "3M Company".
    const numbered = merged.filter((line) => numAtStart(line.text) > 0);
    const byName = merged.length >= 8 && numbered.length * 4 <= merged.length;
    const labelOf = (text: string) =>
      byName && entryStyle(text) === "bare" ? 0 : numAtStart(text);
    for (let i = 0; i < merged.length; i++) {
      session.check("references");
      const line = merged[i];
      const raw = compactLeadingDigits(line.text.trim());
      // leading bibliography number: "(1)", "[12]", "12.", "1 " ...
      // ({1,3} so a leading year is never mistaken for a number)
      const label = labelOf(raw);
      const numMatch =
        label || !numAtStart(raw)
          ? raw.match(/^[^0-9a-zA-Z]?\s*(\d{1,3})\s*[^0-9a-zA-Z]/)
          : null;
      const text = (
        label > 0 || (sequentialNumbers && yearFirstNumber(raw) === i + 1)
          ? raw.replace(REFERENCE_NUMBER_PREFIX, "")
          : raw
      ).trim();
      const item: RefItem = {
        text,
        ...refTextToInfo(text),
        x: line.pageX,
        y: line.y + line.height,
        page: line.pageNum,
        number: numMatch ? Number(numMatch[1]) : i + 1,
      };
      // Keep the source link: merged text can contain a partial DOI or a
      // stray page-footer DOI, so its parsed field cannot veto the annotation.
      if (isHttpUrl(line.url)) item.url = line.url;
      references.push(item);
      if (diagnostics) {
        const printedNumber =
          label || (sequentialNumbers ? yearFirstNumber(raw) : 0);
        const sourceStart = {
          page: Number.isInteger(line.pageNum) ? line.pageNum! : null,
          x: Number.isFinite(line.pageX) ? line.pageX! : null,
          y: Number.isFinite(item.y) ? item.y! : null,
        };
        diagnostics.entries.push({
          ordinal: i + 1,
          printedNumber: printedNumber || null,
          displayNumber: item.number!,
          sourceStart,
        });
        if (Object.values(sourceStart).some((value) => value === null))
          diagnostics.warnings.push("missing-source-start-anchor");
      }
    }
    session.check("complete");
    return references;
  } catch (e) {
    ztoolkit.log("[pdfparser] parse failed", e);
    if (diagnostics) {
      diagnostics.status =
        e instanceof PDFReadInterrupted
          ? e.reason === "deadline"
            ? "limited"
            : "cancelled"
          : "error";
      diagnostics.entries = [];
      diagnostics.segmentation = undefined;
      diagnostics.warnings.push(
        e instanceof PDFReadInterrupted ? e.message : "parser-error",
      );
      if (e instanceof PDFReadInterrupted)
        diagnostics.interruption = { reason: e.reason, phase: e.phase };
    }
    return [];
  } finally {
    // Release unconsumed probes on every success, early return and failure.
    reads.clear();
    session.dispose();
  }
}

/** Observations about extraction, never a certificate of completeness. */
export interface PDFParseDiagnostics {
  status:
    | "extracted"
    | "not-found"
    | "unavailable"
    | "partial"
    | "ambiguous"
    | "limited"
    | "cancelled"
    | "error";
  interruption?: {
    reason: "deadline" | "cancelled" | "source-changed";
    phase: string;
  };
  /** Known text-budget loss; retainedText and the first omitted raw line make
   * the cut reviewable without asserting that the selected block is complete. */
  truncations?: {
    reason: "tail-character-budget";
    entryOrdinal: number;
    printedNumber: number | null;
    limit: number;
    retainedText: string;
    firstOmittedLine: {
      text: string;
      page: number | null;
      x: number;
      y: number;
    };
  }[];
  /** The existing parser does not establish complete source-line coverage. */
  completeness: "not-assessed";
  pageCount: number | null;
  searchEndPage: number | null;
  warnings: string[];
  entries: {
    ordinal: number;
    printedNumber: number | null;
    displayNumber: number;
    /** Start anchor only; not the full extent of a citation. */
    sourceStart: { page: number | null; x: number | null; y: number | null };
  }[];
  /** Attribution over selected, preprocessed lines, not raw glyph spans or
   * proof that the selector found every source bibliography line. */
  segmentation?: {
    strategy:
      | "legacy-merge"
      | "grouped-study"
      | "recovered-numbering"
      | "refined-layout";
    reviewed?: number;
    reviewFailed?: boolean;
    sourceLineCount: number;
    entries?: GroupedStudyEntry[];
    decisions?: GroupedStudyDecision[];
    sourceLines?: {
      lineIndex: number;
      page: number;
      column: number;
      x: number;
      y: number;
    }[];
  };
  numbering: {
    kind: "none" | "numbered" | "unnumbered" | "mixed";
    missing: number[];
    duplicates: number[];
    startsAtOne: boolean | null;
    consecutive: boolean | null;
  };
}

export interface PDFParseOptions extends PDFReadOptions {
  /** Only supplied for explicitly enabled, user-initiated fresh reads. */
  review?: BoundaryReviewer;
  fromCurrentPage?: boolean;
  onProgress?: ParseProgress;
  onDiagnostics?: (diagnostics: PDFParseDiagnostics) => void;
}

function diagnoseNumbering(
  entries: PDFParseDiagnostics["entries"],
): PDFParseDiagnostics["numbering"] {
  const printed = entries.flatMap((entry) =>
    entry.printedNumber === null ? [] : [entry.printedNumber],
  );
  const seen = new Set<number>(),
    duplicates = new Set<number>();
  for (const number of printed) {
    if (seen.has(number)) duplicates.add(number);
    seen.add(number);
  }
  const sorted = [...seen].sort((a, b) => a - b),
    missing: number[] = [];
  // numAtStart accepts at most three digits, bounding this gap enumeration.
  for (let i = 1; i < sorted.length; i++) {
    for (let n = sorted[i - 1] + 1; n < sorted[i] && n <= 999; n++)
      missing.push(n);
  }
  return {
    kind: !entries.length
      ? "none"
      : !printed.length
        ? "unnumbered"
        : printed.length === entries.length
          ? "numbered"
          : "mixed",
    missing,
    duplicates: [...duplicates],
    startsAtOne: printed.length ? printed[0] === 1 : null,
    consecutive: printed.length
      ? printed.every((n, i) => !i || n === printed[i - 1] + 1)
      : null,
  };
}

/** Backwards-compatible production route without the optional diagnostic report. */
export async function parsePDFReferences(
  reader: any,
  options: PDFParseOptions = {},
): Promise<RefItem[]> {
  return (await parsePDFReferencesDetailed(reader, options)).refs;
}

/** Explicit diagnostic route using the same parser and same reference output. */
export async function parsePDFReferencesDetailed(
  reader: any,
  options: PDFParseOptions = {},
): Promise<{ refs: RefItem[]; diagnostics: PDFParseDiagnostics }> {
  const diagnostics: PDFParseDiagnostics = {
    status: "not-found",
    completeness: "not-assessed",
    pageCount: null,
    searchEndPage: null,
    warnings: [],
    entries: [],
    numbering: diagnoseNumbering([]),
  };
  const refs = await parsePDFReferencesImpl(reader, options, diagnostics);
  if (refs.length && diagnostics.status === "not-found")
    diagnostics.status = "extracted";
  diagnostics.numbering = diagnoseNumbering(diagnostics.entries);
  if (diagnostics.numbering.missing.length)
    diagnostics.warnings.push("printed-number-gap");
  // If a second numbered citation still follows a DOI, even the final
  // entry can be incomplete without a visible gap. Never cache it as whole.
  if (
    diagnostics.status === "extracted" &&
    refs.some((r) => {
      const text = r.text || "";
      const end = text.match(/\b10\.\d{4,9}\/\S+\s+(?=[[(\d])/);
      if (!end) return false;
      const tail = text.slice(end.index! + end[0].length);
      return numAtStart(tail) && continuationEvidence(tail);
    })
  ) {
    diagnostics.status = "partial";
    diagnostics.warnings.push("possible-joined-references");
  }
  if (diagnostics.numbering.duplicates.length)
    diagnostics.warnings.push("duplicate-printed-number");
  if (diagnostics.numbering.startsAtOne === false)
    diagnostics.warnings.push("printed-sequence-not-from-one");
  if (diagnostics.numbering.consecutive === false)
    diagnostics.warnings.push("nonconsecutive-printed-sequence");
  if (diagnostics.numbering.kind === "mixed")
    diagnostics.warnings.push("mixed-numbering-evidence");
  diagnostics.warnings = [...new Set(diagnostics.warnings)];
  try {
    options.onDiagnostics?.(diagnostics);
  } catch (error) {
    ztoolkit.log("[pdfparser] diagnostics callback failed", error);
  }
  return { refs, diagnostics };
}
