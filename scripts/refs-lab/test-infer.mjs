// Compare fitted JS inference against frozen Python predictions, never labels.
// node test-infer.mjs LINES.json WEIGHTS.json PYTHON.json
import assert from "node:assert/strict";
import console from "node:console";
import { readFileSync } from "node:fs";
import process from "node:process";
import { json } from "node:stream/consumers";
import { infer, emissionScores } from "./infer.js";

function read(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}
const [docs, weights, { methods }] =
  process.argv.length === 5
    ? process.argv.slice(2).map(read)
    : await json(process.stdin);
const before = JSON.stringify(weights);
assert.throws(() => infer([], {}), /Incompatible/);
const maxError = { ml: 0, deep: 0 };
let count = 0;
for (const { id, lines } of docs) {
  const original = JSON.stringify(lines);
  const predictions = infer(lines, weights);
  for (const k of ["ml", "prob", "deep", "hybrid"]) {
    assert.deepEqual(
      predictions[k],
      methods[k][id].starts,
      k + " boundary disagreement",
    );
    count += lines.length;
  }
  for (const [k, scores] of Object.entries(emissionScores(lines, weights))) {
    assert.equal(scores.length, lines.length);
    const expected = methods[k][id].probs;
    for (let i = 1; i < scores.length; i++) {
      const error = Math.abs(1 / (1 + Math.exp(-scores[i])) - expected[i]);
      assert.ok(error < 1e-5, k + " emission probability disagreement");
      maxError[k] = Math.max(maxError[k], error);
    }
  }
  assert.equal(JSON.stringify(lines), original);
}
assert.equal(JSON.stringify(weights), before);
console.log(
  JSON.stringify({ documents: docs.length, decisions: count, maxError }),
);
