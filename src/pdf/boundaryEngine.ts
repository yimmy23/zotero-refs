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
  /\b(?:19|20)\d{2}\s*[).,;]\s*\d{1,4}(?:\s*\([^)]{1,15}\))?\s*:\s*[a-z]?\d+/i;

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
    complete: doi.size > 0 || pmid.size > 0 || PAGES.test(text),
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
  if (span(current).filter((s) => s.valid).length > next.length) return;
  return next.every((s) => s.complete) ? "strong" : "possible";
}

export async function refineBoundaries(
  lines: readonly Line[],
  rule: number[],
  review?: (windows: string[]) => Promise<readonly Label[] | undefined>,
  predict = inferBoundaries,
) {
  const out = { starts: rule, reviewed: 0, failed: false };
  if (
    lines.length < 3 ||
    rule[0] !== 0 ||
    !usable(lines) ||
    rule.some((i, k) => !lines[i] || (k > 0 && i <= rule[k - 1])) ||
    lines.some((l) => NUMBER.test(l.text))
  )
    return out;
  const { ml, prob, deep, hybrid } = predict(lines);
  const cuts = new Set(rule);
  const neural = new Set(deep);
  const votes = [ml, prob, hybrid].map((indices) => new Set(indices));
  const pending: number[] = [];
  const groups: {
    from: number;
    to: number;
    old: number[];
    indices: number[];
  }[] = [];
  let from = 0,
    indices: number[] = [];
  const apply = (change: number[], next: number[]) => {
    for (const i of change) cuts.delete(i);
    for (const i of next) cuts.add(i);
  };
  // Common starts are immutable anchors. Process each disagreement only once.
  for (let i = 1; i <= lines.length; i++) {
    if (i < lines.length && !(cuts.has(i) && neural.has(i))) {
      if (cuts.has(i) || neural.has(i)) indices.push(i);
      continue;
    }
    if (indices.length) {
      const old = indices.filter((j) => cuts.has(j)),
        next = indices.filter((j) => neural.has(j));
      const unanimous = indices.every((j) =>
        votes.every((v) => v.has(j) === neural.has(j)),
      );
      const score =
        unanimous || (review && indices.length === 1)
          ? assess(lines, from, i, old, next)
          : undefined;
      if (unanimous && score === "strong") apply(indices, next);
      else if (
        review &&
        (score || indices.length > 1) &&
        pending.length + indices.length <= 2 * BATCH_SIZE
      ) {
        groups.push({ from, to: i, old, indices });
        pending.push(...indices);
      }
      indices = [];
    }
    from = i;
  }
  if (review && pending.length) {
    const labels = await review(pending.map((i) => reviewWindow(lines, i)));
    if (
      !labels ||
      labels.length !== pending.length ||
      !labels.every((l) => l === "B" || l === "I" || l === "U")
    ) {
      out.failed = true;
    } else {
      out.reviewed = pending.length;
      let k = 0;
      for (const { from, to, old, indices } of groups) {
        const answers = labels.slice(k, k + indices.length);
        k += indices.length;
        // An abstention inside a displaced boundary cannot authorize
        // deleting the old start without confirming its replacement.
        const keepExisting = answers.includes("U");
        const next = indices.filter(
          (j, i) => answers[i] === "B" || (keepExisting && cuts.has(j)),
        );
        if (assess(lines, from, to, old, next)) apply(indices, next);
      }
    }
  }
  if (cuts.size !== rule.length || rule.some((i) => !cuts.has(i))) {
    out.starts = [];
    for (let i = 0; i < lines.length; i++) if (cuts.has(i)) out.starts.push(i);
  }
  return out;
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
