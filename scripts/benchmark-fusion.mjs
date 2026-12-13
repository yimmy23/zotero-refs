// Run with node scripts/benchmark-fusion.mjs in a checkout with tag v1.2.11.
// Synthetic inputs only. This measures the pure merge, excluding PDF parsing,
// network lookups, fixture generation, bundling, input copying and assertions.
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { execFileSync } from "node:child_process";
import console from "node:console";
import { createHash } from "node:crypto";
import { dirname, relative, sep } from "node:path";
import { performance } from "node:perf_hooks";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const tag = "v1.2.11";
const warmups = 3;
const rounds = 20;

async function load(baseline) {
  // Read every baseline dependency from the tag, including normalization and
  // author parsing. Both versions run in the same JS realm under distinct URLs.
  const { outputFiles } = await build({
    absWorkingDir: root,
    entryPoints: ["src/core/fuse.ts"],
    bundle: true,
    platform: "node",
    format: "esm",
    write: false,
    plugins: baseline
      ? [
          {
            name: "tagged-source",
            setup(builder) {
              builder.onLoad({ filter: /\.ts$/ }, ({ path }) => {
                const file = relative(root, path).split(sep).join("/");
                return {
                  contents: execFileSync("git", ["show", `${tag}:${file}`], {
                    cwd: root,
                    encoding: "utf8",
                  }),
                  resolveDir: dirname(path),
                  loader: "ts",
                };
              });
            },
          },
        ]
      : [],
  });
  const bytes = outputFiles[0].contents;
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const url = `data:text/javascript;base64,${Buffer.from(bytes).toString("base64")}`;
  const { fuseReferences } = await import(
    `${url}#${baseline ? tag : "current"}`
  );
  return { fuseReferences, sha256 };
}

// Equal list lengths, reversed provider order and no positional fallback.
// Misses use unrelated titles, never contradictory metadata for a shared ID.
const mixed = [
  "id",
  "title",
  "id",
  "volPage",
  "id",
  "unmatched",
  "id",
  "title",
  "id",
  "title",
];
function fixture(scenario, size) {
  const pdf = [];
  const api = [];
  const expectedMatches = [];
  const counts = { id: 0, title: 0, volPage: 0, unmatched: 0 };
  for (let i = 0; i < size; i++) {
    const mode = scenario === "mixed" ? mixed[i % mixed.length] : scenario;
    counts[mode]++;
    const n = i + 1;
    // The unique citation count identifies the record after enrichment.
    expectedMatches.push(mode === "unmatched" ? undefined : n);
    const zh = i % 3 === 0;
    const authors = zh ? ["李明"] : ["Smith JR"];
    const year = String(2000 + (i % 25));
    const volume = 50 + (i % 30);
    const page = 10000 + i;
    const title = zh
      ? `不同地区气候变化对城市公园植被覆盖度和物种多样性的长期影响研究第${n}组`
      : `Long-term changes in canopy cover and urban park diversity in region ${n}`;
    const DOI = `10.5555/synthetic.${n}`;
    const text = `${authors[0]}. ${title}. ${year};${volume}:${page}-${page + 3}.`;
    pdf.push({
      number: n,
      page: Math.floor(i / 20),
      title,
      text,
      year,
      authors,
      identifiers: mode === "id" ? { DOI } : {},
    });
    api.push({
      title:
        mode === "volPage"
          ? undefined
          : mode === "unmatched"
            ? `Unrelated report on water quality at site ${n}`
            : title,
      text:
        mode === "volPage"
          ? `${authors[0]}, ${year}, ${volume}, ${page}`
          : undefined,
      year,
      authors,
      identifiers: mode === "id" ? { DOI } : {},
      citationCount: n,
    });
  }
  return {
    args: [pdf, api.reverse(), null],
    expectedMatches,
    expected: { ...counts, positional: 0, appended: 0, posMode: "off" },
  };
}

function summarize(times) {
  times.sort((a, b) => a - b);
  const mid = times.length / 2;
  return {
    median: (times[mid - 1] + times[mid]) / 2,
    p95: times[Math.ceil(times.length * 0.95) - 1],
  };
}

const baseline = await load(true);
const current = await load(false);
const engines = [baseline, current];
const results = [];
for (const size of [50, 200, 400]) {
  for (const scenario of ["mixed", "title", "volPage", "unmatched"]) {
    const { args, expected, expectedMatches } = fixture(scenario, size);
    const oracle = await baseline.fuseReferences(
      ...globalThis.structuredClone(args),
    );
    assert.deepEqual(oracle.stats, expected, `${scenario}/${size} fixture`);
    assert.deepEqual(
      oracle.refs.map((ref) => ref.citationCount),
      expectedMatches,
      `${scenario}/${size} expected citation pairing`,
    );
    const times = [[], []];
    for (let round = -warmups; round < rounds; round++) {
      for (const index of round % 2 ? [1, 0] : [0, 1]) {
        const input = globalThis.structuredClone(args);
        const start = performance.now();
        const output = await engines[index].fuseReferences(...input);
        const elapsed = performance.now() - start;
        assert.deepEqual(
          output,
          oracle,
          `${scenario}/${size} round ${round}, engine ${index}`,
        );
        if (round >= 0) times[index].push(elapsed);
      }
    }
    const [before, after] = times.map(summarize);
    results.push({
      scenario,
      size,
      before,
      after,
      speedup: before.median / after.median,
    });
  }
}

console.log(
  JSON.stringify(
    {
      tag,
      baselineSHA256: baseline.sha256,
      currentSHA256: current.sha256,
      node: process.version,
      platform: `${process.platform}-${process.arch}`,
      warmups,
      rounds,
      unit: "ms",
      results,
    },
    null,
    2,
  ),
);
