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

// A copyright year is not a publication. Exclude the text as well as its cut.
const fixed = (starts) => () => ({
  ml: starts,
  prob: starts,
  deep: starts,
  hybrid: starts,
});
const furniture = [
  ...lines.slice(0, 2),
  { ...line("12 | © 2022 by Example Press", 2), y: 24 },
  ...lines.slice(2, 6).map((l) => ({ ...l, page: 3 })),
  { ...line("Disclaimer/Publisher’s Note: The views expressed", 7), page: 3 },
  { ...line("are those of the authors.", 8), page: 3 },
];
const cleaned = await refineBoundaries(
  furniture,
  [0, 2, 3, 5, 7, 8],
  fail,
  fixed([0, 2, 4]),
);
assert.deepEqual(cleaned.starts, [0, 3, 5]);
assert.deepEqual([...cleaned.ignored], [2, 7, 8]);
const across = Array.from({ length: 5 }, (_, i) => [
  { ...line("Miller K, Clark J: Article title.", i * 2), page: i < 4 ? 2 : 3 },
  { ...line("Journal 15:12-25, 2010", i * 2 + 1), x: 72, page: i < 4 ? 2 : 3 },
]).flat();
const misses = [0, 2, 4, 6];
assert.deepEqual(
  (await refineBoundaries(across, misses, fail, fixed(misses))).starts,
  [...misses, 8],
);

// A shared miss at a column break can be sent even when the sample is
// too short to learn a reliable indentation pattern.
const weak = across.slice(-4);
const agree = fixed([0]);
assert.deepEqual(
  (await refineBoundaries(weak, [0], undefined, agree)).starts,
  [0],
);
const offered = [];
const accepted = await refineBoundaries(
  weak,
  [0],
  async (windows) => {
    offered.push(...windows);
    return ["B"];
  },
  agree,
);
assert.deepEqual(offered, [reviewWindow(weak, 2)]);
assert.deepEqual(accepted.starts, [0, 2]);
assert.deepEqual(
  (await refineBoundaries(weak, [0], async () => ["U"], agree)).starts,
  [0],
);

// One incorrect split creates an invalid fragment. Valid, nonadjacent
// insertions from the same review still survive. A retained anchor also
// isolates a later abstention from the preceding correction.
const damaged = fixed([0, 2, 4, 5, 6, 8, 10]);
const one = await refineBoundaries(
  plain.map((l, i) =>
    i === 5 ? { ...l, text: "Journal of Systems Research 2020." } : l,
  ),
  [0],
  async (w) => w.map(() => "B"),
  damaged,
);
assert.deepEqual(one.starts, [0, 2, 6, 8, 10]);
const pair = await refineBoundaries(
  plain,
  [0, 1, 4, 5, 8, 10],
  async () => ["I", "B", "U", "U"],
  predict,
);
assert.deepEqual(pair.starts, [0, 2, 4, 5, 8, 10]);

// A grid below a column reset may occur in the middle of a list. Do not
// throw away an annotated entry, a prose paragraph or a numbered list.
const cells = Array.from({ length: 15 }, (_, i) => ({
  ...line("0.32 (0.20 to 0.44)", i),
  y: 770 - 12 * Math.floor(i / 3),
  x: 40 + 120 * (i % 3),
}));
const insert = (rows) => [...across.slice(0, 8), ...rows, ...across.slice(8)];
const table = await refineBoundaries(
  insert(cells),
  [...misses, 9, 10, 23],
  fail,
  fixed([...misses, 8]),
);
assert.deepEqual(table.starts, [...misses, 23]);
assert.equal(table.ignored.size, cells.length);
for (const rows of [
  cells.map((l, i) => (i === 3 ? { ...l, url: "https://example.org" } : l)),
  cells.map((l, i) =>
    i === 3 ? { ...l, text: "Davis L: New paper. 2019" } : l,
  ),
  cells.map((l) => ({ ...l, text: "Survival and outcomes" })),
  cells.map((l, i) => ({ ...l, y: 770 - 12 * i })),
]) {
  const result = await refineBoundaries(
    insert(rows),
    [0, 2, 4, 6, 23],
    undefined,
    fixed([0, 2, 4, 6, 23]),
  );
  assert.equal(result.ignored.size, 0);
}
for (const l of [
  { ...line("Title with © 2018 in the text", 6), y: 20 },
  { ...line("© 2023 by Example Press", 6), y: 20, url: "https://example.org" },
  line("Publisher’s Note: Medical education. doi:10.1234/example", 6),
])
  assert.equal(
    (await refineBoundaries([...lines, l], correct, undefined, predict)).ignored
      .size,
    0,
  );

// A bibliography can include a real article about publication notices.
const title = [
  "Stone B. A different article.",
  "Medical Journal 2020;4:111.",
  "Smith, K. (2021).",
  "Author Disclaimer: A bibliometric review.",
  "Example Journal 2021;12:128.",
  "Johnson P. A second paper. Journal 2023;14:299.",
].map(line);
const intact = await refineBoundaries(title, [0, 2, 5]);
assert.equal(intact.ignored.size, 0);
assert.deepEqual(intact.starts, [0, 2, 5]);

// Online-only hints must never prevent an independent automatic repair,
// even if the service is unreachable or the reviewer abstains.
const mixed = [
  "Smith K. Earlier study.",
  "Nature 15:20-25, 2016",
  "Jones P, Miller B. Another study.",
  "Journal 2021;8:991.",
  "Danson G, Schuler L. Further article.",
  "Journal 2022;9:10.",
].map((text, i) => ({ ...line(text, i), page: 1, width: i % 2 ? 248 : 250 }));
for (const cb of [
  undefined,
  async () => undefined,
  async (w) => w.map(() => "U"),
]) {
  assert.deepEqual((await refineBoundaries(mixed, [0], cb)).starts, [0, 4]);
}
console.log("Boundary engine tests passed");
