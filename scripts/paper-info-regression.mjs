import console from "node:console";
import process from "node:process";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, URL } from "node:url";
import { setImmediate } from "node:timers";
import { transformSync } from "esbuild";

/**
 * What is known about one paper: how the answers of the sources and the
 * library become one record, and when somebody is asked. Synthetic metadata
 * only, without a real profile or network.
 */
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const pkg = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8"),
);
const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const tick = () => new Promise((resolve) => setImmediate(resolve));
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
const makeRef = (source = "pdf", fields = {}) => ({
  title: "Synthetic methods for reproducible reference metadata",
  authors: ["A. Synthetic", "B. Fixture", "C. Example"],
  identifiers: { DOI: "10.5555/synthetic" },
  source,
  ...fields,
});
const remote = (info) => ({ info, kind: "remote" });
const library = (info) => ({ info, kind: "library" });

function environment() {
  const errors = [];
  /** What the sources can be asked about any paper. */
  const sources = { thunks: [] };
  const abstracts = {
    cachedAbstract: () => null,
    fetchAbstract: async () => null,
    getFreeCopy: async () => null,
  };
  /** The library item of a paper. */
  const items = new Map();
  const Zotero = {
    DataDirectory: { dir: "/synthetic" },
    Tags: { getColor: () => false },
  };
  const globals = {
    Zotero,
    ztoolkit: { log: (...args) => errors.push(args) },
    URL,
    PathUtils: { join: path.join },
    IOUtils: { exists: async () => false },
  };
  const load = (file, imports = {}, extra = "") => {
    const code = transformSync(
      fs.readFileSync(path.join(root, file), "utf8") + extra,
      { loader: "ts", format: "cjs", target: "es2022" },
    ).code;
    const module = { exports: {} };
    new Function("module", "exports", "require", ...Object.keys(globals), code)(
      module,
      module.exports,
      (name) => {
        if (name === "../../package.json") return pkg;
        assert.ok(name in imports, `${file}: unmocked ${name}`);
        return imports[name];
      },
      ...Object.values(globals),
    );
    return module.exports;
  };
  const text = load("src/core/text.ts");
  const types = load("src/core/types.ts");
  const metadata = load("src/core/popupMetadata.ts", {
    "./text": text,
    "./abstractText": load("src/core/abstractText.ts"),
    "./types": types,
  });
  const windowTools = {
    setTimeout: (callback, ms = 0) => {
      // A source is not slow here unless a test holds it back.
      if (ms < 1000) globalThis.queueMicrotask(callback);
      return 1;
    },
    clearTimeout: () => {},
  };
  const storage = load(
    "src/core/storage.ts",
    {
      "./text": text,
      "./paperFiles": load("src/core/paperFiles.ts", {
        "../utils/window": windowTools,
      }),
    },
    "\nexport { sanitizeRef };\n",
  );
  /** What is on disk, by the paper. */
  const disk = new Map();
  const model = load("src/model/paperInfo.ts", {
    "./answers": {
      savedAnswers: async (ref) => disk.get(ref.identifiers.DOI),
      keepAnswers: async (ref, answers) =>
        disk.set(ref.identifiers.DOI, { answers: [...answers], fresh: true }),
    },
    "../core/popupMetadata": metadata,
    "../core/subject": load("src/core/subject.ts", {
      "./storage": storage,
      "./text": text,
    }),
    "../core/text": text,
    "../sources": { infoCandidates: () => sources },
    "../sources/abstract": {
      cachedAbstract: (ref) => abstracts.cachedAbstract(ref),
      fetchAbstract: (ref) => abstracts.fetchAbstract(ref),
    },
    "../sources/cnki": { isUnverified: () => false },
    "../sources/unpaywall": {
      getFreeCopy: (doi) => abstracts.getFreeCopy(doi),
    },
    "../utils/window": windowTools,
    "./holdings": {
      holdingOf: (ref) => ({ item: items.get(ref), linked: false }),
    },
  });
  /** Look at a paper until `stop`; what the watcher is told is in `news`. */
  const watch = (ref) => {
    const news = [];
    return { news, stop: model.watchPaper(ref, (one) => news.push(one)) };
  };
  return {
    ...metadata,
    ...model,
    watch,
    load,
    text,
    types,
    storage,
    sources,
    abstracts,
    items,
    errors,
    disk,
    Zotero,
  };
}

/** A paper of the library, as far as the card reads it. */
const libraryItem = (fields, { authors = [], tags = [], ...rest } = {}) => ({
  id: 9,
  libraryID: 3,
  deleted: false,
  isRegularItem: () => true,
  getField: (key) => fields[key] || "",
  getCreatorsJSON: () =>
    authors.map(([firstName, lastName]) => ({
      creatorType: "author",
      firstName,
      lastName,
    })),
  getTags: () => tags,
  ...rest,
});

// ---------- many answers, one record ----------

test("PubMed XML-decoded abstract remains plain text", () => {
  const info = makeRef("pubmed", {
    abstract:
      "METHODS: Use <threshold> & preserve comparisons.\n\nRESULTS: Synthetic text.",
  });
  const result = environment().mergePopupMetadata(makeRef(), [remote(info)]);
  assert.equal(result.info.abstract, info.abstract);
});

test("fusion is deterministic under every source arrival permutation", () => {
  const { mergePopupMetadata: merge } = environment();
  const candidates = [
    remote(
      makeRef("openalex", {
        abstract: "Synthetic complete OpenAlex abstract.",
        citationCount: 80,
      }),
    ),
    remote(
      makeRef("crossref", {
        title: "Synthetic publisher title",
        abstract: "Synthetic registered abstract.",
        year: "2021",
      }),
    ),
    remote(makeRef("semanticscholar", { citationCount: 100 })),
    library(
      makeRef("zotero", {
        title: "Curated synthetic title",
        authors: ["Curated First", "Curated Last"],
        libItemID: 7,
      }),
    ),
  ];
  const permutations = (values) =>
    values.length
      ? values.flatMap((value, index) =>
          permutations(values.filter((_, i) => i !== index)).map((rest) => [
            value,
            ...rest,
          ]),
        )
      : [[]];
  const expected = merge(makeRef(), candidates);
  for (const order of permutations(candidates))
    assert.deepEqual(merge(makeRef(), order), expected);
  assert.equal(expected.info.title, "Curated synthetic title");
  assert.equal(expected.info.citationCount, 80);
});

test("shared DOI, PMID and arXiv conflicts veto a matching title", () => {
  const { samePopupPaper } = environment();
  for (const key of ["DOI", "PMID", "arXiv"])
    assert.equal(
      samePopupPaper(
        makeRef("pdf", { identifiers: { [key]: "one" } }),
        makeRef("crossref", { identifiers: { [key]: "two" } }),
      ),
      false,
    );
  assert.equal(
    samePopupPaper(
      makeRef("pdf", { identifiers: { arXiv: "2401.12345v1" } }),
      makeRef("arxiv", { identifiers: { arXiv: "2401.12345v3" } }),
    ),
    true,
  );
});

test("title-search results require exact normalized titles even with a returned DOI", () => {
  const { mergePopupMetadata: merge } = environment();
  const other = remote(
    makeRef("crossref", {
      title: "Review of synthetic methods for reproducible reference metadata",
      abstract: "About another paper.",
    }),
  );
  assert.equal(merge(makeRef(), [other], true).info.abstract, undefined);
  assert.equal(
    merge(makeRef(), [other]).info.abstract,
    "About another paper.",
    "the same DOI is enough where a DOI was asked for",
  );
});

test("conflicting new identifiers cannot join through a title-only baseline", () => {
  const { mergePopupMetadata: merge } = environment();
  const a = remote(
    makeRef("crossref", {
      identifiers: { DOI: "10.5555/a" },
      abstract: "Selected synthetic abstract.",
    }),
  );
  const b = remote(
    makeRef("openalex", {
      identifiers: { DOI: "10.5555/b" },
      abstract: "Wrong synthetic abstract.",
      retracted: true,
    }),
  );
  const { info } = merge(makeRef("pdf", { identifiers: {} }), [b, a], true);
  assert.equal(info.identifiers.DOI, "10.5555/a");
  assert.equal(info.abstract, "Selected synthetic abstract.");
  assert.equal(info.retracted, undefined);
});

test("curated fields win and missing fields are supplied by a consistent source", () => {
  const { mergePopupMetadata: merge } = environment();
  const { info, abstractSource } = merge(makeRef(), [
    library(
      makeRef("zotero", {
        year: "2020",
        publishDate: "2020",
        abstract: "Curated complete synthetic abstract.",
        primaryVenue: "",
        libItemID: 3,
      }),
    ),
    remote(
      makeRef("crossref", {
        year: "2021",
        publishDate: "2021-02-13",
        primaryVenue: "Synthetic Journal",
        abstract: "Different synthetic abstract.",
      }),
    ),
  ]);
  assert.equal(info.year, "2020");
  assert.equal(info.publishDate, "2020");
  assert.equal(info.primaryVenue, "Synthetic Journal");
  assert.equal(info.abstract, "Curated complete synthetic abstract.");
  assert.equal(abstractSource, "zotero");
});

test("one complete abstract is selected without concatenation or rewriting", () => {
  const { mergePopupMetadata: merge } = environment();
  const complete =
    "Synthetic background. Synthetic methods. Synthetic results. Synthetic conclusion.";
  const result = merge(makeRef(), [
    remote(makeRef("pubmed", { abstract: "Synthetic clipped text..." })),
    remote(makeRef("openalex", { abstract: complete })),
    remote(makeRef("semanticscholar", { abstract: "Another clipped text…" })),
  ]);
  assert.equal(result.info.abstract, complete);
  assert.equal(result.abstractSource, "openalex");
});

test("raw citation is never reported as an abstract", () => {
  const { mergePopupMetadata: merge } = environment();
  const text = "Synthetic A. Synthetic title. Example 1986;7:13-16.";
  const result = merge(makeRef("pdf", { text }), []);
  assert.equal(result.info.text, text);
  assert.equal(result.info.abstract, undefined);
  assert.equal(result.abstractSource, undefined);
});

test("author lists stay complete; without named roles the ends of the byline count", () => {
  const { mergePopupMetadata: merge } = environment();
  const authors = Array.from(
    { length: 80 },
    (_, i) => `Synthetic Author ${i + 1}`,
  );
  const result = merge(makeRef("pdf", { authors }), []);
  assert.deepEqual(result.info.authors, authors);
  assert.deepEqual(result.firstAuthors, [authors[0]]);
  assert.deepEqual(result.lastAuthors, [authors.at(-1)]);
  assert.deepEqual(result.correspondingAuthors, []);
  assert.equal(result.firstAuthorsByOrder, true);
});

test("explicit co-first and co-corresponding groups survive without last-author inference", () => {
  const { mergePopupMetadata: merge } = environment();
  const result = merge(makeRef(), [
    remote(
      makeRef("pubmed", {
        firstAuthors: ["A. Synthetic", "B. Fixture"],
        correspondingAuthors: ["A. Synthetic", "C. Example"],
      }),
    ),
  ]);
  assert.deepEqual(result.firstAuthors, ["A. Synthetic", "B. Fixture"]);
  assert.deepEqual(result.correspondingAuthors, ["A. Synthetic", "C. Example"]);
  assert.deepEqual(result.lastAuthors, []);
  assert.equal(result.firstAuthorsByOrder, false);
});

test("a sole author is not duplicated as an unlabeled last author", () => {
  const result = environment().mergePopupMetadata(
    makeRef("pdf", { authors: ["Single Synthetic"] }),
    [],
  );
  assert.deepEqual(result.firstAuthors, ["Single Synthetic"]);
  assert.deepEqual(result.lastAuthors, []);
});

test("an abbreviated citation byline never claims its last known author is last", () => {
  const { mergePopupMetadata: merge } = environment();
  for (const last of ["Baade PD et al.", "Baade PD 等", "等", "…"]) {
    const authors = ["Chen W", "Zheng R", last];
    const result = merge(makeRef("pdf", { authors }), []);
    assert.deepEqual(result.info.authors, authors);
    assert.deepEqual(result.firstAuthors, ["Chen W"]);
    assert.deepEqual(result.lastAuthors, []);
  }
  assert.deepEqual(
    merge(makeRef("pdf", { authors: ["Robins et al."] }), []).firstAuthors,
    ["Robins"],
  );
});

test("different byline entries with identical names are preserved", () => {
  const result = environment().mergePopupMetadata(
    makeRef("crossref", { authors: ["Wei Wang", "Wei Wang"] }),
    [],
  );
  assert.deepEqual(result.info.authors, ["Wei Wang", "Wei Wang"]);
  assert.deepEqual(result.lastAuthors, ["Wei Wang"]);
});

test("counts are never summed or selected by largest value, and the list keeps its own", () => {
  const { mergePopupMetadata: merge } = environment();
  const answers = [
    remote(
      makeRef("semanticscholar", { citationCount: 1500, referenceCount: 20 }),
    ),
    remote(makeRef("openalex", { citationCount: 0 })),
    remote(makeRef("crossref", { citationCount: 4 })),
  ];
  const fresh = merge(makeRef(), answers);
  assert.equal(fresh.info.citationCount, 0);
  assert.equal(fresh.citationSource, "openalex");
  assert.equal(fresh.info.referenceCount, 20);
  assert.equal(fresh.referenceSource, "semanticscholar");
  // The row and its card never show two different numbers.
  const listed = merge(
    makeRef("crossref", { citationCount: 7, countedBy: "openalex" }),
    answers,
  );
  assert.equal(listed.info.citationCount, 7);
  assert.equal(listed.citationSource, "openalex");
  // Crossref has the list of references that the publisher deposited.
  const deposited = merge(makeRef(), [
    ...answers,
    remote(makeRef("crossref", { referenceCount: 31, year: "2020" })),
  ]);
  assert.equal(deposited.info.referenceCount, 31);
});

test("links are the full text, the paper, PubMed and Scholar, in that order", () => {
  const links = environment().popupLinks(
    makeRef("crossref", {
      identifiers: {
        DOI: "https://doi.org/10.5555/synthetic",
        PMID: "12345678",
      },
      oaUrl: "https://example.test/synthetic.pdf",
      libItemID: 7,
    }),
  );
  assert.deepEqual(
    links.map(({ kind, url }) => [kind, url]),
    [
      ["pdf", "https://example.test/synthetic.pdf"],
      ["doi", "https://doi.org/10.5555%2Fsynthetic"],
      ["pubmed", "https://pubmed.ncbi.nlm.nih.gov/12345678/"],
      [
        "scholar",
        `https://scholar.google.com/scholar?q=${encodeURIComponent(makeRef().title)}`,
      ],
    ],
  );
});

test("malformed and OS-handler links are discarded, not launched", () => {
  const { popupLinks, popupURL } = environment();
  for (const value of [
    "javascript:alert(1)",
    "file:///tmp/paper.pdf",
    "smb://share/paper",
    "https://",
    "http://[",
    "https://good.test/ bad",
    "data:text/plain,x",
  ])
    assert.equal(popupURL(value), undefined);
  assert.deepEqual(
    popupLinks(
      makeRef("pdf", {
        identifiers: { CNKI: "file:///tmp/x", PMID: "../../unsafe" },
        title: "",
        url: "smb://share",
        oaUrl: "javascript:alert(1)",
      }),
    ),
    [],
  );
});

test("a cached library ID is not exposed without a validated library candidate", () => {
  const { mergePopupMetadata: merge } = environment();
  const result = merge(makeRef("pdf", { libItemID: 12 }), [
    library(
      makeRef("zotero", {
        identifiers: { DOI: "10.5555/different" },
        libItemID: 12,
      }),
    ),
  ]);
  assert.equal(result.info.libItemID, undefined);
});

test("same-source byline updates retain their own completeness and reject incompatible name expansion", () => {
  const { mergePopupSource: merge } = environment();
  const partial = makeRef("pubmed", {
    authors: ["Carter PJ"],
    authorsTruncated: true,
  });
  const complete = makeRef("pubmed", {
    authors: ["Paul J Carter", "Peter D Senter"],
  });
  const result = merge(partial, complete);
  assert.equal(result.authorsTruncated, undefined);
  assert.deepEqual(result.authors, complete.authors);
  assert.deepEqual(merge(complete, partial).authors, complete.authors);
  assert.deepEqual(
    merge(complete, { ...partial, authorsTruncated: undefined }).authors,
    complete.authors,
  );
  const conflict = makeRef("pubmed", { authors: ["Carter Q", "Senter PD"] });
  assert.deepEqual(merge(complete, conflict).authors, conflict.authors);
});

test("storage preserves all names and explicit roles while sanitizing their types", () => {
  const { sanitizeRef } = environment().storage;
  const authors = Array.from({ length: 80 }, (_, i) => `Synthetic ${i}`);
  const result = sanitizeRef(
    makeRef("pubmed", {
      authors,
      firstAuthors: ["A", 7, null, "<i>B</i>"],
      correspondingAuthors: [false, "C"],
      libItemID: 42,
    }),
  );
  assert.equal(result.authors.length, 80);
  assert.deepEqual(result.firstAuthors, ["A", "B"]);
  assert.deepEqual(result.correspondingAuthors, ["C"]);
  assert.equal(result.libItemID, undefined);
});

test("OpenAlex keeps explicit co-corresponding flags and never guesses from last position", () => {
  const env = environment();
  const { mapWork } = env.load(
    "src/sources/openalex.ts",
    {
      "../utils/credentials": { getSecret: async () => "" },
      "../utils/prefs": {},
      "../core/text": env.text,
      "../core/http": {},
      "../core/related": env.load("src/core/related.ts"),
      "../core/types": env.types,
      "../utils/locale": { getString: (key) => key },
    },
    "\nexport { mapWork };\n",
  );
  const author = (name, position, corresponding) => ({
    author: { display_name: name },
    author_position: position,
    is_corresponding: corresponding,
  });
  const result = mapWork({
    id: "https://openalex.org/W123",
    title: "Synthetic work",
    authorships: [
      author("First", "first", true),
      author("Middle", "middle", true),
      author("Last", "last", false),
    ],
  });
  assert.deepEqual(result.correspondingAuthors, ["First", "Middle"]);
  assert.equal(result.firstAuthors, undefined);
  assert.deepEqual(result.authors, ["First", "Middle", "Last"]);
});

// ---------- who is asked, and when ----------

test("a paper is there at once, grows with each answer, and nobody is asked for more than is missing", async () => {
  const env = environment();
  env.sources.thunks = [
    async () =>
      makeRef("openalex", {
        citationCount: 42,
        correspondingAuthors: ["B. Fixture"],
        oaUrl: "https://example.test/fulltext",
      }),
    async () => {
      throw new Error("one source is down");
    },
    async () =>
      makeRef("crossref", {
        primaryVenue: "Synthetic Journal",
        abstract: "Synthetic remote abstract.",
      }),
    async () => assert.fail("everything is known by now"),
  ];
  const ref = makeRef("pdf", { text: "Synthetic raw citation." });
  const { news, stop } = env.watch(ref);
  const first = env.infoOf(ref);
  assert.equal(first.asking, true);
  assert.equal(first.info.title, ref.title);
  assert.equal(first.info.abstract, undefined);
  await tick();
  assert.equal(news.filter(Boolean).length, 1, "the row can show a count");
  const { info, asking, ...found } = env.infoOf(ref);
  assert.equal(asking, false);
  assert.equal(info.abstract, "Synthetic remote abstract.");
  assert.equal(info.primaryVenue, "Synthetic Journal");
  assert.equal(info.oaUrl, "https://example.test/fulltext");
  assert.equal(found.abstractSource, "crossref");
  assert.deepEqual(found.correspondingAuthors, ["B. Fixture"]);
  assert.deepEqual([ref.citationCount, ref.countedBy], [42, "openalex"]);
  assert.equal(env.errors.length, 1, "a source that fails is only logged");
  stop();
});

test("someone who has left hears nothing, and finds the late answer when they return", async () => {
  const env = environment();
  const slow = deferred();
  let calls = 0;
  env.sources.thunks = [];
  env.abstracts.fetchAbstract = () => {
    calls++;
    return slow.promise;
  };
  const ref = makeRef("pdf", { text: "Synthetic citation." });
  const other = makeRef("pdf", {
    title: "Another synthetic reference",
    identifiers: { DOI: "10.5555/other" },
  });
  const first = env.watch(ref);
  await tick();
  const heard = first.news.length;
  first.stop();
  env.abstracts.fetchAbstract = async () => null;
  const second = env.watch(other);
  slow.resolve(
    makeRef("europepmc", { abstract: "A verified abstract that came late." }),
  );
  await tick();
  assert.equal(first.news.length, heard);
  assert.equal(env.infoOf(other).info.abstract, undefined);
  second.stop();
  const again = env.watch(ref);
  assert.equal(
    env.infoOf(ref).info.abstract,
    "A verified abstract that came late.",
  );
  await tick();
  assert.equal(calls, 1, "what is known isn't asked again");
  again.stop();
});

test("what was answered once comes from disk, also for another list and after a restart", async () => {
  const env = environment();
  let calls = 0;
  env.sources.thunks = [
    async () => {
      calls++;
      return makeRef("openalex", { abstract: "Known.", citationCount: 7 });
    },
  ];
  env.watch(makeRef()).stop();
  await tick();
  assert.equal(calls, 0, "who only passed by asks nobody");
  env.watch(makeRef());
  await tick();
  const again = makeRef();
  env.watch(again);
  await tick();
  assert.equal(calls, 1);
  assert.equal(env.infoOf(again).info.abstract, "Known.");
  assert.equal(again.citationCount, 7);
  // Counts grow old: they are shown, and looked up once more.
  env.disk.get("10.5555/synthetic").fresh = false;
  env.watch(makeRef());
  await tick();
  assert.equal(calls, 2);
});

test("what failed gets another chance at the next look", async () => {
  const env = environment();
  let calls = 0;
  env.abstracts.fetchAbstract = async () => {
    if (++calls === 1) throw new Error("offline");
    return makeRef("pubmed", { abstract: "Found at last." });
  };
  const ref = makeRef();
  const first = env.watch(ref);
  await tick();
  assert.equal(calls, 1, "one look asks once");
  assert.equal(env.infoOf(ref).info.abstract, undefined);
  first.stop();
  env.watch(ref);
  await tick();
  assert.equal(calls, 2);
  assert.equal(env.infoOf(ref).info.abstract, "Found at last.");
});

test("a retraction reaches the row, where adding asks first from then on", async () => {
  const env = environment();
  env.sources.thunks = [async () => makeRef("openalex", { retracted: true })];
  const ref = makeRef("crossref", { citationCount: 3 });
  const { news } = env.watch(ref);
  await tick();
  assert.equal(ref.retracted, true);
  assert.equal(env.infoOf(ref).info.retracted, true);
  assert.equal(news.filter(Boolean).length, 1);
  // Nothing new for the row: only the card is painted again.
  const plain = makeRef("crossref", {
    identifiers: { DOI: "10.5555/plain" },
    citationCount: 3,
  });
  env.sources.thunks = [
    async () => ({ ...plain, source: "openalex", citationCount: 9 }),
  ];
  const quiet = env.watch(plain);
  await tick();
  assert.ok(quiet.news.length && !quiet.news.includes(true));
  assert.equal(plain.citationCount, 3);
});

test("the abstract is not looked for where there is one, and another paper's is refused", async () => {
  const env = environment();
  let calls = 0;
  env.abstracts.fetchAbstract = async () => {
    calls++;
    return makeRef("europepmc", {
      identifiers: { DOI: "10.5555/wrong" },
      abstract: "Wrong paper.",
    });
  };
  env.watch(makeRef("crossref", { abstract: "Already supplied." }));
  await tick();
  assert.equal(calls, 0);
  const ref = makeRef("pdf", { text: "Original citation." });
  env.watch(ref);
  await tick();
  assert.equal(calls, 1);
  assert.equal(env.infoOf(ref).info.abstract, undefined);
});

test("abstract and record of the same source add up in either order", async () => {
  for (const abstractFirst of [true, false]) {
    const env = environment();
    const abstract = deferred(),
      summary = deferred();
    env.abstracts.fetchAbstract = () => abstract.promise;
    env.sources.thunks = [() => summary.promise];
    const ref = makeRef();
    env.watch(ref);
    await tick();
    const give = [
      () =>
        abstract.resolve({
          identifiers: { DOI: "10.5555/synthetic" },
          authors: [],
          source: "pubmed",
          abstract: "Verified abstract.",
        }),
      () =>
        summary.resolve(
          makeRef("pubmed", {
            primaryVenue: "Rich Journal",
            publishDate: "2024-02-10",
            correspondingAuthors: ["C. Example"],
          }),
        ),
    ];
    if (!abstractFirst) give.reverse();
    for (const answer of give) {
      answer();
      await tick();
    }
    const { info, correspondingAuthors } = env.infoOf(ref);
    assert.equal(info.abstract, "Verified abstract.");
    assert.equal(info.primaryVenue, "Rich Journal");
    assert.deepEqual(correspondingAuthors, ["C. Example"]);
  }
});

test("compatible full names survive a shorter record of the same source in either order", async () => {
  for (const fullFirst of [true, false]) {
    const env = environment();
    const abstract = deferred(),
      summary = deferred();
    env.abstracts.fetchAbstract = () => abstract.promise;
    env.sources.thunks = [() => summary.promise];
    const ref = makeRef();
    env.watch(ref);
    await tick();
    const give = [
      () =>
        abstract.resolve(
          makeRef("pubmed", {
            authors: ["Paul J Carter", "Peter D Senter"],
            abstract: "Verified full article abstract.",
          }),
        ),
      () =>
        summary.resolve(
          makeRef("pubmed", { authors: ["Carter PJ", "Senter PD"] }),
        ),
    ];
    if (!fullFirst) give.reverse();
    for (const answer of give) {
      answer();
      await tick();
    }
    const { firstAuthors, lastAuthors } = env.infoOf(ref);
    assert.deepEqual(firstAuthors, ["Paul J Carter"]);
    assert.deepEqual(lastAuthors, ["Peter D Senter"]);
  }
});

test("an abstract is looked for by what the sources said about the paper", async () => {
  const env = environment();
  const base = makeRef("pdf", {
    identifiers: {},
    authors: [],
    year: "2024",
    text: "Original citation.",
  });
  let calls = 0;
  env.abstracts.fetchAbstract = async (ref) => {
    calls++;
    return ref.authors.length
      ? { ...ref, source: "europepmc", abstract: "Verified by title." }
      : null;
  };
  env.sources.thunks = [
    async () => ({ ...base, source: "crossref", authors: ["A. Synthetic"] }),
  ];
  env.watch(base);
  await tick();
  assert.equal(calls, 1);
  assert.equal(env.infoOf(base).info.abstract, "Verified by title.");
});

test("a free copy is looked for last, once, and only where OpenAlex was silent", async () => {
  const env = environment();
  const asked = [];
  const free = (oaUrl) => async (doi) => {
    asked.push(doi);
    return {
      identifiers: { DOI: doi },
      title: makeRef().title,
      authors: [],
      source: "unpaywall",
      oaUrl,
    };
  };
  const look = async (ref) => {
    const { stop } = env.watch(ref);
    await tick();
    stop();
    return env.infoOf(ref).info;
  };
  const paper = (name, fields = {}) =>
    makeRef("pdf", { identifiers: { DOI: `10.5555/${name}` }, ...fields });
  const answer = (name, fields) => {
    env.sources.thunks = [
      async () => ({ ...paper(name), source: "crossref", ...fields }),
    ];
  };
  env.abstracts.getFreeCopy = free("https://example.test/free.pdf");
  env.abstracts.fetchAbstract = async () => {
    asked.push("abstract");
    return null;
  };
  env.sources.thunks = [async () => null];
  const found = await look(paper("silent"));
  assert.equal(found.oaUrl, "https://example.test/free.pdf");
  assert.deepEqual(asked.splice(0), ["abstract", "10.5555/silent"]);
  // It is kept with the other answers, and lasts longer than they do.
  env.abstracts.fetchAbstract = async () => null;
  env.disk.get("10.5555/silent").fresh = false;
  const again = await look(paper("silent"));
  assert.equal(again.oaUrl, "https://example.test/free.pdf");
  assert.deepEqual(asked, []);
  // So is the answer that there is none.
  env.abstracts.getFreeCopy = free(undefined);
  answer("closed", {});
  await look(paper("closed"));
  await look(paper("closed"));
  assert.deepEqual(asked.splice(0), ["10.5555/closed"]);

  answer("known", { oaUrl: "https://example.test/known" });
  await look(paper("known"));
  answer("answered", {
    identifiers: { DOI: "10.5555/answered", openAlex: "W1" },
  });
  await look(paper("answered"));
  env.sources.thunks = [];
  await look(paper("nameless", { identifiers: { PMID: "1" } }));
  const slow = deferred();
  env.sources.thunks = [() => slow.promise];
  const left = env.watch(paper("left"));
  await tick();
  left.stop();
  slow.resolve({ ...paper("left"), source: "crossref" });
  await tick();
  assert.deepEqual(asked, []);
});

// ---------- the library ----------

test("the library's record counts, with all authors and no more of the date than it has", () => {
  const env = environment();
  const ref = makeRef("pdf");
  env.items.set(
    ref,
    libraryItem(
      {
        title: "Curated synthetic title",
        DOI: "10.5555/synthetic",
        date: "1986",
        year: "1986",
        abstractNote: "Curated synthetic abstract.",
        publicationTitle: "Synthetic Methods",
      },
      {
        authors: [
          ["First", "Synthetic"],
          ["Last", "Synthetic"],
        ],
      },
    ),
  );
  const { info, firstAuthors, lastAuthors, abstractSource } = env.infoOf(ref);
  assert.equal(info.title, "Curated synthetic title");
  assert.equal(info.primaryVenue, "Synthetic Methods");
  assert.deepEqual([info.year, info.publishDate], ["1986", "1986"]);
  assert.deepEqual(firstAuthors, ["First Synthetic"]);
  assert.deepEqual(lastAuthors, ["Last Synthetic"]);
  assert.equal(info.libItemID, 9);
  assert.equal(abstractSource, "zotero");
});

test("an item that has become another paper or was deleted adds nothing", () => {
  for (const [fields, rest] of [
    [{ title: "Unrelated local record", DOI: "10.5555/other" }, {}],
    [{ title: makeRef().title, DOI: "10.5555/synthetic" }, { deleted: true }],
  ]) {
    const env = environment();
    const ref = makeRef("pdf");
    env.items.set(
      ref,
      libraryItem(fields, { tags: [{ tag: "Own" }], ...rest }),
    );
    const { info, tags } = env.infoOf(ref);
    assert.equal(info.title, ref.title);
    assert.equal(info.libItemID, undefined);
    assert.deepEqual(tags, []);
  }
});

test("the user's own tags come with their colour, those of an import only if they have one", () => {
  const env = environment();
  const asked = [];
  env.Zotero.Tags.getColor = (libraryID, name) => {
    asked.push(libraryID);
    if (name === "Unloaded") throw new Error("tag colors not loaded");
    return ["Priority", "Marked"].includes(name)
      ? { color: "#FF8C19", position: 0 }
      : false;
  };
  const ref = makeRef("pdf");
  env.items.set(
    ref,
    libraryItem(
      { DOI: "10.5555/synthetic" },
      {
        tags: [
          { tag: "Plain" },
          { tag: "Keyword", type: 1 },
          { tag: "Unloaded" },
          { tag: "Marked", type: 1 },
          { tag: "Priority" },
        ],
      },
    ),
  );
  assert.deepEqual(
    env.infoOf(ref).tags.map(({ text, color }) => [text, color]),
    [
      ["Marked", "#FF8C19"],
      ["Priority", "#FF8C19"],
      ["Plain", undefined],
      ["Unloaded", undefined],
    ],
  );
  assert.ok(asked.every((id) => id === 3));
});

let failed = 0;
for (const [name, fn] of tests) {
  try {
    await fn();
    console.log(`PASS ${name}`);
  } catch (error) {
    failed++;
    console.error(`FAIL ${name}\n`, error);
  }
}
console.log(
  `${tests.length - failed}/${tests.length} paper information regressions passed`,
);
if (failed) process.exitCode = 1;
