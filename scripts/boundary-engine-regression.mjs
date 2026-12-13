import assert from "node:assert/strict";
import console from "node:console";
import { boundaries } from "./load-boundaries.mjs";
const { refineBoundaries, reviewWindow, recoverNumbered, marginStart } =
  boundaries;
const line = (text, i) => ({
  text,
  x: 60,
  y: 600 - i * 12,
  width: 250,
  height: 10,
  page: 2,
  column: 0,
});
const lines = Array.from({ length: 6 }, (_, i) => [
  line("Redding A, Bell K. Secret study.", i * 2),
  { ...line("Journal 2020;12:345. doi:10.1234/private" + i, i * 2 + 1), x: 72 },
]).flat();
const correct = [0, 2, 4, 6, 8, 10],
  glued = [0, 4, 6, 8, 10];
const predict = () => ({
  ml: correct,
  prob: correct,
  deep: correct,
  hybrid: correct,
});
const fail = () => assert.fail("protected boundary was reconsidered");
const numbered = lines.map((l, i) =>
  i % 2 ? l : { ...l, text: "[" + (1 + i / 2) + "] " + l.text },
);
const complete = lines.map((l) => ({ ...l, text: l.text.split(" doi")[0] }));
assert.deepEqual(
  (await refineBoundaries(complete, glued, fail, predict)).starts,
  correct,
);
const plain = complete.map((l) => ({
  ...l,
  text: l.text.replace(";12:345", ""),
}));
const before = JSON.stringify(lines);
assert.deepEqual(
  (await refineBoundaries(numbered, correct, fail, fail)).starts,
  correct,
);
assert.deepEqual(
  (await refineBoundaries(lines, glued, fail, predict)).starts,
  correct,
);
assert.deepEqual(
  (await refineBoundaries(plain, glued, undefined, predict)).starts,
  glued,
);
const approve = async (windows) => {
  assert.deepEqual(windows, [reviewWindow(plain, 2)]);
  assert.equal(
    windows[0],
    "(0,X,100,NA,NA.Nl.) (12,12,100,NY.) *(0,12,100,NA,NA.Nl.) (12,12,100,NY.) (0,12,100,NA,NA.Nl.)",
  );
  return ["B"];
};
assert.deepEqual(
  (await refineBoundaries(plain, glued, approve, predict)).starts,
  correct,
);
assert.deepEqual(
  (await refineBoundaries(plain, glued, async () => ["U"], predict)).starts,
  glued,
);
for (const result of [undefined, [], ["B", "I"], ["maybe"]]) {
  const out = await refineBoundaries(plain, glued, async () => result, predict);
  assert.equal(out.failed, true);
  assert.deepEqual(out.starts, glued);
}
const split = [0, 1, 2, 4, 6, 8, 10];
assert.deepEqual(
  (await refineBoundaries(plain, split, async () => ["I"], predict)).starts,
  correct,
);
const wrong = () => ({ ...predict(), deep: glued });
assert.deepEqual(
  (await refineBoundaries(lines, correct, async () => ["I"], wrong)).starts,
  correct,
);
assert.deepEqual(
  (await refineBoundaries(plain, correct, async () => ["I"], wrong)).starts,
  correct,
);
assert.doesNotMatch(reviewWindow(lines, 2), /private|Redding|Secret|1234/);
assert.match(reviewWindow(numbered, 2), /\*\(0,12,100,!NA/);
assert.equal(JSON.stringify(lines), before);
const recovered = recoverNumbered(numbered, predict);
assert.deepEqual(
  recovered.map((c) => c[0]),
  correct,
);
assert.deepEqual(
  recovered.flat(),
  lines.map((_, i) => i),
);
assert.equal(recoverNumbered([...numbered, ...numbered], fail), undefined);
assert.equal(recoverNumbered(numbered.slice(2), fail), undefined);
assert.equal(
  recoverNumbered(
    numbered.map((l) => ({ ...l, text: l.text.replace(/\d{4}/g, "") })),
    predict,
  ),
  undefined,
);
assert.equal(
  recoverNumbered(numbered, () => ({ prob: [0], hybrid: [0] })),
  undefined,
);
const stamp = [0, 1, 2].map((i) => ({ ...line("COPY", i * 10), x: 5 }));
assert.equal(marginStart([...lines, ...stamp]), lines.length);
assert.equal(marginStart([...lines, ...stamp.slice(1)]), lines.length + 2);
assert.equal(
  marginStart([
    ...lines,
    ...stamp.map((l) => ({ ...l, url: "https://example.org" })),
  ]),
  lines.length + 3,
);
const controller = new globalThis.AbortController();
const batches = [];
const send = async (w, signal) => {
  assert.equal(signal, controller.signal);
  batches.push(w.length);
  return w.map(() => "U");
};
assert.equal(
  (await boundaries.reviewBatches(Array(22).fill("x"), controller.signal, send))
    .length,
  22,
);
assert.deepEqual(batches, [20, 2]);
assert.equal(
  await boundaries.reviewBatches(Array(41).fill("x"), controller.signal, fail),
  undefined,
);
assert.equal(
  await boundaries.reviewBatches(
    Array(22).fill("x"),
    controller.signal,
    async () => ["B"],
  ),
  undefined,
);
controller.abort();
assert.equal(
  await boundaries.reviewBatches(["x"], controller.signal, fail),
  undefined,
);
// Adjacent disputes represent a displaced cut, not two independent edits.
const shifted = [0, 1, 4, 6, 8, 10];
assert.deepEqual(
  (await refineBoundaries(plain, shifted, async () => ["I", "B"], predict))
    .starts,
  correct,
);
assert.deepEqual(
  (await refineBoundaries(plain, shifted, async () => ["I", "U"], predict))
    .starts,
  shifted,
);
const repeated = plain.map((l, k) =>
  k % 2 ? { ...l, text: l.text + " PMID 12345678" } : l,
);
assert.deepEqual(
  (await refineBoundaries(repeated, glued, fail, predict)).starts,
  glued,
);
console.log("Boundary engine tests passed");
