// Portable, local inference for the four full-feature arms in models.py.
// Only the input lines and fitted parameters are used. B is forced at line 0.
const MARK =
  /^(?:\[\s*(\p{Nd}{1,4})\s*\]|\(\s*(\p{Nd}{1,4})\s*\)|(\p{Nd}{1,4})[.)、]|(\p{Nd}{1,4})\s+)(?=\s*[\p{L}\p{Nl}\p{No}]|\s*$)/u;
const AUTHOR =
  /^(?:[A-ZÀ-Þ][\p{L}\p{N}_’'-]+,?\s+(?:[A-Z]\.?){1,4}(?=[.,;\s]|$)|(?:[A-Z]\.\s*){1,3}[A-Z][a-z]+|[一-鿿]{2,6}[,，、])/u;
const YEAR = /(?<![\p{L}\p{N}_])(?:1[6-9]|20)\p{Nd}{2}[a-z]?(?![\p{L}\p{N}_])/u;
const END =
  /(?:\p{Nd}+\s*[-–—:]\s*[A-Za-z]?\p{Nd}+|10\.\p{Nd}{4,9}\/\S+|PMID:\s*\p{Nd}+|\(\p{Nd}{4}\))[.;。]?$/iu;

function features(lines) {
  let previous = "",
    lastNumber = null,
    previousLength = 0;
  return lines.map((line, i) => {
    const text = line.text.normalize("NFKC").trim();
    let mark = MARK.exec(text);
    let number = mark ? Number(mark.slice(1).find(Boolean)) : null;
    if (number >= 1500 && number <= 2199 && (mark[3] || mark[4])) {
      number = mark = null;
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
      /^\p{Uppercase}/u.test(body),
      /^\p{Lowercase}/u.test(body),
      /^\p{Nd}/u.test(body),
      /^[一-鿿]/u.test(body),
      AUTHOR.test(body),
      YEAR.test(body),
      END.test(body),
      /[.。]$/.test(body),
      /[.。;]$/.test(previous),
      /[，,–-]$/.test(previous),
      END.test(previous),
      previousLength,
      !!mark,
      !!(mark && (mark[1] || mark[2])),
      lastNumber !== null && number === lastNumber + 1,
      jump,
      jump ? 0 : Math.min(6, dy),
      Math.max(-6, Math.min(6, dx)),
      Math.max(-6, Math.min(6, ahead)),
      dx < -0.4,
      ahead > 0.4,
      line.width / h,
      prev.width / h,
    ]);
    if (number) lastNumber = number;
    previous = body;
    previousLength = length;
    return row;
  });
}

function standardize(row, params) {
  // sklearn transforms float32 in place, rounding after each operation.
  return row.map((x, k) => Math.fround(x - params.mean[k]) / params.scale[k]);
}

function dot(w, x, b) {
  let result = b;
  for (let k = 0; k < x.length; k++) result += w[k] * x[k];
  return result;
}

const sigmoid = (x) => 1 / (1 + Math.exp(-x));

function gru(rows, state) {
  const head = state["head.weight"][0];
  const size = head.length / 2;
  const scores = new Float64Array(rows.length).fill(state["head.bias"][0]);
  // PyTorch gate order: reset, update, new. Reverse outputs stay aligned to
  // original line indices, then both halves of the linear head are summed.
  for (const reverse of [false, true]) {
    const suffix = reverse ? "_reverse" : "";
    const wi = state["gru.weight_ih_l0" + suffix];
    const wh = state["gru.weight_hh_l0" + suffix];
    const bi = state["gru.bias_ih_l0" + suffix];
    const bh = state["gru.bias_hh_l0" + suffix];
    let hidden = new Float32Array(size),
      next = new Float32Array(size);
    const input = new Float32Array(3 * size),
      recurrent = new Float32Array(3 * size);
    for (let t = 0; t < rows.length; t++) {
      const i = reverse ? rows.length - t - 1 : t;
      for (let j = 0; j < 3 * size; j++) {
        input[j] = dot(wi[j], rows[i], bi[j]);
        recurrent[j] = dot(wh[j], hidden, bh[j]);
      }
      for (let j = 0; j < size; j++) {
        const r = sigmoid(input[j] + recurrent[j]);
        const z = sigmoid(input[j + size] + recurrent[j + size]);
        const n = Math.tanh(input[j + 2 * size] + r * recurrent[j + 2 * size]);
        next[j] = n + z * (hidden[j] - n);
        scores[i] += next[j] * head[j + (reverse ? size : 0)];
      }
      [hidden, next] = [next, hidden];
    }
  }
  return scores;
}

function starts(scores) {
  const result = [];
  for (let i = 0; i < scores.length; i++)
    if (!i || scores[i] >= 0) result.push(i);
  return result;
}

function viterbi(scores, [[ii, ib], [bi, bb]]) {
  if (scores.length < 2) return starts(scores);
  const back = new Uint8Array(2 * scores.length);
  let v = scores[1] + bb - bi;
  for (let t = 2; t < scores.length; t++) {
    back[2 * t] = v + bi > ii;
    back[2 * t + 1] = v + bb > ib;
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

// Expose unthresholded scores for cross-runtime numerical checks.
export function emissionScores(lines, weights) {
  if (weights.format !== "refs-boundaries-v1")
    throw new Error("Incompatible boundary weights");
  const rows = features(lines);
  const { ml, deep } = weights;
  return {
    ml: rows.map((x) => dot(ml.coef, standardize(x, ml), ml.bias)),
    deep: gru(
      rows.map((x) => standardize(x, deep)),
      deep.state,
    ),
  };
}

export function infer(lines, weights) {
  const { ml, deep } = emissionScores(lines, weights);
  return {
    ml: starts(ml),
    prob: viterbi(ml, weights.transition),
    deep: starts(deep),
    hybrid: viterbi(deep, weights.transition),
  };
}
