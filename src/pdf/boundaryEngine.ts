import { excludedRows, layoutCandidates } from "./boundaryLayout";
import { inferBoundaries, type BoundaryLine } from "./boundaryModel";
import { reviewWindow } from "./reviewShape";
export { reviewWindow };

type Line = BoundaryLine & { url?: string };
type Label = "B" | "I" | "U";
export type BoundaryReviewer = (
  windows: readonly string[],
  signal: AbortSignal,
) => Promise<readonly Label[]>;

const BATCH_SIZE = 20;

// Each refresh shares one deadline and one cancellation signal. Never apply
// half of a response when the other batch fails or has missing labels.
export async function reviewBatches(
  windows: readonly string[],
  signal: AbortSignal,
  review: BoundaryReviewer,
) {
  if (!windows.length || windows.length > 2 * BATCH_SIZE || signal.aborted)
    return;
  const batches = [windows.slice(0, BATCH_SIZE)];
  if (windows.length > BATCH_SIZE) batches.push(windows.slice(BATCH_SIZE));
  const result = await Promise.all(
    batches.map((batch) => review(batch, signal)),
  );
  if (result.every((labels, i) => labels.length === batches[i].length))
    return result.flat();
}

const PUBLICATION = /\b(?:19|20)\d{2}\b|\b10\.\d{4,9}\/|\bPMID\s*:?\s*\d+/i;
const NUMBER = /^\s*(?:\[(\d{1,3})\]|(\d{1,3})[.)])\s*(?=\p{L})/u;
const DOI = /\b10\.\d{4,9}\/\S+/gi;
const PMID = /\bPMID\s*:?\s*(\d{6,9})\b/gi;
const PAGES =
  /\b(?:19|20)\d{2}(?:\s+[A-Z][a-z]{2})?\s*[).,;]\s*\d{1,4}(?:\s*\([^)]{1,15}\))?\s*:\s*[a-z]?\d+/i;

// Author-date entries often print the volume and range on the next
// line. A book may instead end with the place, publisher and year.
const AUTHOR_DATE = /\((?:19|20)\d{2}\)\./;
const IMPRINT = /\p{L}:\s*\p{L}[^:;]{1,60};\s*(?:19|20)\d{2}\.\s*$/u;

function usable(lines: readonly Line[]) {
  let size = 0;
  return (
    lines.length <= 3000 &&
    lines.every(
      (l) =>
        l.text.length <= 4096 &&
        (size += l.text.length) <= 1_000_000 &&
        Number.isInteger(l.page) &&
        l.height > 0 &&
        l.width >= 0 &&
        [l.x, l.y, l.height, l.width].every(Number.isFinite),
    )
  );
}

// Apply a candidate split/merge only if it produces plausible citations and
// preserves independent identifiers. A service can vote only on an existing
// line index. It cannot return replacement text, metadata or coordinates.
function evidence(lines: readonly Line[], start: number, end: number) {
  const span = lines.slice(start, end);
  const text = span.map((l) => l.text).join(" ");
  const doi = new Set(text.toLowerCase().match(DOI));
  const pmid = new Set(Array.from(text.matchAll(PMID), (m) => m[1]));
  const links = new Set(span.map((l) => l.url).filter(Boolean));
  const valid =
    doi.size <= 1 &&
    pmid.size <= 1 &&
    links.size <= 1 &&
    text.length >= 24 &&
    PUBLICATION.test(text);
  return {
    valid,
    doi: doi.values().next().value,
    pmid: pmid.values().next().value,
    complete:
      doi.size > 0 ||
      pmid.size > 0 ||
      PAGES.test(text) ||
      (AUTHOR_DATE.test(text) &&
        /\b\d{1,4}\s*,\s*\d+[-–]\d+\.?\s*$/.test(text)) ||
      IMPRINT.test(text),
  };
}

// Treat adjacent disputes as one interval. A single mistaken cut can shift
// both of its neighbours. Independent edits would depend on traversal order.
function assess(
  lines: readonly Line[],
  from: number,
  to: number,
  current: number[],
  proposed: number[],
) {
  const span = (cuts: number[]) =>
    [from, ...cuts].map((start, k) => evidence(lines, start, cuts[k] ?? to));
  const next = span(proposed);
  if (!next.every((s) => s.valid)) return;
  for (const key of ["doi", "pmid"] as const) {
    const ids = next.map((s) => s[key]).filter(Boolean);
    if (new Set(ids).size !== ids.length) return;
  }
  if (
    current.length > proposed.length &&
    span(current).filter((s) => s.valid).length > next.length
  )
    return;
  return next.every((s) => s.complete) ? "strong" : "possible";
}

// Reject a split on either side of a fragment. Recheck the remaining
// partition as a whole so duplicate identifiers can never be split apart.
function validInsertions(
  lines: readonly Line[],
  from: number,
  to: number,
  proposed: number[],
) {
  if (proposed.length < 2)
    return assess(lines, from, to, [], proposed) ? proposed : [];
  const spans = [from, ...proposed].map(
    (i, k) => evidence(lines, i, proposed[k] ?? to).valid,
  );
  const safe = proposed.filter((_, k) => spans[k] && spans[k + 1]);
  return safe.length && assess(lines, from, to, [], safe) ? safe : [];
}

type Review = (windows: string[]) => Promise<readonly Label[] | undefined>;

export async function refineBoundaries(
  lines: readonly Line[],
  rule: number[],
  review?: Review,
  predict = inferBoundaries,
) {
  const out = {
    starts: rule,
    reviewed: 0,
    failed: false,
    ignored: new Set<number>(),
  };
  if (
    lines.length < 3 ||
    rule[0] !== 0 ||
    !usable(lines) ||
    rule.some((i, k) => !lines[i] || (k > 0 && i <= rule[k - 1])) ||
    lines.some((l) => NUMBER.test(l.text))
  )
    return out;
  // Filter before both inference and encoding. Return original offsets to
  // the parser so the selected PDF coordinates stay stable.
  out.ignored = excludedRows(lines);
  if (out.ignored.size) {
    const source = lines.map((_, i) => i).filter((i) => !out.ignored.has(i));
    const old = new Set(rule);
    const kept = source.flatMap((i, k) => (old.has(i) ? [k] : []));
    const clean = await resolveLayout(
      source.map((i) => lines[i]),
      kept,
      review,
      predict,
    );
    return {
      ...clean,
      starts: clean.starts.map((i) => source[i]),
      ignored: out.ignored,
    };
  }
  return {
    ...(await resolveLayout(lines, rule, review, predict)),
    ignored: out.ignored,
  };
}

async function resolveLayout(
  lines: readonly Line[],
  rule: number[],
  review: Review | undefined,
  predict: typeof inferBoundaries,
) {
  const out = { starts: rule, reviewed: 0, failed: false };
  const { ml, prob, deep, hybrid } = predict(lines);
  const cuts = new Set(rule);
  const neural = new Set(deep);
  const votes = [ml, prob, hybrid].map((indices) => new Set(indices));
  // A paragraph gap and both linear predictions support the original
  // start, even when the recurrent model joins it to the previous entry.
  for (const i of rule) {
    if (
      i &&
      lines[i - 1].page === lines[i].page &&
      lines[i - 1].y - lines[i].y > 3 * lines[i].height &&
      votes[0].has(i) &&
      votes[1].has(i)
    )
      neural.add(i);
  }
  const apply = (change: number[], next: number[]) => {
    for (const i of change) cuts.delete(i);
    for (const i of next) cuts.add(i);
  };
  // Confirm repeated citation endings independently of the neural vote.
  // Existing starts bound each check. A weak neighbouring entry cannot
  // invalidate the next run of well-formed citations.
  const { strong, uncertain } = layoutCandidates(lines, cuts, neural);
  const hints = new Set(uncertain);
  let cursor = 0;
  for (let k = 0; k < rule.length && cursor < strong.length; k++) {
    const stop = rule[k + 1] ?? lines.length;
    const first = cursor;
    while (cursor < strong.length && strong[cursor] < stop) cursor++;
    if (first === cursor) continue;
    const additions = strong.slice(first, cursor);
    for (const i of validInsertions(lines, rule[k], stop, additions)) {
      cuts.add(i);
      neural.add(i);
    }
    for (const i of additions) if (!neural.has(i)) hints.add(i);
  }
  // Complete local inference first. A review-only hint must not veto a
  // unanimous correction, even when the service times out or abstains.
  let from = 0,
    indices: number[] = [];
  for (let i = 1; i <= lines.length; i++) {
    if (i < lines.length && !(cuts.has(i) && neural.has(i))) {
      if (cuts.has(i) || neural.has(i)) indices.push(i);
      continue;
    }
    if (indices.length) {
      const old = indices.filter((j) => cuts.has(j));
      const next = indices.filter((j) => neural.has(j));
      const unanimous = indices.every((j) =>
        votes.every((v) => v.has(j) === neural.has(j)),
      );
      if (unanimous && assess(lines, from, i, old, next) === "strong")
        apply(indices, next);
      else if (review) for (const j of indices) hints.add(j);
      indices = [];
    }
    from = i;
  }
  if (review && hints.size) {
    const result = await reviewUncertain(lines, cuts, hints, review, apply);
    out.reviewed = result.reviewed;
    out.failed = result.failed;
  }
  if (cuts.size !== rule.length || rule.some((i) => !cuts.has(i))) {
    out.starts = [];
    for (let i = 0; i < lines.length; i++) if (cuts.has(i)) out.starts.push(i);
  }
  return out;
}

// Confirmed starts isolate review groups. Never split a displaced pair
// to fit the batch limit or apply a partial response after a failure.
async function reviewUncertain(
  lines: readonly Line[],
  cuts: Set<number>,
  hints: Set<number>,
  review: Review,
  apply: (change: number[], next: number[]) => void,
) {
  const pending: number[] = [];
  const groups: { from: number; to: number; indices: number[] }[] = [];
  let from = 0,
    indices: number[] = [];
  for (let i = 1; i <= lines.length; i++) {
    if (hints.has(i)) {
      indices.push(i);
      continue;
    }
    if (i < lines.length && !cuts.has(i)) continue;
    if (indices.length && pending.length + indices.length <= 2 * BATCH_SIZE) {
      const j = indices[0];
      const eligible =
        indices.length > 1 ||
        (cuts.has(j)
          ? assess(lines, from, i, [j], [])
          : assess(lines, from, i, [], [j]));
      if (eligible) {
        groups.push({ from, to: i, indices });
        pending.push(...indices);
      }
    }
    indices = [];
    from = i;
  }
  if (!pending.length) return { reviewed: 0, failed: false };
  const labels = await review(pending.map((i) => reviewWindow(lines, i)));
  if (
    !labels ||
    labels.length !== pending.length ||
    !labels.every((l) => l === "B" || l === "I" || l === "U")
  )
    return { reviewed: 0, failed: true };
  let k = 0;
  for (const { from, to, indices } of groups) {
    const answers = labels.slice(k, k + indices.length);
    k += indices.length;
    // A confirmed or undecided existing start separates independent
    // corrections. Within a displaced pair, abstention vetoes deletion.
    let first = 0,
      left = from;
    for (let j = 0; j <= indices.length; j++) {
      if (j < indices.length && (!cuts.has(indices[j]) || answers[j] === "I"))
        continue;
      const right = indices[j] ?? to;
      if (j > first) {
        const part = indices.slice(first, j);
        const keep = answers.slice(first, j).includes("U");
        const current = part.filter((i) => cuts.has(i));
        const next = part.filter(
          (i, k) => answers[first + k] === "B" || (keep && cuts.has(i)),
        );
        if (!current.length && next.length)
          apply(part, validInsertions(lines, left, right, next));
        else if (assess(lines, left, right, current, next)) apply(part, next);
      }
      left = right;
      first = j + 1;
    }
  }
  return { reviewed: pending.length, failed: false };
}

// A repeated stamp must be disjoint from every entry on the same page.
// Never delete a solitary row, an interior occurrence or an annotated link.
export function marginStart(lines: readonly Line[]) {
  const n = lines.length,
    tail = lines[n - 1];
  if (
    n < 7 ||
    !tail.text.trim() ||
    tail.text.length > 48 ||
    /[\d@:/]/.test(tail.text)
  )
    return n;
  let i = n;
  while (i > 0) {
    const l = lines[i - 1];
    if (
      l.url ||
      l.page !== tail.page ||
      Math.round(l.x) !== Math.round(tail.x) ||
      l.text.trim() !== tail.text.trim()
    )
      break;
    i--;
  }
  if (n - i < 3 || Math.abs(lines[i].y - tail.y) <= 100) return n;
  const body = lines.slice(0, i).filter((l) => l.page === tail.page);
  return body.length >= 4 && body.every((l) => l.x > tail.x + 48) ? i : n;
}

// Last resort for an unlocated bibliography. Only keep physically contiguous
// rows within each anchor's column. A second viable list means abstention.
export function recoverNumbered(
  lines: readonly Line[],
  predict = inferBoundaries,
) {
  const runs: number[][] = [];
  let run: number[] | undefined;
  for (const [i, line] of lines.entries()) {
    const m = line.text.match(NUMBER);
    if (!m) continue;
    const n = Number(m[1] ?? m[2]);
    if (n === 1) {
      run = [i];
      runs.push(run);
    } else if (run) {
      const last = run[run.length - 1],
        gap = line.page - lines[last].page;
      if (n !== run.length + 1 || i - last > 16 || gap < 0 || gap > 1)
        run = undefined;
      else run.push(i);
    }
  }
  const strong = runs.filter((r) => r.length >= 6);
  if (strong.length !== 1) return;
  const starts = strong[0];
  const rows: Line[] = [],
    offsets: number[] = [];
  let publications = 0;
  const groups = starts.map((start, k) => {
    const head = lines[start],
      group = [start];
    const end = Math.min(starts[k + 1] ?? lines.length, start + 16);
    for (let i = start + 1; i < end; i++) {
      const l = lines[i];
      if (
        l.page !== head.page ||
        l.column !== head.column ||
        Math.abs(l.y - lines[i - 1].y) > 2 * head.height ||
        NUMBER.test(l.text)
      )
        break;
      group.push(i);
    }
    offsets.push(rows.length);
    const span = group.map((i) => lines[i]);
    if (PUBLICATION.test(span.map((l) => l.text).join(" "))) publications++;
    rows.push(...span);
    return group;
  });
  if (publications < 0.6 * starts.length || !usable(rows)) return;
  const model = predict(rows);
  const prob = new Set(model.prob),
    hybrid = new Set(model.hybrid);
  const support = offsets.slice(1).filter((i) => prob.has(i) && hybrid.has(i));
  if (support.length >= 0.75 * (starts.length - 1)) return groups;
}
