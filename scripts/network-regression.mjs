import assert from "node:assert/strict";
import console from "node:console";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { setTimeout, clearTimeout, setImmediate } from "node:timers";
import { fileURLToPath, URL } from "node:url";
import vm from "node:vm";
import { build } from "esbuild";

// Bundle the real registry, providers and HTTP scheduler. Only transport and
// Zotero preferences/localization are synthetic; no profile or network is used.
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const tests = [];
const test = (name, run) => tests.push([name, run]);
const flush = () => new Promise((resolve) => setImmediate(resolve));
const ok = (response) => ({ status: 200, response });
const failure = (status, retryAfter) => ({
  status,
  response: null,
  getResponseHeader: () => retryAfter,
});
const host = {
  identifiers: { DOI: "10.5555/host" },
  title: "Synthetic host article",
  authors: () => [],
};
const paper = (id) => ({
  citedPaper: { paperId: `paper-${id}`, title: `Paper ${id}`, authors: [] },
});

async function fixture(transport, globals = {}) {
  const compiled = await build({
    stdin: {
      contents:
        'export { http } from "./src/core/http"; export * from "./src/sources/index"; export { getWorkFull, getWorksBatch } from "./src/sources/openalex"; export { getFreeCopy } from "./src/sources/unpaywall";',
      resolveDir: root,
      loader: "ts",
    },
    bundle: true,
    write: false,
    format: "cjs",
    platform: "node",
    logLevel: "silent",
    plugins: [
      {
        name: "network-fixture-locale",
        setup(bundler) {
          bundler.onResolve({ filter: /utils\/locale$/ }, () => ({
            path: "locale",
            namespace: "fixture",
          }));
          bundler.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({
            contents: "export const getString=(key)=>key;",
            loader: "js",
          }));
        },
      },
    ],
  });
  const calls = [];
  const waits = [];
  const context = vm.createContext({
    module: { exports: {} },
    URL,
    console,
    Components: { utils: { isDeadWrapper: () => false } },
    Zotero: {
      getMainWindow: () => ({ closed: false, setTimeout, clearTimeout }),
      Prefs: { get: () => undefined },
      Promise: {
        delay: async (ms) => {
          waits.push(ms);
        },
      },
      HTTP: {
        request: async (method, url, options) => {
          const request = { method, url: new URL(url), options };
          calls.push(request);
          return transport(request, calls.length);
        },
      },
    },
    addon: { data: {} },
    ztoolkit: { log: () => {} },
    ...globals,
  });
  vm.runInContext(
    `(function () {\n${compiled.outputFiles[0].text}\n})();`,
    context,
  );
  return { ...context.module.exports, calls, waits, context };
}

test("HTTP timers work without bare timer globals in the plugin sandbox", async () => {
  const f = await fixture(() => ok({ value: 1 }));
  assert.equal(vm.runInContext("typeof setTimeout", f.context), "undefined");
  assert.equal(vm.runInContext("typeof clearTimeout", f.context), "undefined");
  assert.equal(
    (await f.http.getJSONResult("https://example.test/timerless")).data.value,
    1,
  );
});

test("References refresh crosses registry/provider/cache and retains in-flight deduplication", async () => {
  let generation = 1;
  let unblock;
  let hold = false;
  const f = await fixture(async () => {
    if (hold)
      await new Promise((resolve) => {
        unblock = resolve;
      });
    return ok({
      message: {
        reference: [
          { DOI: "10.5555/ref", "article-title": `Generation ${generation}` },
        ],
      },
    });
  });
  assert.equal(
    (await f.getReferencesByAPI(host)).refs[0].title,
    "Generation 1",
  );
  generation = 2;
  assert.equal(
    (await f.getReferencesByAPI(host)).refs[0].title,
    "Generation 1",
  );
  assert.equal(f.calls.length, 1);
  hold = true;
  const first = f.getReferencesByAPI(host, undefined, {
    cachePolicy: "refresh",
  });
  const second = f.getReferencesByAPI(host, undefined, {
    cachePolicy: "refresh",
  });
  await flush();
  assert.equal(f.calls.length, 2, "Both refresh consumers share one transport");
  unblock();
  for (const result of await Promise.all([first, second])) {
    assert.equal(result.refs[0].title, "Generation 2");
    assert.equal(result.status, "ok");
  }
  assert.equal(
    (await f.getReferencesByAPI(host)).refs[0].title,
    "Generation 2",
  );
  assert.equal(f.calls.length, 2);
});

test("Related failure retry reaches recovered providers and explicit refresh replaces cached lists", async () => {
  let generation = 0;
  const f = await fixture(({ url }) => {
    if (!generation) return failure(503);
    if (url.hostname.includes("semanticscholar"))
      return ok({
        recommendedPapers: [
          {
            paperId: "s2-related",
            title: `S2 generation ${generation}`,
            authors: [],
          },
        ],
      });
    if (url.pathname.includes("/works/"))
      return ok({
        id: "https://openalex.org/W1",
        related_works: ["https://openalex.org/W2"],
      });
    return ok({
      results: [
        {
          id: "https://openalex.org/W2",
          title: `OA generation ${generation}`,
          authorships: [],
        },
      ],
    });
  });
  const failed = await f.getRelatedByAPI({ DOI: "10.5555/host" });
  assert.ok(failed.sources.every((source) => source.status === "unavailable"));
  assert.equal(f.calls.length, 6);
  generation = 1;
  const recovered = await f.getRelatedByAPI({ DOI: "10.5555/host" });
  assert.ok(recovered.sources.every((source) => source.status === "ready"));
  assert.equal(recovered.items.length, 2);
  assert.equal(
    f.calls.length,
    9,
    "Transient failures must not suppress a retry",
  );
  generation = 2;
  const refreshed = await f.getRelatedByAPI(
    { DOI: "10.5555/host" },
    40,
    undefined,
    () => true,
    { cachePolicy: "refresh" },
  );
  assert.ok(
    refreshed.items.every((item) => item.ref.title.endsWith("generation 2")),
  );
  assert.equal(f.calls.length, 12);
});

test("Semantic Scholar steps in when OpenAlex does not know a paper, and keeps its later pages", async () => {
  const f = await fixture(({ url }) => {
    if (url.hostname !== "api.semanticscholar.org") return failure(404);
    return url.searchParams.get("offset") === "0"
      ? ok({ data: [{ citingPaper: null }], next: 1 })
      : ok({ data: [{ citingPaper: { paperId: "a", title: "Citing" } }] });
  });
  const ids = { DOI: "10.5555/host" };
  const page = await f.getCitationsByAPI(ids);
  assert.equal(page.source, "semanticscholar");
  // A cursor that advances is an answer even without displayable records.
  assert.equal(page.items.length, 0);
  assert.equal(page.nextOffset, 1);
  assert.equal(f.calls.length, 2);
  const next = await f.getCitationsByAPI(ids, 1, 25, { only: page.source });
  assert.equal(next.items[0].title, "Citing");
  assert.equal(next.items[0].citationCount, undefined, "null is not a count");
  assert.equal(f.calls.length, 3, "OpenAlex is not asked for page 2");
});

test("OpenAlex sorts, filters and searches the whole list of citing papers", async () => {
  const f = await fixture(({ url }) =>
    url.pathname === "/works"
      ? ok({
          results: [{ id: "W2", title: "Citing article" }],
          meta: { count: 7168 },
        })
      : ok({ id: "https://openalex.org/W1" }),
  );
  const page = await f.getCitationsByAPI({ DOI: "10.5555/host" });
  assert.equal(page.source, "openalex");
  assert.equal(page.total, 7168);
  assert.equal(page.nextOffset, 1);
  assert.deepEqual(
    f.calls.map(({ url }) => url.pathname),
    ["/works/https://doi.org/10.5555%2Fhost", "/works"],
  );
  const asked = () => {
    const { searchParams } = f.calls.at(-1).url;
    return [searchParams.get("filter"), searchParams.get("sort")];
  };
  assert.deepEqual(asked(), ["cites:W1", "cited_by_count:desc"]);
  const ask = (query) =>
    f.getCitationsByAPI({ openAlex: "W1" }, 0, 25, { query });
  await ask({ newest: true, reviews: true });
  assert.deepEqual(asked(), ["cites:W1,type:review", "publication_date:desc"]);
  await ask({ words: ' Statins, "Mortality" OR covid-19* | 他汀 ' });
  assert.deepEqual(asked(), [
    "cites:W1,title_and_abstract.search:statins mortality or covid-19 他汀",
    "cited_by_count:desc",
  ]);
});

test("a question only OpenAlex can answer never falls back, a plain zero does", async () => {
  let down = false;
  const f = await fixture(({ url }) => {
    if (url.hostname === "api.semanticscholar.org")
      return ok({ data: [{ citingPaper: { paperId: "a", title: "Early" } }] });
    return down ? failure(404) : ok({ results: [], meta: { count: 0 } });
  });
  const ids = { openAlex: "W1", DOI: "10.5555/host" };
  const plain = await f.getCitationsByAPI(ids);
  assert.equal(plain.source, "semanticscholar");
  const reviews = { query: { reviews: true } };
  const none = await f.getCitationsByAPI(ids, 0, 25, reviews);
  assert.equal(none.source, "openalex");
  assert.equal(none.total, 0);
  down = true;
  f.http.clearCache();
  assert.equal(await f.getCitationsByAPI(ids, 0, 25, reviews), null);
});

test("OpenAlex pages stop at the last result it can reach", async () => {
  let count = 25;
  const f = await fixture(() =>
    ok({
      results: Array.from({ length: 25 }, (_, i) => ({
        id: `W${i + 2}`,
        title: "Citing",
      })),
      meta: { count },
    }),
  );
  const at = async (offset) =>
    (await f.getCitationsByAPI({ openAlex: "W1" }, offset)).nextOffset;
  assert.equal(await at(0), undefined);
  count = 20_000;
  f.http.clearCache();
  assert.equal(await at(9950), 9975);
  assert.equal(await at(9975), undefined);
});

test("one lookup describes many papers, whatever they are known by", async () => {
  const record = (doi, extra = {}) => ({
    id: `https://openalex.org/W${doi.length}`,
    doi: `https://doi.org/${doi}`,
    title: `About ${doi}`,
    cited_by_count: 0,
    ...extra,
  });
  const f = await fixture(({ url }) => {
    const [kind, values] = url.searchParams.get("filter").split(/:(.*)/s);
    if (kind === "pmid")
      return ok({
        results: [
          {
            ...record("10.1/pubmed", { cited_by_count: 5 }),
            ids: { pmid: "https://pubmed.ncbi.nlm.nih.gov/123" },
          },
        ],
      });
    return ok({
      results: values
        .split("|")
        .filter((doi) => !doi.includes("unknown"))
        .map((doi) =>
          record(doi, {
            is_retracted: doi.includes("retracted"),
            open_access: { oa_url: "https://example.test/pdf" },
          }),
        )
        .reverse(),
    });
  });
  const sici = "10.1002/(SICI)1097-0258(1998)17:15<1661::AID-SIM968>3.0.CO;2-2";
  const { works, complete } = await f.lookUpWorks([
    { identifiers: { DOI: "https://doi.org/10.1000/RETRACTED" } },
    { identifiers: { DOI: sici } },
    { identifiers: { DOI: "10.1000/unknown" } },
    { identifiers: { DOI: "10.1000/retracted" } },
    { identifiers: { arXiv: "1706.03762v5" } },
    { identifiers: { PMID: "123" } },
    { identifiers: { DOI: "10.1000/a,type:review" } },
    { identifiers: { DOI: "10.1000/a|b" } },
    { identifiers: { DOI: "not a doi" } },
    { identifiers: {} },
  ]);
  assert.equal(complete, true);
  assert.deepEqual(
    Array.from(works, (work) => work && [work.title, work.citationCount]),
    [
      ["About 10.1000/retracted", 0],
      [`About ${sici.toLowerCase()}`, 0],
      undefined,
      ["About 10.1000/retracted", 0],
      ["About 10.48550/arxiv.1706.03762", 0],
      ["About 10.1/pubmed", 5],
      undefined,
      undefined,
      undefined,
      undefined,
    ],
  );
  assert.equal(works[0].retracted, true);
  assert.equal(works[1].retracted, undefined);
  assert.equal(works[1].oaUrl, "https://example.test/pdf");
  assert.equal(f.calls.length, 2, "one request for DOIs and one for PMIDs");
  assert.doesNotMatch(f.calls[0].url.search, /authorships/);
});

test("who cites whom is asked for many papers at once, by whatever name they have", async () => {
  const f = await fixture(({ url }) => {
    const [kind, values] = url.searchParams.get("filter").split(":", 2);
    return ok({
      results:
        kind === "openalex_id"
          ? [
              {
                id: "https://openalex.org/W7",
                cited_by_count: 4,
                referenced_works: ["https://openalex.org/W8", null, 5],
              },
            ]
          : [
              { id: null, doi: null },
              {
                id: "https://openalex.org/W8",
                doi: `https://doi.org/${values.split("|")[0]}`,
                referenced_works: null,
              },
            ],
    });
  });
  const { works, complete } = await f.lookUpCited([
    { openAlex: "W7", DOI: "10.1000/seven" },
    { DOI: "10.1000/EIGHT" },
    { DOI: "10.1000/unknown" },
    { ISBN: "9780000000000" },
  ]);
  assert.equal(complete, true);
  assert.deepEqual(JSON.parse(JSON.stringify(works)), [
    { id: "W7", cited: 4, cites: ["W8"] },
    { id: "W8", cites: [] },
    null,
    null,
  ]);
  assert.equal(f.calls.length, 2);
});

test("a lookup asks for a hundred papers at a time and says when a part is missing", async () => {
  let down = true;
  const f = await fixture(({ url }) => {
    const values = url.searchParams.get("filter").slice(4).split("|");
    if (down && values.includes("10.1000/100")) return failure(404);
    return ok({
      results: values.map((doi) => ({
        id: "W1",
        doi,
        title: doi,
        cited_by_count: 1,
        authorships: [{ author: { display_name: "Ada" } }],
      })),
    });
  });
  const papers = Array.from({ length: 150 }, (_, i) => ({
    identifiers: { DOI: `10.1000/${i}` },
    nameless: i === 120,
  }));
  const partial = await f.lookUpWorks(papers);
  assert.equal(partial.complete, false);
  assert.equal(partial.works[99].title, "10.1000/99");
  assert.equal(partial.works[100], undefined);
  assert.deepEqual(
    f.calls.map(({ url }) => [
      url.searchParams.get("filter").split("|").length,
      url.searchParams.get("select").endsWith(",authorships"),
    ]),
    [
      [100, false],
      [50, true],
    ],
  );
  down = false;
  f.http.clearCache();
  const { works, complete } = await f.lookUpWorks(papers);
  assert.equal(complete, true);
  assert.equal(works[149].title, "10.1000/149");
  // Long DOIs make shorter batches instead of an address that is refused.
  f.calls.length = 0;
  await f.lookUpWorks(
    papers.map((_, i) => ({
      identifiers: { DOI: `10.1000/${"x".repeat(200)}${i}` },
    })),
  );
  assert.ok(f.calls.length > 2);
  assert.ok(f.calls.every(({ url }) => url.href.length < 7000));
});

test("OpenAlex's own list of a paper: one record, then what isn't known yet in one request", async () => {
  let down = "";
  const ids = Array.from({ length: 150 }, (_, i) => `W${i + 10}`);
  const f = await fixture(({ url }) => {
    if (url.pathname === down) return failure(404);
    if (url.pathname === "/works/W1")
      return ok({
        id: "https://openalex.org/W1",
        referenced_works: ids.map((id) => `https://openalex.org/${id}`),
      });
    assert.equal(url.pathname, "/works");
    return ok({
      results: url.searchParams
        .get("filter")
        .replace("openalex_id:", "")
        .split("|")
        .map((id) => ({ id: `https://openalex.org/${id}`, title: id })),
    });
  });
  const works = await f.lookUpReferences("W1", new Set(["W10", undefined]));
  assert.equal(works.length, 100, "never more than one batch");
  assert.equal(works[0].identifiers.openAlex, "W11");
  assert.deepEqual(
    f.calls.map(({ url }) => url.searchParams.get("select").split(",").at(-1)),
    ["referenced_works", "authorships"],
  );
  assert.deepEqual(
    Array.from(await f.lookUpReferences("W1", new Set(ids))),
    [],
    "nothing is left to ask about",
  );
  assert.equal(f.calls.length, 2);
  for (down of ["/works/W1", "/works"]) {
    f.http.clearCache();
    assert.equal(await f.lookUpReferences("W1", new Set()), undefined, down);
  }
});

test("Unpaywall gets the address only with the user's leave, and says where a paper is free", async () => {
  const settings = {};
  const places = {
    "10.5555/pdf": {
      url: "https://a.test/page",
      url_for_pdf: "https://a.test/pdf",
    },
    "10.5555/page": { url: "https://a.test/page", url_for_pdf: null },
    "10.5555/closed": null,
  };
  const f = await fixture(({ url }) => {
    const doi = decodeURIComponent(url.pathname.slice("/v2/".length));
    return doi in places
      ? ok({ doi, title: "A <i>free</i> paper", best_oa_location: places[doi] })
      : failure(404);
  });
  f.context.Zotero.Prefs.get = (key) =>
    settings[key.slice("extensions.zotero.refs.".length)];
  for (const some of [{}, { askUnpaywall: true }, { email: "r@example.org" }]) {
    Object.assign(settings, { askUnpaywall: false, email: "" }, some);
    assert.equal(await f.getFreeCopy("10.5555/pdf"), null);
  }
  assert.equal(f.calls.length, 0);
  Object.assign(settings, { askUnpaywall: true, email: " r@example.org " });
  const found = [];
  for (const doi of Object.keys(places)) found.push(await f.getFreeCopy(doi));
  assert.deepEqual(
    found.map(({ identifiers, oaUrl }) => [identifiers.DOI, oaUrl]),
    [
      ["10.5555/pdf", "https://a.test/pdf"],
      ["10.5555/page", "https://a.test/page"],
      ["10.5555/closed", undefined],
    ],
  );
  assert.ok(
    found.every(
      ({ title, authors, source }) =>
        title === "A free paper" && !authors.length && source === "unpaywall",
    ),
  );
  assert.equal(
    f.calls[0].url.href,
    "https://api.unpaywall.org/v2/10.5555%2Fpdf?email=r%40example.org",
  );
  assert.equal(await f.getFreeCopy("10.5555/unknown"), null);
});

test("a shorter partial fallback cannot replace a fuller S2 reference list", async () => {
  const f = await fixture(({ url }) => {
    if (url.hostname === "api.semanticscholar.org")
      return Number(url.searchParams.get("offset"))
        ? failure(503)
        : ok({ data: [paper(1), paper(2)], next: 2 });
    if (url.hostname !== "api.openalex.org") return failure(404);
    return url.pathname === "/works"
      ? ok({ results: [{ id: "W2", title: "Second paper" }] })
      : ok({ id: "W1", referenced_works: ["W2", "W3"] });
  });
  const page = await f.getReferencesByAPI(host);
  assert.equal(page.status, "partial");
  assert.equal(page.source, "semanticscholar");
  assert.equal(page.refs.length, 2);
  assert.equal(page.nextOffset, 2);
});

test("OpenAlex failed hydration never turns bare IDs into complete references", async () => {
  const f = await fixture(({ url }) => {
    if (url.hostname !== "api.openalex.org") return failure(404);
    if (url.pathname === "/works") return failure(503);
    return ok({ id: "W1", referenced_works: ["W2", "W3"] });
  });
  const result = await f.getReferencesByAPI(host);
  assert.equal(result.status, "unavailable");
  assert.equal(result.refs.length, 0);
  assert.equal(
    await f.sources.openalex.getReferences({ openAlex: "W1" }),
    null,
  );
});

test("OpenAlex keeps the original numbering after a failed batch and retries only missing data", async () => {
  const ids = Array.from({ length: 101 }, (_, i) => `W${i + 2}`);
  let recovered = false;
  const f = await fixture(({ url }) => {
    if (url.hostname !== "api.openalex.org") return failure(404);
    if (url.pathname !== "/works")
      return ok({ id: "W1", referenced_works: ids });
    const batch = url.searchParams.get("filter").split(":")[1].split("|");
    if (!recovered && batch[0] === "W2") return failure(503);
    return ok({
      results: batch.reverse().map((id) => ({ id, title: `Paper ${id}` })),
    });
  });
  const partial = await f.getReferencesByAPI(host);
  assert.equal(partial.source, "openalex");
  assert.equal(partial.status, "partial");
  assert.equal(partial.error.recoverable, true);
  assert.equal(partial.refs.length, 1);
  assert.equal(partial.refs[0].number, 101);
  assert.equal(partial.refs[0].title, "Paper W102");
  const before = f.calls.length;
  recovered = true;
  const complete = await f.getReferencesByAPI(host);
  assert.equal(complete.status, "ok");
  assert.deepEqual(
    Array.from(complete.refs, (ref) => ref.identifiers.openAlex),
    ids,
  );
  assert.equal(f.calls.length, before + 1);
});

test("OpenAlex missing or malformed details cannot discard valid neighbors", async () => {
  const f = await fixture(({ url }) => {
    if (url.hostname !== "api.openalex.org") return failure(404);
    if (url.pathname !== "/works")
      return ok({ id: "W1", referenced_works: ["W2", "W3", "W4", "W5"] });
    return ok({
      results: [
        null,
        { id: "W3" },
        { id: "W4", title: "Paper W4" },
        { id: "W5", authorships: [null] },
      ],
    });
  });
  const result = await f.getReferencesByAPI(host);
  assert.equal(result.status, "partial");
  assert.equal(result.refs.length, 1);
  assert.equal(result.refs[0].number, 3);
  assert.equal(result.refs[0].title, "Paper W4");
});

test("Graph work lookup and batch hydration accept refresh policy", async () => {
  let generation = 1;
  const f = await fixture(({ url }) =>
    url.pathname === "/works"
      ? ok({
          results: [
            { id: "https://openalex.org/W2", title: `Batch ${generation}` },
          ],
        })
      : ok({ id: "https://openalex.org/W1", title: `Origin ${generation}` }),
  );
  await f.getWorkFull({ openAlex: "W1" });
  await f.getWorksBatch(["W2"], false, { lean: true });
  generation = 2;
  assert.equal(
    (await f.getWorkFull({ openAlex: "W1" }, { cachePolicy: "refresh" })).ref
      .title,
    "Origin 2",
  );
  assert.equal(
    (
      await f.getWorksBatch(["W2"], false, {
        lean: true,
        cachePolicy: "refresh",
      })
    ).get("W2").ref.title,
    "Batch 2",
  );
  assert.equal(f.calls.length, 4);
});

test("no-store bypasses reads/writes while refresh replaces an existing cache entry", async () => {
  let generation = 1;
  const f = await fixture(() => ok({ generation }));
  const url = "https://example.test/work";
  assert.equal((await f.http.getJSON(url)).generation, 1);
  generation = 2;
  assert.equal(
    (await f.http.getJSON(url, { cachePolicy: "no-store" })).generation,
    2,
  );
  assert.equal((await f.http.getJSON(url)).generation, 1);
  assert.equal(
    (await f.http.getJSON(url, { cachePolicy: "refresh" })).generation,
    2,
  );
  assert.equal((await f.http.getJSON(url)).generation, 2);
  assert.equal(f.calls.length, 3);
});

test("Only not-found failures receive negative caching, and refresh can bypass them", async () => {
  let status = 404;
  const f = await fixture(() =>
    status === 200 ? ok({ recovered: true }) : failure(status),
  );
  const url = "https://example.test/work";
  assert.equal(await f.http.getJSON(url), null);
  assert.equal(await f.http.getJSON(url), null);
  assert.equal(f.calls.length, 1);
  status = 200;
  assert.equal(
    (await f.http.getJSON(url, { cachePolicy: "refresh" })).recovered,
    true,
  );
  status = 503;
  assert.equal(
    await f.http.getJSON("https://example.test/transient", { retries: 0 }),
    null,
  );
  status = 200;
  assert.equal(
    (await f.http.getJSON("https://example.test/transient")).recovered,
    true,
  );
});

test("A source that fails again and again is left alone for a while", async () => {
  let now = 1_000_000;
  const clock = class extends Date {
    static now() {
      return now;
    }
  };
  const refusal = (status) => () => ({
    status,
    response: {},
    getResponseHeader: () => null,
  });
  let answer = () => {
    throw new Error("offline");
  };
  const f = await fixture(() => answer(), { Date: clock });
  const ask = (path, host = "example.test") =>
    f.http.getJSON(`https://${host}/${path}`);
  for (const path of ["a", "b", "c", "d", "e"]) await ask(path);
  assert.equal(f.calls.length, 4, "three tries, one more, then none");
  await ask("a", "other.test");
  assert.equal(f.calls.length, 7, "another source is judged by itself");
  now += 15_001;
  await ask("f");
  await ask("g");
  assert.equal(f.calls.length, 8, "it is tried once after the pause");
  now += 15_001;
  answer = () => ok({ value: 1 });
  assert.equal((await ask("h")).value, 1);
  answer = refusal(503);
  await ask("i");
  await ask("j");
  await ask("k");
  assert.equal(f.calls.length, 13, "an answer brings the tries back");
  now += 120_000;
  answer = refusal(429);
  await ask("l");
  await ask("m");
  now += 29_000;
  await ask("n");
  assert.equal(f.calls.length, 16, "too many: half a minute, at once");
});

test("A source that never answers leaves time for the others", async () => {
  let now = 1_000_000;
  const clock = class extends Date {
    static now() {
      return now;
    }
  };
  const asked = [];
  const f = await fixture(
    ({ url, options }) => {
      asked.push(url.hostname);
      if (url.hostname === "api.openalex.org") return failure(404);
      now += options.timeout;
      throw new Error("timeout");
    },
    { Date: clock },
  );
  await f.getReferencesByAPI(host);
  assert.ok(asked.includes("api.openalex.org"), String(asked));
});

test("Long numeric and date Retry-After return promptly without early retries, including refresh", async () => {
  // The date header drops milliseconds, so measure from before it is built.
  const before = Date.now();
  for (const header of [
    "86400",
    new Date(Date.now() + 86400000).toUTCString(),
  ]) {
    const f = await fixture(() => failure(429, header));
    const result = await f.http.getJSONResult("https://example.test/limited", {
      totalTimeout: 100,
    });
    assert.equal(result.ok, false);
    assert.equal(result.error.kind, "rate_limited");
    assert.equal(result.error.recoverable, true);
    assert.ok(result.error.retryAt >= before + 86399000);
    assert.deepEqual(
      f.waits,
      [],
      "Do not sleep until a server deadline outside this interaction",
    );
    assert.equal(f.calls.length, 1);
    const retried = await f.http.getJSONResult("https://example.test/other", {
      cachePolicy: "refresh",
      totalTimeout: 100,
    });
    assert.equal(retried.error.kind, "rate_limited");
    assert.equal(
      f.calls.length,
      1,
      "Refresh must respect the provider cooldown",
    );
  }
});

test("Retry-After within budget is honored and retry transport gets only remaining time", async () => {
  let now = 10000;
  const waits = [];
  const f = await fixture(
    (_request, count) =>
      count === 1 ? failure(503, "2") : ok({ recovered: true }),
    {
      Date: class extends Date {
        static now() {
          return now;
        }
      },
    },
  );
  // Advance only the mocked sleep; assertions inspect real transport options.
  f.context.Zotero.Promise.delay = async (ms) => {
    waits.push(ms);
    now += ms;
  };
  assert.equal(
    (
      await f.http.getJSONResult("https://example.test/work", {
        totalTimeout: 5000,
        timeout: 15000,
      })
    ).data.recovered,
    true,
  );
  assert.deepEqual(waits, [2000]);
  assert.equal(f.calls[0].options.timeout, 5000);
  assert.equal(f.calls[1].options.timeout, 3000);
});

test("Queue expiration settles and removes abandoned work without consuming host capacity", async () => {
  const releases = [];
  const f = await fixture(
    () => new Promise((resolve) => releases.push(() => resolve(ok({})))),
  );
  const active = [1, 2, 3].map((id) =>
    f.http.getJSON(
      `https://api.crossref.org/works/active-${id}?mailto=me@example.org`,
    ),
  );
  await flush();
  assert.equal(f.calls.length, 3);
  const expired = await f.http.getJSONResult(
    "https://api.crossref.org/works/expired?mailto=me@example.org",
    { totalTimeout: 20 },
  );
  assert.equal(expired.error.kind, "deadline");
  assert.equal(f.calls.length, 3);
  const next = f.http.getJSON(
    "https://api.crossref.org/works/newest?mailto=me@example.org",
  );
  releases.shift()();
  await flush();
  assert.equal(f.calls.length, 4);
  assert.equal(f.calls.at(-1).url.pathname, "/works/newest");
  for (const release of releases.splice(0)) release();
  await Promise.all([...active, next]);
});

test("The initiating caller's total deadline also bounds a stalled transport", async () => {
  let release;
  const f = await fixture(
    () =>
      new Promise((resolve) => {
        release = () => resolve(ok({ late: true }));
      }),
  );
  const result = await f.http.getJSONResult("https://example.test/stalled", {
    totalTimeout: 20,
  });
  assert.equal(result.error.kind, "deadline");
  assert.ok(f.calls[0].options.timeout <= 20);
  release();
  await flush();
  const retry = f.http.getJSONResult("https://example.test/stalled", {
    totalTimeout: 100,
  });
  await flush();
  assert.equal(
    f.calls.length,
    2,
    "A late response must not populate the success cache",
  );
  release();
  assert.equal((await retry).ok, true);
});

test("A short-deadline shared consumer settles without cancelling another consumer", async () => {
  let release;
  const f = await fixture(
    () =>
      new Promise((resolve) => {
        release = () => resolve(ok({ value: 1 }));
      }),
  );
  const owner = f.http.getJSON("https://example.test/shared");
  await flush();
  const short = await f.http.getJSONResult("https://example.test/shared", {
    totalTimeout: 20,
  });
  assert.equal(short.error.kind, "deadline");
  assert.equal(f.calls.length, 1);
  release();
  assert.equal((await owner).value, 1);
  assert.equal((await f.http.getJSON("https://example.test/shared")).value, 1);
});

test("A short owner cannot expire a longer follower sharing the same transport", async () => {
  let release;
  const f = await fixture(
    () =>
      new Promise((resolve) => {
        release = () => resolve(ok({ value: 1 }));
      }),
  );
  const owner = f.http.getJSONResult("https://example.test/shared", {
    totalTimeout: 20,
  });
  const follower = f.http.getJSONResult("https://example.test/shared", {
    totalTimeout: 200,
  });
  assert.equal((await owner).error.kind, "deadline");
  assert.equal(f.calls.length, 1);
  release();
  assert.equal((await follower).data.value, 1);
  assert.equal((await f.http.getJSON("https://example.test/shared")).value, 1);
  assert.equal(f.calls.length, 1);
});

test("A late follower can continue after an active XHR exhausts the old owner's budget", async () => {
  const f = await fixture(({ options }, call) => {
    if (call > 1) return ok({ recovered: true });
    // Emulate Zotero honoring the timeout fixed when this XHR was started.
    // Reject clearly after the owner's own timer: timers can fire a millisecond
    // early and re-arm, and the retry would then answer the owner as well.
    return new Promise((_resolve, reject) =>
      setTimeout(
        () => reject(new Error("transport timeout")),
        options.timeout + 30,
      ),
    );
  });
  const owner = f.http.getJSONResult("https://example.test/late-follower", {
    totalTimeout: 20,
    retries: 0,
  });
  await flush();
  assert.ok(f.calls[0].options.timeout <= 20);
  const follower = f.http.getJSONResult("https://example.test/late-follower", {
    totalTimeout: 200,
    retries: 0,
  });
  assert.equal((await owner).error.kind, "deadline");
  assert.equal((await follower).data.recovered, true);
  assert.equal(f.calls.length, 2);
  assert.deepEqual(
    f.waits,
    [],
    "The old consumer budget is not a server retry/backoff",
  );
});

test("A long-queued waiter is served before newer ones so bursts cannot starve it", async () => {
  let offset = 0;
  class ClockDate extends Date {
    static now() {
      return Date.now() + offset;
    }
  }
  const releases = [];
  const f = await fixture(
    () => new Promise((resolve) => releases.push(() => resolve(ok({})))),
    { Date: ClockDate },
  );
  const active = [1, 2, 3].map((id) =>
    f.http.getJSON(
      `https://api.crossref.org/works/busy-${id}?mailto=me@example.org`,
    ),
  );
  await flush();
  assert.equal(f.calls.length, 3);
  const oldest = f.http.getJSON(
    "https://api.crossref.org/works/oldest?mailto=me@example.org",
  );
  await flush();
  // Within the bound, the newest waiter still wins (hover responsiveness).
  const recent = f.http.getJSON(
    "https://api.crossref.org/works/recent?mailto=me@example.org",
  );
  await flush();
  releases.shift()();
  await flush();
  assert.equal(f.calls.at(-1).url.pathname, "/works/recent");
  offset += 3500;
  const newest = f.http.getJSON(
    "https://api.crossref.org/works/newest-burst?mailto=me@example.org",
  );
  await flush();
  releases.shift()();
  await flush();
  assert.equal(f.calls.at(-1).url.pathname, "/works/oldest");
  for (const release of releases.splice(0)) release();
  await flush();
  for (const release of releases.splice(0)) release();
  await Promise.all([...active, oldest, recent, newest]);
});

test("A queued shared request retains its longer subscriber after the owner expires", async () => {
  const releases = [];
  const f = await fixture(
    () =>
      new Promise((resolve) => releases.push(() => resolve(ok({ value: 1 })))),
  );
  const active = [1, 2, 3].map((id) =>
    f.http.getJSON(
      `https://api.crossref.org/works/active-${id}?mailto=me@example.org`,
    ),
  );
  await flush();
  const owner = f.http.getJSONResult(
    "https://api.crossref.org/works/shared-queued?mailto=me@example.org",
    {
      totalTimeout: 20,
    },
  );
  const follower = f.http.getJSONResult(
    "https://api.crossref.org/works/shared-queued?mailto=me@example.org",
    { totalTimeout: 200 },
  );
  assert.equal((await owner).error.kind, "deadline");
  assert.equal(f.calls.length, 3);
  releases.shift()();
  await flush();
  assert.equal(f.calls.length, 4);
  assert.equal(f.calls.at(-1).url.pathname, "/works/shared-queued");
  for (const release of releases.splice(0)) release();
  assert.equal((await follower).data.value, 1);
  await Promise.all(active);
});

test("Expired callers retain active transport slots until the transports settle", async () => {
  const releases = [];
  const f = await fixture(
    () => new Promise((resolve) => releases.push(() => resolve(ok({})))),
  );
  const expired = await Promise.all(
    [1, 2, 3].map((id) =>
      f.http.getJSONResult(
        `https://api.crossref.org/works/stalled-${id}?mailto=me@example.org`,
        {
          totalTimeout: 20,
        },
      ),
    ),
  );
  assert.ok(expired.every((result) => result.error.kind === "deadline"));
  const next = await f.http.getJSONResult(
    "https://api.crossref.org/works/fourth?mailto=me@example.org",
    {
      totalTimeout: 20,
    },
  );
  assert.equal(next.error.kind, "deadline");
  assert.equal(f.calls.length, 3);
  for (const release of releases.splice(0)) release();
  await flush();
});

test("S2 later-page failures preserve refs, cursor and error across the real registry", async () => {
  let recovered = false;
  const f = await fixture(({ url }) => {
    if (!url.hostname.includes("semanticscholar")) return failure(404);
    const offset = Number(url.searchParams.get("offset"));
    if (!offset) return ok({ data: [paper(1)], next: 1000 });
    return recovered ? ok({ data: [paper(2)] }) : failure(503);
  });
  const partial = await f.getReferencesByAPI(host);
  assert.equal(partial.status, "partial");
  assert.equal(partial.source, "semanticscholar");
  assert.equal(partial.refs.length, 1);
  assert.equal(partial.nextOffset, 1000);
  assert.equal(partial.error.kind, "unavailable");
  assert.ok(
    f.calls.some((call) => call.url.hostname.includes("openalex")),
    "A partial S2 response must still allow a complete fallback",
  );
  recovered = true;
  const completed = await f.getReferencesByAPI(host);
  assert.equal(completed.status, "ok");
  assert.equal(completed.refs.length, 2);
  assert.equal(completed.nextOffset, undefined);
});

test("a paper no source has references for is not reported as a failure to retry", async () => {
  // Semantic Scholar answers 404, or `data: null` when the publisher
  // withholds the list.
  for (const answer of [failure(404), ok({ data: null })]) {
    const f = await fixture(({ url }) =>
      url.hostname.includes("semanticscholar") ? answer : failure(404),
    );
    assert.equal(await f.getReferencesByAPI(host), null);
    const direct = await f.sources.semanticscholar.getReferencesResult({
      DOI: "10.5555/unlisted",
    });
    assert.equal(direct.status, "empty");
    assert.equal(direct.error, undefined);
  }
  const down = await fixture(() => failure(503));
  assert.equal(
    (await down.getReferencesByAPI(host)).error.kind,
    "unavailable",
    "an outage still offers a retry",
  );
});

test("S2 malformed, non-progressing and capped pages remain explicitly partial", async () => {
  const variants = [
    () => ({ data: {} }),
    () => ({ data: [], next: 2000 }),
    () => ({ data: [paper(1)], next: 2000 }),
    () => ({ data: [paper(2)], next: 1000 }),
    () => ({ data: [{ citedPaper: { paperId: "bad", authors: {} } }] }),
  ];
  for (const nextPage of variants) {
    const f = await fixture(({ url }) =>
      ok(
        Number(url.searchParams.get("offset")) === 0
          ? { data: [paper(1)], next: 1000 }
          : nextPage(),
      ),
    );
    const result = await f.sources.semanticscholar.getReferencesResult({
      s2: "origin",
    });
    assert.equal(result.status, "partial");
    assert.ok(result.items.length >= 1);
    assert.equal(result.nextOffset, 1000);
    assert.equal(result.error.recoverable, true);
  }
  const f = await fixture(({ url }) => {
    const offset = Number(url.searchParams.get("offset"));
    return ok({ data: [paper(offset)], next: offset + 1000 });
  });
  const capped = await f.sources.semanticscholar.getReferencesResult({
    s2: "origin",
  });
  assert.equal(capped.status, "partial");
  assert.equal(capped.items.length, 20);
  assert.equal(capped.nextOffset, 20000);
  assert.equal(f.calls.length, 20);
});

test("S2 completion and genuine empty pages are distinct from unavailability", async () => {
  const empty = await fixture(() => ok({ data: [] }));
  assert.equal(
    (await empty.sources.semanticscholar.getReferencesResult({ s2: "origin" }))
      .status,
    "empty",
  );
  const unavailable = await fixture(() => failure(429, "86400"));
  const result = await unavailable.sources.semanticscholar.getReferencesResult({
    s2: "origin",
  });
  assert.equal(result.status, "rate_limited");
  assert.equal(result.items.length, 0);
  assert.equal(result.nextOffset, 0);
  assert.ok(result.error.retryAt > Date.now());
});

test("when OpenAlex has given out all lists of the day, only lists without a key wait for the next", async () => {
  const f = await fixture(({ url, options }) =>
    url.pathname === "/works" && !options.headers?.Authorization
      ? failure(429, "36000")
      : ok({ id: "https://openalex.org/W1", title: "One paper", results: [] }),
  );
  const list = (DOI) => f.lookUpWorks([{ identifiers: { DOI } }]);
  assert.equal((await list("10.5555/a")).complete, false);
  assert.equal(
    (await f.getWorkFull({ DOI: "10.5555/a" }))?.ref.title,
    "One paper",
  );
  assert.equal((await list("10.5555/b")).complete, false);
  assert.equal(f.calls.length, 2, "the second list is not even asked for");
  // a key has an allowance of its own, and is mostly entered just then
  f.context.Zotero.Prefs.get = (name) =>
    name.endsWith("openAlexApiKey") ? "synthetic-key" : undefined;
  assert.equal((await list("10.5555/b")).complete, true);
});

test("a key for OpenAlex that is refused gets in nobody's way, and a wrong one isn't sent again", async () => {
  for (const [status, sentAgain] of [
    [401, 0],
    // not activated yet: the next request may find it is
    [403, 1],
  ]) {
    const logs = [];
    const f = await fixture(
      ({ options }) =>
        options.headers?.Authorization
          ? failure(status)
          : ok({ id: "https://openalex.org/W1", title: "One", results: [] }),
      { ztoolkit: { log: (...args) => logs.push(args.join(" ")) } },
    );
    let key = "synthetic-wrong";
    f.context.Zotero.Prefs.get = (name) =>
      name.endsWith("openAlexApiKey") ? key : undefined;
    const list = async (DOI) =>
      (await f.lookUpWorks([{ identifiers: { DOI } }])).complete;
    const sent = () =>
      f.calls
        .map(({ options }) => options.headers?.Authorization)
        .filter(Boolean);
    assert.equal(await list("10.5555/a"), true, `${status}`);
    assert.equal(sent().length, 1);
    assert.equal(await list("10.5555/b"), true);
    assert.equal(sent().length, 1 + sentAgain, `${status}`);
    assert.equal(
      (await f.getWorkFull({ DOI: "10.5555/a" }))?.ref.title,
      "One",
      "a single record as well",
    );
    key = "synthetic-other";
    const before = sent().length;
    assert.equal(await list("10.5555/c"), true);
    assert.deepEqual(sent().slice(before), [`Bearer ${key}`]);
    assert.ok(logs.length);
    assert.doesNotMatch(logs.join(" "), /synthetic-/);
  }
});

test("single records are asked for although an older Zest made all of OpenAlex wait", async () => {
  const f = await fixture(() =>
    ok({ id: "https://openalex.org/W1", title: "One paper" }),
  );
  // Up to 2.1.0 both plugins note the refusal of a list for the whole host.
  const quiet = Date.now() + 36_000_000;
  f.context.Zotero.__sharedRequestLimits = JSON.stringify({
    "api.openalex.org": { active: [], next: {}, quiet },
  });
  const work = await f.getWorkFull({ DOI: "10.5555/a" });
  assert.equal(work?.ref.title, "One paper");
});

test("Zest's requests and back-offs count as well, and no e-mail is made up", async () => {
  const f = await fixture(() => new Promise(() => {}));
  const record = (host, active, quiet = 0) =>
    (f.context.Zotero.__sharedRequestLimits = JSON.stringify({
      [host]: { active, next: {}, quiet },
    }));
  const later = Date.now() + 20_000;
  // Crossref lets somebody it doesn't know ask for one work at a time.
  record("api.crossref.org", [["zest1", later]]);
  const full = await f.http.getJSONResult(
    "https://api.crossref.org/works/10.1%2Fa",
    { totalTimeout: 20 },
  );
  assert.equal(full.error.kind, "deadline");
  record("api.openalex.org/records", [], later);
  const quiet = await f.http.getJSONResult(
    "https://api.openalex.org/works/W1",
    {
      totalTimeout: 20,
    },
  );
  assert.equal(quiet.ok, false);
  assert.equal(f.calls.length, 0);
});

test("requests leave only from the files that keep the limits", async () => {
  // The first has the queues and pauses of every source. The
  // translation has limits of its own. The others ask one service each, for
  // a click: the sign-in of CNKI, the test of a key and the AI review.
  const may = [
    "core/http.ts",
    "kit/translate.ts",
    "modules/apiTest.ts",
    "pdf/reviewProvider.ts",
    "sources/cnki.ts",
  ];
  const src = path.join(root, "src");
  const found = readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts"))
    .filter((file) =>
      /HTTP\.request\(|\bfetch\(|XMLHttpRequest|sendBeacon/.test(
        // what a comment says isn't done
        readFileSync(path.join(src, file), "utf8").replace(
          /\/\*[^]*?\*\/|^\s*\/\/.*$/gm,
          "",
        ),
      ),
    )
    .map((file) => file.replaceAll(path.sep, "/"));
  assert.deepEqual(found.sort(), may);
});

test("nothing that has to outlive a window is made by one", async () => {
  const src = path.join(root, "src");
  const name = String.raw`(?:XMLHttpRequest|AbortController|fetch)\b`;
  const byWindow = new RegExp(
    String.raw`\b(?:\w*[wW]in(?:dow)?|main|view|defaultView)\)?[!?]?\.${name}|getMainWindow\(\)[^;]{0,20}\.${name}|${name}[^;]{0,40}getMainWindow\(\)`,
  );
  const found = readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts"))
    .filter((file) =>
      byWindow.test(readFileSync(path.join(src, file), "utf8")),
    );
  assert.deepEqual(found, []);
});

let failed = 0;
for (const [name, run] of tests) {
  try {
    await run();
    console.log(`PASS ${name}`);
  } catch (error) {
    failed++;
    console.error(`FAIL ${name}`, error);
  }
}
console.log(
  `${tests.length - failed}/${tests.length} network regressions passed`,
);
process.exitCode = failed ? 1 : 0;
