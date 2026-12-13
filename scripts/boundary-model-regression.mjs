// Offline always. Add --lab .scaffold/refs-lab to compare private, frozen
// predictions locally. No labels, PDFs, or model training are needed.
import assert from "node:assert/strict";
import console from "node:console";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";
import vm from "node:vm";
import { build } from "esbuild";
import { renderBoundaryWeights } from "./export-boundary-model.mjs";

const pdf = (name) =>
  fileURLToPath(new URL("../src/pdf/" + name, import.meta.url));
const bundle = await build({
  entryPoints: [pdf("boundaryModel.ts")],
  bundle: true,
  write: false,
  platform: "neutral",
  format: "cjs",
  minify: true,
});
// No window, atob, Buffer, require or native model runtime in the sandbox.
let unpacked = 0;
const sandbox = {
  module: { exports: {} },
  DataView: class extends DataView {
    constructor(buffer) {
      super(buffer);
      unpacked++;
    }
  },
};
vm.runInNewContext(bundle.outputFiles[0].text, sandbox);
const infer = (lines) =>
  JSON.parse(JSON.stringify(sandbox.module.exports.inferBoundaries(lines)));
const methods = ["ml", "prob", "deep", "hybrid"];
const unanimous = (starts) =>
  Object.fromEntries(methods.map((key) => [key, starts]));
function fixture(texts) {
  return Object.freeze(
    texts.map((text, i) =>
      Object.freeze({
        text,
        x: i % 3 === 0 ? 80 : 92,
        y: 600 - (i % 6) * 12,
        width: 280,
        height: 10,
        page: i < 6 ? 1 : 2,
      }),
    ),
  );
}

assert.deepEqual(infer([]), unanimous([]));
assert.deepEqual(infer(fixture(["continued"])), unanimous([0]));
assert.equal(unpacked, 0, "trivial inputs must not load the model");
const numbered = fixture([
  "[1] Green A. A short example.",
  "continued work.",
  "Methods 2024;8:9–13.",
  "[2] Tan B, Liu D.",
  "A short entry.",
  "Science. 2010.",
  "[3] Brown JD. 2020. Data models.",
  "Journal 2020.",
  "2013. Journal 12:11–22.",
  "[4] Anders Q. Another study.",
  "2021, 12:1–20.",
  "12:1–20.",
]);
assert.deepEqual(infer(numbered), unanimous([0, 3, 6, 9]));

// Deliberately ambiguous. Different starts catch swapped or aliased arms.
const mixed = fixture([
  "[1] Green A. A short example.",
  "2013. Journal 12:11–22.",
  "张三，王五。测试。",
  "Methods 2024;8:9–13.",
  "   ",
  "(3) Lee CC. Second work.",
]);
assert.deepEqual(infer(mixed), {
  ml: [0],
  prob: [0, 2],
  deep: [0, 5],
  hybrid: [0, 3, 5],
});
const normalized = numbered.map((row) => ({
  ...row,
  text: row.text.replace("[", "［").replace("]", "］"),
  x: row.x * 2,
  y: row.y * 2,
  height: row.height * 2,
  width: row.width * 2,
}));
assert.deepEqual(infer(normalized), infer(numbered));
assert.equal(unpacked, 1, "reuse the same parameters across documents");
console.log("Boundary model synthetic cases passed");

async function replay(dir) {
  const { infer: reference } = await import("./refs-lab/infer.js");
  const read = (key) =>
    JSON.parse(readFileSync(join(dir, key + ".json"), "utf8"));
  const weights = read("weights");
  assert.ok(
    renderBoundaryWeights(weights) ===
      readFileSync(pdf("boundaryWeights.ts"), "utf8"),
    "Re-export does not reproduce the shipped weights",
  );
  assert.throws(
    () =>
      renderBoundaryWeights({ ...weights, ml: { ...weights.ml, bias: 0.1 } }),
    /losslessly/,
  );
  let rows = 0;
  function check(lines, expected) {
    const prediction = infer(lines);
    assert.deepEqual(
      prediction,
      reference(lines, weights),
      "JS prediction mismatch",
    );
    assert.deepEqual(prediction, expected, "Frozen prediction mismatch");
    rows += lines.length;
  }
  const main = read("predict");
  const frozen = read("native-42").methods;
  const full = new Map(read("host/infer").map((d) => [d.id, d.full]));
  const extended = read("host/extended");
  assert.equal(full.size, 16);
  assert.equal(new Set(extended.map((d) => d.id)).size, 30);
  assert.equal(extended.length, 30);
  assert.deepEqual(
    main.map((d) => d.id).sort(),
    [...full.keys()].flatMap((id) => [id, id + "-masked"]).sort(),
  );
  for (const { id, lines } of main) {
    check(
      lines,
      Object.fromEntries(methods.map((k) => [k, frozen[k][id].starts])),
    );
  }
  // Same masking rule as the original check-host.mjs experiment.
  const mark =
    /^\s*(?:[[(](?:\s*\d){1,3}\s*[\])]|\d{1,3}\s*[.．)](?!\d))\s*(?=[^\d\s])/u;
  for (const d of extended) {
    assert.ok(!full.has(d.id));
    check(d.lines, d.plain.models);
    const masked = d.lines.map((l) => ({
      ...l,
      text: l.text.replace(mark, ""),
    }));
    check(masked, d.masked.models);
  }
  const pairedRows = rows;
  for (const d of read("host/regions")) {
    const snapshot = full.get(d.id);
    assert.equal(d.lines.length, snapshot.n);
    check(d.lines, snapshot.starts);
    full.delete(d.id);
  }
  assert.equal(full.size, 0);
  console.log(
    JSON.stringify({
      pairedDocuments: main.length / 2 + extended.length,
      pairedDecisions: pairedRows * methods.length,
      untrimmedDecisions: (rows - pairedRows) * methods.length,
    }),
  );
}
if (process.argv.length > 2) {
  assert.equal(process.argv[2], "--lab");
  await replay(process.argv[3] ?? ".scaffold/refs-lab");
}
