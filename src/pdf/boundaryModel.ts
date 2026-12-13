import { packedBoundaries } from "./boundaryWeights";

// PDF coordinates, in reading order within an already located bibliography.
// Only relative geometry and character patterns enter the model.
export interface BoundaryLine {
  text: string;
  x: number;
  y: number;
  page: number;
  height: number;
  width: number;
  column?: number;
}

const INPUT = 24,
  HIDDEN = 16,
  GATES = 3 * HIDDEN;

// Wire format from scripts/export-boundary-model.mjs. Zotero's plugin
// sandbox does not always expose atob. The fixed v1 block has no padding.
function unpack() {
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const data = new DataView(new ArrayBuffer((packedBoundaries.length * 3) / 4));
  let word = 0,
    bits = 0,
    offset = 0;
  for (const c of packedBoundaries) {
    const digit = alphabet.indexOf(c);
    if (digit < 0) throw new Error("Invalid boundary weights");
    word = (word << 6) | digit;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      data.setUint8(offset++, word >>> bits);
    }
  }

  // Scalers and transitions are float64, fitted coefficients are float32.
  offset = 0;
  const wide = (n: number) =>
    Array.from({ length: n }, () => {
      const x = data.getFloat64(offset, true);
      offset += 8;
      return x;
    });
  const vector = (n: number) => {
    const v = new Float32Array(n);
    for (let i = 0; i < n; i++, offset += 4)
      v[i] = data.getFloat32(offset, true);
    return v;
  };
  const scaler = () => ({ mean: wide(INPUT), scale: wide(INPUT) });
  const direction = () => ({
    wi: vector(GATES * INPUT),
    wh: vector(GATES * HIDDEN),
    bi: vector(GATES),
    bh: vector(GATES),
  });
  const weights = {
    transition: wide(4),
    ml: scaler(),
    deep: scaler(),
    coef: vector(INPUT),
    bias: vector(1)[0],
    directions: [direction(), direction()],
    head: vector(2 * HIDDEN),
    intercept: vector(1)[0],
  };
  if (offset !== data.byteLength)
    throw new Error("Invalid boundary weight size");
  return weights;
}

type Weights = ReturnType<typeof unpack>;
let cached: Weights | undefined;

const MARK =
  /^(?:\[\s*(\p{Nd}{1,4})\s*\]|\(\s*(\p{Nd}{1,4})\s*\)|(\p{Nd}{1,4})[.)、]|(\p{Nd}{1,4})\s+)(?=\s*[\p{L}\p{Nl}\p{No}]|\s*$)/u;
const AUTHOR =
  /^(?:[A-ZÀ-Þ][\p{L}\p{N}_’'-]+,?\s+(?:[A-Z]\.?){1,4}(?=[.,;\s]|$)|(?:[A-Z]\.\s*){1,3}[A-Z][a-z]+|[一-鿿]{2,6}[,，、])/u;
const YEAR = /(?<![\p{L}\p{N}_])(?:1[6-9]|20)\p{Nd}{2}[a-z]?(?![\p{L}\p{N}_])/u;
const END =
  /(?:\p{Nd}+\s*[-–—:]\s*[A-Za-z]?\p{Nd}+|10\.\p{Nd}{4,9}\/\S+|PMID:\s*\p{Nd}+|\(\p{Nd}{4}\))[.;。]?$/iu;

function features(lines: readonly BoundaryLine[]) {
  let previous = "",
    lastNumber: number | null = null,
    previousLength = 0;
  return lines.map((line, i) => {
    const text = line.text.normalize("NFKC").trim();
    let mark = MARK.exec(text);
    let number = mark ? Number(mark.slice(1).find(Boolean)) : null;
    if (
      mark &&
      number !== null &&
      number >= 1500 &&
      number <= 2199 &&
      (mark[3] || mark[4])
    ) {
      mark = null;
      number = null;
    }
    const body = mark ? text.slice(mark[0].length).trim() : text;
    const length = Math.log1p(Array.from(body).length);
    const prev = lines[i - 1] ?? line;
    const next = lines[i + 1] ?? line;
    const h = Math.max(0.1, Math.abs(line.height));
    const dy = (prev.y - line.y) / h;
    const jump = prev.page !== line.page || dy < -1;
    const dx = jump ? 0 : (line.x - prev.x) / h;
    const ahead =
      next.page !== line.page || next.y > line.y + h
        ? 0
        : (next.x - line.x) / h;

    const row = new Float32Array([
      length,
      Number(/^\p{Uppercase}/u.test(body)),
      Number(/^\p{Lowercase}/u.test(body)),
      Number(/^\p{Nd}/u.test(body)),
      Number(/^[一-鿿]/u.test(body)),
      Number(AUTHOR.test(body)),
      Number(YEAR.test(body)),
      Number(END.test(body)),
      Number(/[.。]$/.test(body)),
      Number(/[.。;]$/.test(previous)),
      Number(/[，,–-]$/.test(previous)),
      Number(END.test(previous)),
      previousLength,
      Number(Boolean(mark)),
      Number(Boolean(mark && (mark[1] || mark[2]))),
      Number(lastNumber !== null && number === lastNumber + 1),
      Number(jump),
      jump ? 0 : Math.min(6, dy),
      Math.max(-6, Math.min(6, dx)),
      Math.max(-6, Math.min(6, ahead)),
      Number(dx < -0.4),
      Number(ahead > 0.4),
      line.width / h,
      prev.width / h,
    ]);
    if (number) lastNumber = number;
    previous = body;
    previousLength = length;
    return row;
  });
}

function standardize(row: Float32Array, params: Weights["ml"]) {
  // sklearn transforms float32 in place, rounding after each operation.
  return row.map((x, k) => Math.fround(x - params.mean[k]) / params.scale[k]);
}

function dot(w: Float32Array, x: Float32Array, bias: number, row = 0) {
  let sum = bias;
  const start = row * x.length;
  for (let k = 0; k < x.length; k++) sum += w[start + k] * x[k];
  return sum;
}

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

function gru(rows: Float32Array[], weights: Weights) {
  const scores = new Float64Array(rows.length).fill(weights.intercept);
  // PyTorch gate order is reset, update, new. Each direction contributes
  // half of the linear head, aligned to the original line indices.
  for (const [reverse, { wi, wh, bi, bh }] of weights.directions.entries()) {
    const hidden = new Float32Array(HIDDEN);
    const input = new Float32Array(GATES),
      recurrent = new Float32Array(GATES);
    for (let t = 0; t < rows.length; t++) {
      const i = reverse ? rows.length - t - 1 : t;
      for (let j = 0; j < GATES; j++) {
        input[j] = dot(wi, rows[i], bi[j], j);
        recurrent[j] = dot(wh, hidden, bh[j], j);
      }
      for (let j = 0; j < HIDDEN; j++) {
        const r = sigmoid(input[j] + recurrent[j]);
        const z = sigmoid(input[j + HIDDEN] + recurrent[j + HIDDEN]);
        const n = Math.tanh(
          input[j + 2 * HIDDEN] + r * recurrent[j + 2 * HIDDEN],
        );
        hidden[j] = n + z * (hidden[j] - n);
        scores[i] += hidden[j] * weights.head[j + reverse * HIDDEN];
      }
    }
  }
  return scores;
}

function starts(scores: ArrayLike<number>) {
  const result = [];
  for (let i = 0; i < scores.length; i++)
    if (!i || scores[i] >= 0) result.push(i);
  return result;
}

function viterbi(scores: ArrayLike<number>, [ii, ib, bi, bb]: number[]) {
  if (scores.length < 2) return starts(scores);
  const back = new Uint8Array(2 * scores.length);
  let v = scores[1] + bb - bi;
  for (let t = 2; t < scores.length; t++) {
    back[2 * t] = Number(v + bi > ii);
    back[2 * t + 1] = Number(v + bb > ib);
    v = scores[t] + Math.max(ib, v + bb) - Math.max(ii, v + bi);
  }
  const result = [];
  let state = Number(v >= 0);
  for (let t = scores.length - 1; t >= 1; t--) {
    if (state) result.push(t);
    state = back[2 * t + state];
  }
  result.push(0);
  return result.reverse();
}

/** Zero-based starts. Line zero is fixed for any non-empty input. */
export function inferBoundaries(lines: readonly BoundaryLine[]) {
  if (lines.length < 2) {
    const first = lines.length ? [0] : [];
    return {
      ml: first,
      prob: [...first],
      deep: [...first],
      hybrid: [...first],
    };
  }
  const w = (cached ??= unpack());
  const rows = features(lines);
  const ml = rows.map((x) => dot(w.coef, standardize(x, w.ml), w.bias));
  const deep = gru(
    rows.map((x) => standardize(x, w.deep)),
    w,
  );
  return {
    ml: starts(ml),
    prob: viterbi(ml, w.transition),
    deep: starts(deep),
    hybrid: viterbi(deep, w.transition),
  };
}
