import assert from "node:assert/strict";
import console from "node:console";
import fs from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, URL } from "node:url";
import { build } from "esbuild";
import { DOMParser } from "@xmldom/xmldom";
import { setTimeout, clearTimeout } from "node:timers";

// Production modules with synthetic, offline Zotero/API fixtures only.
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const tests = [];
const test = (name, run) => tests.push([name, run]);
async function load(file, extra = "", zotero = {}, globals = {}) {
  const compiled = await build({
    stdin: {
      contents: (await fs.readFile(path.join(root, file), "utf8")) + extra,
      resolveDir: path.dirname(path.join(root, file)),
      loader: "ts",
    },
    bundle: true,
    write: false,
    format: "cjs",
    platform: "node",
    logLevel: "silent",
  });
  const context = vm.createContext({
    setTimeout,
    clearTimeout,
    module: { exports: {} },
    URL,
    console,
    Zotero: {
      getMainWindow: () => ({ closed: false, setTimeout, clearTimeout }),
      DataDirectory: { dir: "/synthetic" },
      Prefs: { get: () => undefined },
      Libraries: { userLibraryID: 1 },
      Promise: { delay: async () => {} },
      ...zotero,
    },
    addon: { data: {} },
    ztoolkit: { log: () => {}, getDOMParser: () => new DOMParser() },
    PathUtils: { join: path.join },
    IOUtils: { exists: async () => false },
    Components: { utils: { isDeadWrapper: () => false } },
    ...globals,
  });
  vm.runInContext(compiled.outputFiles[0].text, context);
  return context.module.exports;
}
const ref = (extra = {}) => ({
  identifiers: {},
  title: "Synthetic clinical article with enough title evidence",
  text: "Molina JR. Synthetic clinical article with enough title evidence. Source Journal. 2008;12:100.",
  authors: ["Molina JR"],
  year: "2008",
  ...extra,
});

test("author names preserve initials, particles, comma forms, suffixes and single-field groups", async () => {
  const { parseAuthorName, authorFamilyName } = await load(
    "src/core/authorNames.ts",
  );
  for (const [name, expected] of [
    ["Molina JR", { firstName: "JR", lastName: "Molina" }],
    ["Julian R. Molina", { firstName: "Julian R.", lastName: "Molina" }],
    ["Molina, Julian R.", { firstName: "Julian R.", lastName: "Molina" }],
    ["de la Cruz A B", { firstName: "A B", lastName: "de la Cruz" }],
    ["Alice van der Waals", { firstName: "Alice", lastName: "van der Waals" }],
    ["John Smith, Jr.", { firstName: "John", lastName: "Smith Jr." }],
    ["王小明", { lastName: "王小明", fieldMode: 1 }],
    [
      "The Clinical Trial Consortium",
      { lastName: "The Clinical Trial Consortium", fieldMode: 1 },
    ],
    ["Molina JR et al.", { firstName: "JR", lastName: "Molina" }],
    ["LI Y", { lastName: "LI Y", fieldMode: 1 }],
    ["CHU AB", { lastName: "CHU AB", fieldMode: 1 }],
    ["CHU A B", { lastName: "CHU A B", fieldMode: 1 }],
    ["LI, Y", { firstName: "Y", lastName: "LI" }],
    // as a citation is split, without the last full stop
    ["Siegel R.L", { firstName: "R.L", lastName: "Siegel" }],
    ["Pignon J.-P", { firstName: "J.-P", lastName: "Pignon" }],
    ["J.-P. Pignon", { firstName: "J.-P.", lastName: "Pignon" }],
  ])
    assert.deepEqual(
      JSON.parse(JSON.stringify(parseAuthorName(name))),
      expected,
      name,
    );
  for (const name of ["et al.", "...", "…", "等", ""])
    assert.equal(parseAuthorName(name), undefined);
  assert.equal(authorFamilyName("John Smith Jr."), "Smith");
});

test("fusion corroborates the same author with given-family and surname-initials formats", async () => {
  const { fuseReferences } = await load("src/core/fuse.ts");
  for (const name of ["Julian R Molina", "Molina JR", "Molina, Julian R"]) {
    const result = await fuseReferences(
      [ref()],
      [ref({ authors: [name], identifiers: { DOI: "10.5555/right" } })],
      "semanticscholar",
    );
    assert.equal(result.stats.title, 1, name);
    assert.equal(result.refs[0].identifiers.DOI, "10.5555/right");
  }
  const wrong = await fuseReferences(
    [ref()],
    [
      ref({
        authors: ["Julian R Other"],
        identifiers: { DOI: "10.5555/wrong" },
      }),
    ],
    "semanticscholar",
  );
  assert.equal(wrong.refs[0].identifiers.DOI, undefined);
});

const fusionFixture = () =>
  load("src/core/fuse.ts", '\nexport { refTextToInfo } from "./text";\n');
const datedTitle = "Clinical progress in oncology during 2020";
const citation = `Smith J. ${datedTitle}. J Clin Oncol. 2024;12:45-52.`;
const candidate = (extra = {}) => ({
  title: datedTitle,
  year: "2024",
  authors: ["Smith J"],
  identifiers: { DOI: "10.5555/actual" },
  ...extra,
});

for (const [label, contradiction] of [
  ["a year in the title is not the publication year", { year: "2020" }],
  ["Li embedded in Clinical is not the first author", { authors: ["Li X"] }],
]) {
  test(`fusion rejects a same-title record when ${label}`, async () => {
    const { refTextToInfo, fuseReferences } = await fusionFixture();
    const pdf = refTextToInfo(citation);
    assert.equal(pdf.year, "2024");
    assert.equal(pdf.authors[0], "Smith J");
    const result = await fuseReferences(
      [pdf],
      [candidate(contradiction)],
      "crossref",
    );
    assert.equal(result.refs[0].identifiers.DOI, undefined);
    assert.equal(result.refs[0].year, "2024");
    assert.equal(result.refs[0].authors[0], "Smith J");
    assert.equal(result.stats.unmatched, 1);
  });
}

test("fusion accepts a matching short surname or missing API byline with exact title and year", async () => {
  const { refTextToInfo, fuseReferences } = await fusionFixture();
  for (const authors of [["Li X"], []]) {
    const pdf = refTextToInfo(citation.replace("Smith J", "Li X"));
    const result = await fuseReferences(
      [pdf],
      [candidate({ authors })],
      "crossref",
    );
    assert.equal(result.stats.title, 1);
    assert.equal(result.refs[0].identifiers.DOI, "10.5555/actual");
    assert.equal(result.refs[0].authors[0], "Li X");
  }
});

test("a same-title row cannot take a later printed DOI's metadata in either list order", async () => {
  const { refTextToInfo, fuseReferences } = await fusionFixture();
  const weak = { ...refTextToInfo(citation), page: 7 };
  const exact = {
    ...refTextToInfo(
      `${citation.replace("45-52", "135-152")} DOI: 10.5555/actual.`,
    ),
    page: 8,
  };
  assert.equal(exact.identifiers.DOI, "10.5555/actual");
  const remote = candidate({
    identifiers: { DOI: "https://doi.org/10.5555/ACTUAL", PMID: "12345678" },
  });
  const other = candidate({
    title: "A completely unrelated study",
    identifiers: { DOI: "10.5555/other" },
  });
  for (const pdf of [
    [weak, exact],
    [exact, weak],
  ]) {
    for (const api of [
      [remote, other],
      [other, remote],
    ]) {
      const { refs, stats } = await fuseReferences(pdf, api, "semanticscholar");
      assert.equal(stats.id, 1);
      assert.equal(stats.title, 0);
      assert.equal(stats.unmatched, 1);
      assert.equal(refs.length, 2);
      for (const [i, original] of pdf.entries()) {
        assert.equal(refs[i].text, original.text);
        assert.equal(refs[i].page, original.page);
        assert.equal(
          refs[i].identifiers.DOI,
          original === exact ? "10.5555/actual" : undefined,
        );
        assert.equal(
          refs[i].identifiers.PMID,
          original === exact ? "12345678" : undefined,
        );
      }
    }
  }
});

test("arXiv revisions identify one work unless another printed identifier conflicts", async () => {
  const { fuseReferences } = await fusionFixture();
  const remote = candidate({
    identifiers: { arXiv: "2401.12345v3", DOI: "10.5555/actual" },
  });
  for (const conflict of [false, true]) {
    const identifiers = { arXiv: "2401.12345v1" };
    if (conflict) identifiers.DOI = "10.5555/different";
    const { refs, stats } = await fuseReferences(
      [{ identifiers }],
      [remote],
      "openalex",
    );
    assert.equal(stats.id, conflict ? 0 : 1);
    assert.equal(refs[0].identifiers.arXiv, "2401.12345v1");
    assert.equal(
      refs[0].identifiers.DOI,
      conflict ? "10.5555/different" : "10.5555/actual",
    );
    assert.equal(refs[0].title, conflict ? undefined : datedTitle);
  }
});

test("a candidate must be unique in both lists before borrowing identifiers", async () => {
  const { refTextToInfo, fuseReferences } = await fusionFixture();
  const pdf = refTextToInfo(citation);
  const api = candidate();
  for (const [left, right] of [
    [[pdf, pdf], [api]],
    [[pdf], [api, candidate({ identifiers: { DOI: "10.5555/other" } })]],
    [
      [api],
      [
        candidate({ identifiers: { ...api.identifiers, PMID: "12345678" } }),
        candidate({ identifiers: { ...api.identifiers, PMID: "23456789" } }),
      ],
    ],
    [
      [api, api],
      [candidate({ identifiers: { ...api.identifiers, PMID: "12345678" } })],
    ],
  ]) {
    const { refs, stats } = await fuseReferences(left, right, "openalex");
    assert.equal(stats.unmatched, left.length);
    assert.deepEqual(
      globalThis.structuredClone(refs),
      globalThis.structuredClone(left),
    );
  }
});

test("verified Crossref order cannot override a conflicting byline or year", async () => {
  const { refTextToInfo, fuseReferences } = await fusionFixture();
  const anchors = [1, 2, 3].map((number) => ({
    number,
    identifiers: { DOI: "10.5555/anchor." + number },
  }));
  const pdf = [...anchors, { ...refTextToInfo(citation), number: 4 }];
  for (const [fields, expected] of [
    [{ authors: ["Li X"] }, 0],
    [{ year: "2020" }, 0],
    [{}, 1],
  ]) {
    const api = [...anchors, candidate({ title: undefined, ...fields })];
    const { refs, stats } = await fuseReferences(pdf, api, "crossref");
    assert.equal(stats.positional, expected);
    assert.equal(
      refs[3].identifiers.DOI,
      expected ? "10.5555/actual" : undefined,
    );
  }
});

test("Crossref skips lookups when the whole list matched by title or the order contradicts a match", async () => {
  const { refTextToInfo, fuseReferences } = await fusionFixture();
  const pdf = [1, 2, 3].map((number) => ({
    ...refTextToInfo(citation.replace("oncology", "group " + number)),
    number,
  }));
  const api = pdf.map(({ title, number }) =>
    candidate({
      title,
      identifiers: { DOI: "10.5555/work." + number },
    }),
  );
  for (const list of [api, [api[1], api[0], { ...api[2], title: undefined }]]) {
    let calls = 0;
    const { stats } = await fuseReferences(pdf, list, "crossref", async () => {
      calls++;
      return null;
    });
    assert.equal(calls, 0);
    assert.equal(stats.title, list === api ? 3 : 2);
    assert.equal(stats.positional, 0);
  }
});

test("duplicate DOI rows neither append copies nor verify the positions of unknown records", async () => {
  const { fuseReferences } = await fusionFixture();
  const same = candidate();
  const other = { identifiers: { DOI: "10.5555/other" } };
  const api = [same, same, other];
  const result = await fuseReferences([same], api, "crossref");
  assert.equal(result.stats.appended, 0);
  assert.equal(result.refs.length, 1);
  const pdf = [same, same, same, { identifiers: {} }].map((row, i) => ({
    ...row,
    number: i + 1,
  }));
  const order = await fuseReferences(
    pdf,
    [same, same, same, other],
    "crossref",
  );
  assert.equal(order.stats.positional, 0);
  assert.equal(order.refs[3].identifiers.DOI, undefined);
});

test("volume and first page must not come from the endpoints of a page range", async () => {
  const { fuseReferences, refTextToInfo } = await fusionFixture();
  for (const format of ["2024;12(3):45", "2024, 12, 45"]) {
    const pdf = {
      ...refTextToInfo(citation),
      text: citation.replace("2024;12:45", format),
    };
    for (const [pages, expected] of [
      ["45, 52", 0],
      ["2024, 12", 0],
      ["12, 45", 1],
    ]) {
      const remote = candidate({
        title: undefined,
        text: "Smith et al., 2024, " + pages,
      });
      const { stats } = await fuseReferences([pdf], [remote], "crossref");
      assert.equal(stats.volPage, expected, format + " vs " + pages);
    }
  }
});

test("an electronic journal and a cached title with missing fields retain exact title evidence", async () => {
  const { fuseReferences, refTextToInfo } = await fusionFixture();
  const text = citation.replace("J Clin Oncol", "eClinicalMedicine");
  for (const pdf of [
    refTextToInfo(text),
    { identifiers: {}, text, title: datedTitle },
  ]) {
    const { stats } = await fuseReferences([pdf], [candidate()], "crossref");
    assert.equal(stats.title, 1);
  }
});

test("Crossref checks require consistent resolved authors and years when titles are missing", async () => {
  const { fuseReferences, refTextToInfo } = await fusionFixture();
  const pdf = [1, 2, 3].map((number) => ({
    ...refTextToInfo(citation.replace("oncology", "group " + number)),
    number,
  }));
  const api = pdf.map(({ number }) => ({
    identifiers: { DOI: "10.5555/work." + number },
  }));
  for (const mismatch of [null, { year: "2020" }, { authors: ["Li X"] }]) {
    let calls = 0;
    const { stats } = await fuseReferences(
      pdf,
      api,
      "crossref",
      async (doi) => {
        calls++;
        const index = Number(doi.at(-1)) - 1;
        return { ...pdf[index], ...api[index], ...(index === 0 && mismatch) };
      },
    );
    assert.equal(calls, 3);
    assert.equal(stats.positional, mismatch ? 0 : 3);
  }
});

test("fusion carries the truncation status of the selected byline", async () => {
  const { fuseReferences } = await load("src/core/fuse.ts");
  const doi = { DOI: "10.5555/exact" };
  const truncated = await fuseReferences(
    [ref({ identifiers: doi })],
    [
      ref({
        identifiers: doi,
        authors: ["Julian Molina"],
        authorsTruncated: true,
      }),
    ],
    "openalex",
  );
  assert.equal(truncated.refs[0].authorsTruncated, true);
  const complete = await fuseReferences(
    [ref({ identifiers: doi, authorsTruncated: true })],
    [ref({ identifiers: doi, authors: ["Julian Molina"] })],
    "crossref",
  );
  assert.equal(complete.refs[0].authorsTruncated, undefined);
});

test("metadata imports never save initials or et al as surnames or fabricated creators", async () => {
  let creators;
  const { createItemFromInfo } = await load("src/core/importer.ts", "", {
    Item: class {
      constructor() {
        this.itemTypeID = 1;
      }
      setField() {}
      getField() {
        return "";
      }
      setCreators(value) {
        creators = value;
      }
      addToCollection() {}
      async saveTx() {}
    },
    ItemFields: {
      getID: (value) => value,
      isValidForType: () => true,
      getFieldIDFromTypeAndBase: (type, base) =>
        type === "bookSection" && base === "publicationTitle"
          ? "bookTitle"
          : false,
    },
  });
  await createItemFromInfo(
    ref({
      authors: [
        "Molina JR et al.",
        "et al.",
        "Alice van der Waals",
        "Study Consortium",
        "王小明",
        "LI Y",
      ],
    }),
    [],
  );
  assert.deepEqual(JSON.parse(JSON.stringify(creators)), [
    { creatorType: "author", firstName: "JR", lastName: "Molina" },
    { creatorType: "author", firstName: "Alice", lastName: "van der Waals" },
    { creatorType: "author", lastName: "Study Consortium", fieldMode: 1 },
    { creatorType: "author", lastName: "王小明", fieldMode: 1 },
    { creatorType: "author", lastName: "LI Y", fieldMode: 1 },
  ]);
});

test("Crossref retains given and family names including a collective name", async () => {
  const { mapWork } = await load(
    "src/sources/crossref.ts",
    "\nexport { mapWork };\n",
  );
  const result = mapWork({
    DOI: "10.5555/fixture",
    title: ["Source title"],
    author: [
      { given: "Julian R.", family: "Molina" },
      { name: "Study Consortium" },
      { given: "Alice", family: "van der Waals" },
    ],
  });
  assert.deepEqual(Array.from(result.authors), [
    "Julian R. Molina",
    "Study Consortium",
    "Alice van der Waals",
  ]);
});

test("OpenAlex cap and omitted names cannot masquerade as a complete byline", async () => {
  const { mapWork } = await load(
    "src/sources/openalex.ts",
    "\nexport { mapWork };\n",
  );
  const authorships = Array.from({ length: 100 }, (_, index) => ({
    author: { display_name: `Author ${index}` },
    author_position: index === 0 ? "first" : "middle",
  }));
  assert.equal(mapWork({ authorships }).authorsTruncated, true);
  assert.equal(
    mapWork({
      authorships: [{ author: { display_name: "Alice" } }],
      is_authors_truncated: true,
    }).authorsTruncated,
    true,
  );
  assert.equal(
    mapWork({ authorships: [{ author: { display_name: "Alice" } }, {}] })
      .authorsTruncated,
    true,
  );
  authorships[99].author_position = "last";
  assert.equal(mapWork({ authorships }).authorsTruncated, undefined);
});

test("persistent reference snapshots preserve only a boolean truncation marker", async () => {
  const { sanitizeRef } = await load(
    "src/core/storage.ts",
    "\nexport { sanitizeRef };\n",
  );
  assert.equal(
    sanitizeRef(ref({ authorsTruncated: true })).authorsTruncated,
    true,
  );
  assert.equal(
    sanitizeRef(ref({ authorsTruncated: "true" })).authorsTruncated,
    undefined,
  );
});

test("PubMed prefers the full EFetch byline over initial-only ESummary names", async () => {
  const { pubmed } = await load("src/sources/pubmed.ts", "", {
    HTTP: {
      request: async (_method, url) => ({
        status: 200,
        response: url.includes("esummary")
          ? {
              result: {
                11111111: {
                  title: "Source title",
                  authors: [{ name: "Molina JR" }],
                  articleids: [],
                  pubdate: "2008",
                },
              },
            }
          : "<PubmedArticleSet><PubmedArticle><MedlineCitation><PMID>11111111</PMID><Article><AuthorList><Author><LastName>Molina</LastName><ForeName>Julian R</ForeName></Author></AuthorList></Article></MedlineCitation></PubmedArticle></PubmedArticleSet>",
      }),
    },
  });
  assert.deepEqual(
    Array.from((await pubmed.getInfoByPMID("11111111")).authors),
    ["Julian R Molina"],
  );
});

test("CNKI uses the valid reader reference list when successful paperInfo has no bibliography", async () => {
  for (const bibliography of [[], undefined]) {
    const { fetchReaderList } = await load(
      "src/sources/cnki.ts",
      "\nexport { fetchReaderList };\n",
      {
        HTTP: {
          request: async (_method, url) => ({
            status: 200,
            response: url.includes("/paperInfo?")
              ? { code: 200, content: { paper: { bibliography } } }
              : {
                  code: 200,
                  content: {
                    refer: [
                      {
                        citationNumber: "2",
                        title: "Second",
                        fileName: "SECOND",
                        tableName: "CJFD",
                        dbSource: "CJFD",
                        author: "王五",
                        year: "2024",
                      },
                      {
                        citationNumber: "1",
                        title: "First",
                        fileName: "FIRST",
                        tableName: "CJFD",
                        dbSource: "CJFD",
                        author: "张三",
                        year: "2023",
                      },
                    ],
                  },
                },
          }),
        },
      },
    );
    const result = await fetchReaderList("HOST", "synthetic", "synthetic");
    assert.equal(result.length, 2);
    assert.equal(result[0].title, "First");
    assert.equal(result[1].title, "Second");
  }
});

const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
const batchItem = (id) => ({
  id,
  key: `ITEM${id}`,
  libraryID: 1,
  fields: {
    title: "Original synthetic host paper",
    DOI: `10.5555/host${id}`,
    date: "2024",
  },
  relatedItems: [],
  collections: [],
  saves: 0,
  collectionSaves: 0,
  isRegularItem: () => true,
  getField(key) {
    return this.fields[key] || "";
  },
  getCollections() {
    return [...this.collections];
  },
  addToCollection(id) {
    if (!this.collections.includes(id)) this.collections.push(id);
  },
  getRelations() {
    return { "dc:relation": [...this.relatedItems] };
  },
  setRelations(value) {
    this.relatedItems = [...value["dc:relation"]];
  },
  addRelatedItem(item) {
    this.relatedItems.push(item.key);
  },
  async save() {
    this.saves++;
  },
  async saveTx() {
    this.collectionSaves++;
  },
});
async function batchFixture(options = {}) {
  const addonState = { data: { alive: true } };
  const host = batchItem(1);
  host.collections = [7];
  const targets = [2, 3].map((id) =>
    ref({ identifiers: { DOI: `10.5555/reference${id}` } }),
  );
  const entered = deferred();
  const release = deferred();
  const created = [];
  const windows = [];
  // As in Zotero: a click calls close(), and so does closeAll(), which any
  // plugin can use. The dialog can be reached through a line once loaded.
  class ProgressWindow {
    constructor() {
      this.lines = [];
      const listeners = [];
      const dialog = {
        addEventListener: (_name, fn) => listeners.push(fn),
      };
      this.dialogLine = { ownerDocument: { defaultView: dialog } };
      this.win = {
        close: () => (this.closed = true),
        addDescription() {},
      };
      this.click = () => {
        for (const fn of listeners) fn();
        this.win.close();
      };
      windows.push(this);
    }
    createLine(line) {
      this.lines.push({ ...line, _hbox: this.dialogLine });
      return this;
    }
    close() {
      this.win.close();
    }
    show() {
      return this;
    }
    changeLine(line) {
      this.lines.push(line);
    }
    changeHeadline(headline) {
      this.headline = headline;
    }
    startCloseTimer() {}
  }
  const api = await load(
    "src/core/importer.ts",
    '\nexport { runBatchImport } from "../ui/batchImport";\n',
    {
      DB: { executeTransaction: (fn) => fn() },
      Items: {
        getAll: async () => [],
        get: (id) => created.find((item) => item.id === id),
      },
      getMainWindow: () => ({ setTimeout, clearTimeout }),
      Translate: {
        Search: class {
          setIdentifier(ids) {
            this.ids = ids;
          }
          getTranslators = async () => [{}];
          setTranslator() {}
          async translate(args) {
            const item = batchItem(created.length + 2);
            item.fields.DOI = this.ids.DOI;
            item.importOptions = args;
            created.push(item);
            if (created.length === (options.pauseAt || 1)) {
              entered.resolve();
              await release.promise;
            }
            return [item];
          }
        },
      },
    },
    {
      addon: addonState,
      Services: {
        prompt: { confirm: () => options.confirm?.(host) ?? true },
      },
      ztoolkit: { log: () => {}, ProgressWindow },
    },
  );
  return {
    ...api,
    host,
    targets,
    entered,
    release,
    created,
    windows,
    addonState,
  };
}

test("batch imports stop before association when the host changes or is deleted during translation", async () => {
  for (const [name, mutate] of [
    ["DOI", (host) => (host.fields.DOI = "10.5555/changed")],
    ["title", (host) => (host.fields.title = "Another paper")],
    ["year", (host) => (host.fields.date = "1990")],
    ["CNKI URL", (host) => (host.fields.url = "https://cnki.net/other")],
    ["library", (host) => (host.libraryID = 2)],
    ["deleted", (host) => (host.deleted = true)],
  ]) {
    const f = await batchFixture();
    const progress = [];
    const pending = f.importAll(f.host, f.targets, undefined, (...args) =>
      progress.push(args),
    );
    await f.entered.promise;
    mutate(f.host);
    f.release.resolve();
    assert.deepEqual(
      JSON.parse(JSON.stringify(await pending)),
      {
        ok: 0,
        fail: 0,
        stopped: 2,
      },
      name,
    );
    assert.equal(f.created.length, 1, `${name}: no subsequent import`);
    assert.equal(f.host.relatedItems.length, 0, `${name}: host relation`);
    assert.equal(
      f.created[0].relatedItems.length,
      0,
      `${name}: reverse relation`,
    );
    assert.equal(f.host.saves, 0, `${name}: obsolete host never saved`);
    assert.equal(f.targets[0].libItemID, undefined, name);
    assert.equal(progress.length, 0, name);
  }
});

test("unchanged host identity allows normal imports and bidirectional relations", async () => {
  const f = await batchFixture();
  const pending = f.importAll(f.host, f.targets, undefined, () => {});
  await f.entered.promise;
  f.host.fields.abstractNote = "An unrelated metadata edit";
  f.release.resolve();
  assert.deepEqual(JSON.parse(JSON.stringify(await pending)), {
    ok: 2,
    fail: 0,
    stopped: 0,
  });
  assert.deepEqual(f.host.relatedItems, ["ITEM2", "ITEM3"]);
  assert.equal(f.host.saves, 2);
  for (let i = 0; i < f.created.length; i++) {
    assert.deepEqual(f.created[i].relatedItems, ["ITEM1"]);
    assert.equal(f.created[i].saves, 1);
    assert.equal(f.created[i].importOptions.libraryID, 1);
    assert.deepEqual(Array.from(f.created[i].importOptions.collections), []);
    assert.deepEqual(f.created[i].collections, [7]);
    assert.equal(f.targets[i].libItemID, f.created[i].id);
  }
});

test("a host edit preserves completed batch relations but stops the current and remaining references", async () => {
  const f = await batchFixture({ pauseAt: 2 });
  f.targets.push(ref({ identifiers: { DOI: "10.5555/reference4" } }));
  const pending = f.importAll(f.host, f.targets, undefined, () => {});
  await f.entered.promise;
  f.host.fields.DOI = "10.5555/other";
  f.release.resolve();
  assert.deepEqual(JSON.parse(JSON.stringify(await pending)), {
    ok: 1,
    fail: 0,
    stopped: 2,
  });
  assert.equal(f.created.length, 2);
  assert.deepEqual(f.host.relatedItems, ["ITEM2"]);
  assert.deepEqual(f.created[0].relatedItems, ["ITEM1"]);
  assert.deepEqual(f.created[1].relatedItems, []);
  assert.equal(f.targets[1].libItemID, undefined);
});

test("a click on the progress window finishes and counts the current reference, then stops", async () => {
  const f = await batchFixture();
  const pending = f.runBatchImport(f.host, f.targets, "Batch");
  await f.entered.promise;
  f.windows[0].click();
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(f.windows.length, 2);
  assert.match(f.windows[1].lines[0].text, /import-stopping/);
  f.release.resolve();
  const result = await pending;
  assert.equal(result.ok, 1);
  assert.equal(result.stopped, 1);
  assert.equal(f.created.length, 1);
  // Never an item in the library that is neither related nor reported.
  assert.deepEqual(f.host.relatedItems, ["ITEM2"]);
  assert.deepEqual(f.created[0].relatedItems, ["ITEM1"]);
  assert.equal(f.windows[1].closed, true);
  assert.equal(f.windows.length, 3, "a stopped batch does not reopen");
  assert.match(f.windows[2].lines[0].text, /import-cancelled/);
  assert.equal(f.windows[2].lines[0].type, "stopped");
});

test("a progress window closed by something else reopens and the batch completes", async () => {
  const f = await batchFixture();
  const pending = f.runBatchImport(f.host, f.targets, "Batch");
  await f.entered.promise;
  f.windows[0].win.close();
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(f.windows.length, 2, "the way to stop comes back");
  f.release.resolve();
  const result = await pending;
  assert.deepEqual([result.ok, result.stopped], [2, 0]);
  assert.deepEqual(f.host.relatedItems, ["ITEM2", "ITEM3"]);
  assert.equal(f.windows[1].closed, true);
  assert.match(f.windows[2].lines[0].text, /import-finished/);
});

test("progress lines stay short enough to keep the stop hint in the window", async () => {
  const f = await batchFixture();
  f.release.resolve();
  f.targets[0].title =
    "Globalization and healthcare: Understanding health and medical tourism";
  f.targets[1].title = "医疗旅游与全球化背景下的卫生服务利用研究综述与展望";
  await f.runBatchImport(f.host, f.targets, "Batch");
  const texts = f.windows[0].lines.slice(1).map((line) => line.text);
  assert.deepEqual(texts, [
    "1/2 ✓ Globalization and health…",
    "2/2 ✓ 医疗旅游与全球化背景下的…",
  ]);
});

test("a finished batch names the references it could not import", async () => {
  const f = await batchFixture();
  f.release.resolve();
  for (let i = 1; i <= 7; i++)
    f.targets.push({
      identifiers: {},
      text: `Unknown citation ${i}`,
      authors: [],
    });
  const result = await f.runBatchImport(f.host, f.targets, "Batch");
  assert.deepEqual([result.ok, result.fail], [2, 7]);
  const lines = f.windows.at(-1).lines.map((line) => line.text);
  assert.match(lines[0], /import-finished/);
  assert.match(lines[1], /import-failed/);
  assert.deepEqual(lines.slice(2, 7), [
    "Unknown citation 1",
    "Unknown citation 2",
    "Unknown citation 3",
    "Unknown citation 4",
    "Unknown citation 5",
  ]);
  assert.match(lines[7], /import-failed-more/);
});

test("plugin shutdown stops in-flight batches without recreating progress UI", async () => {
  const f = await batchFixture();
  const pending = f.runBatchImport(f.host, f.targets, "Batch");
  await f.entered.promise;
  f.addonState.data.alive = false;
  f.release.resolve();
  const result = await pending;
  assert.equal(result.ok, 0);
  assert.equal(result.stopped, 2);
  assert.equal(f.created.length, 1);
  assert.deepEqual(f.host.relatedItems, []);
  assert.deepEqual(f.created[0].relatedItems, []);
  assert.equal(f.windows.length, 1);
  assert.equal(f.windows[0].headline, undefined);
});

test("batch confirmation cannot start imports for a host edited while the dialog is open", async () => {
  const f = await batchFixture({
    confirm(host) {
      host.fields.DOI = "10.5555/changed-in-dialog";
      return true;
    },
  });
  const result = await f.runBatchImport(f.host, f.targets, "Batch");
  assert.equal(result.ok, 0);
  assert.equal(result.stopped, 2);
  assert.equal(f.created.length, 0);
  assert.equal(f.windows[0].headline, undefined);
  assert.match(f.windows[1].lines[0].text, /import-cancelled/);
});

for (const [name, run] of tests) {
  await run();
  console.log(`ok - ${name}`);
}
console.log(
  `PASS: ${tests.length} author, source and batch identity regressions`,
);
