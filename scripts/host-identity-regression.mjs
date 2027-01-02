import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, URL } from "node:url";
import { transformSync } from "esbuild";
import { DATA, disk, earlier } from "./lib/disk.mjs";

// Real cache/panel modules; only application I/O and browser mechanics are fake.
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const pkg = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8"),
);

// Zotero evaluates bootstrap.js, registers plugin locales, then calls startup.
function loadBootstrap(locale, windows) {
  const context = {
    Services: { locale: { appLocaleAsBCP47: locale } },
    Zotero: { getMainWindows: () => windows },
  };
  vm.runInNewContext(
    fs.readFileSync(path.join(root, "addon/bootstrap.js"), "utf8"),
    context,
  );
  return context;
}

function titlebarWindow(hasControls = true) {
  const resources = new Set();
  return {
    resources,
    document: {
      querySelector: (selector) =>
        hasControls &&
        selector === '[data-l10n-id="browser-window-close-button"]',
    },
    MozXULElement: { insertFTLIfNeeded: (path) => resources.add(path) },
  };
}

test("English titlebar resources precede plugin locale registration", async () => {
  const first = titlebarWindow();
  const second = titlebarWindow();
  const hooks = loadBootstrap("en-US", [first, second]);
  for (const win of [first, second]) {
    assert.deepEqual([...win.resources], ["browser/browser.ftl"]);
  }
  const later = titlebarWindow();
  await hooks.onMainWindowLoad({ window: later });
  assert.deepEqual([...later.resources], ["browser/browser.ftl"]);
});

test("bootstrap leaves other locales and windows without those controls alone", () => {
  const localized = titlebarWindow();
  const other = titlebarWindow(false);
  const closed = { ...titlebarWindow(), closed: true };
  loadBootstrap("zh-CN", [localized]);
  loadBootstrap("en-GB", [closed, other]);
  loadBootstrap("en-US", []);
  assert.equal(
    localized.resources.size + other.resources.size + closed.resources.size,
    0,
  );
});

const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
const tick = async () => {
  for (let i = 0; i < 50; i++) await Promise.resolve();
};
function host(id = 1, libraryID = 1) {
  const fields = {
    title: "Paper A",
    DOI: "10.5555/a",
    date: "2024-01-02",
    extra: "",
    url: "",
  };
  return {
    id,
    libraryID,
    key: "SHAREDKEY",
    fields,
    relatedItems: [],
    getField: (key) => fields[key] || "",
    isRegularItem: () => true,
  };
}
const reference = (title) => ({
  title,
  text: title,
  authors: ["Synthetic Author"],
  identifiers: {},
});
function relatedResult(refs, { complete = true, sources } = {}) {
  return {
    items: refs.map((ref, index) => ({
      ref,
      evidence: [{ source: "openalex", rank: index + 1 }],
      score: 1 / (61 + index),
    })),
    sources: sources || [
      {
        source: "semanticscholar",
        status: complete ? "ready" : "loading",
        count: 0,
      },
      { source: "openalex", status: "ready", count: refs.length },
    ],
    complete,
  };
}
/** How long someone has to stay on a paper before anybody is asked. */
const SETTLE = 250;

/**
 * Someone who looks at one paper after another in the same place, as in the
 * side pane. What the model tells is all there is to see.
 */
function visitor(model) {
  let view;
  const self = {
    list: undefined,
    /** Is the place on screen? */
    shown: true,
    refs: [],
    busy: false,
    painted: 0,
    async visit(item) {
      const list = model.listOf(item);
      if (list !== self.list) {
        self.leave();
        self.list = list;
        const own = (view = {
          live: () => view === own && self.shown,
          update: () => {
            self.painted++;
            self.refs = [...list.refs];
            self.busy = list.loading;
          },
        });
      }
      await model.show(list, view);
    },
    /** The place is opened or closed around the list. */
    async turn(shown) {
      self.shown = shown;
      await model.show(self.list, view);
    },
    leave() {
      const [list, old] = [self.list, view];
      self.list = view = undefined;
      self.refs = [];
      if (list) model.leave(list, old);
    },
    titles: () => self.refs.map((ref) => ref.title),
  };
  return self;
}
function fixture(options = {}) {
  const prefs = new Map([
    ["savePDFReferences", true],
    ["saveAPIReferences", true],
    ["autoRefresh", true],
    ["notAutoRefreshItemTypes", ""],
  ]);
  const timers = new Map();
  let sequence = 0;
  const files =
    options.files ?? disk(options.earlier && earlier(options.earlier));
  class ProgressWindow {
    createLine() {
      return this;
    }
    show() {
      return this;
    }
    changeLine() {
      return this;
    }
    changeHeadline() {
      return this;
    }
    startCloseTimer() {}
    close() {}
  }
  const globals = {
    Zotero: {
      DataDirectory: { dir: DATA },
      Items: { get: () => undefined, getByLibraryAndKey: () => undefined },
      Reader: { _readers: [] },
      Prefs: { get: () => undefined },
    },
    addon: { data: { alive: true } },
    ztoolkit: { log: () => {}, ProgressWindow },
    PathUtils: files.PathUtils,
    IOUtils: {
      ...files.IOUtils,
      exists: async (path) => {
        await options.loadGate?.promise;
        return files.IOUtils.exists(path);
      },
    },
  };
  const windowTools = {
    setTimeout: (fn, ms) => {
      const id = ++sequence;
      timers.set(id, { fn, ms });
      return id;
    },
    clearTimeout: (id) => timers.delete(id),
    getWin: () => ({}),
  };
  const load = (relative, imports = {}, extra = "") => {
    const compiled = transformSync(
      fs.readFileSync(path.join(root, relative), "utf8") + extra,
      { loader: "ts", format: "cjs", target: "es2022" },
    ).code;
    const module = { exports: {} };
    new Function(
      "module",
      "exports",
      "require",
      ...Object.keys(globals),
      compiled,
    )(
      module,
      module.exports,
      (name) => {
        if (name === "../../package.json") return pkg;
        assert.ok(name in imports, `${relative}: unmocked ${name}`);
        return imports[name];
      },
      ...Object.values(globals),
    );
    return module.exports;
  };
  windowTools.captureLibrarySelection = load(
    "src/utils/window.ts",
  ).captureLibrarySelection;
  const text = load("src/core/text.ts"),
    types = load("src/core/types.ts");
  const storage = load("src/core/storage.ts", {
    "./paperFiles": load("src/core/paperFiles.ts", {
      "../utils/window": windowTools,
    }),
    "./text": text,
  });
  const shared = {
    "../utils/window": windowTools,
    "../utils/locale": { getString: (key) => key, getLocaleID: (key) => key },
    "../utils/credentials": { getSecret: async () => "" },
    "../utils/prefs": {
      getPref: (key) => prefs.get(key),
      getNumPref: (key, fallback) => prefs.get(key) ?? fallback,
    },
    "../utils/guard": { guard: (_key, fn) => fn, guardAsync: (_key, fn) => fn },
    "../core/text": text,
    "../core/types": types,
    "../core/storage": storage,
  };
  shared["../core/subject"] = load("src/core/subject.ts", {
    "./storage": storage,
    "./text": text,
  });
  shared["../core/refExport"] = load("src/core/refExport.ts", {
    "./text": text,
  });
  shared["./list"] = load("src/model/list.ts", shared);
  shared["../model/list"] = shared["./list"];
  const { itemSubject } = shared["../core/subject"];
  shared["./corrections"] = load("src/model/corrections.ts", {
    ...shared,
  });
  const model = (name, imports, extra = "") =>
    load(
      `src/model/${name}.ts`,
      { ...shared, ...imports },
      `\nexport {lists${extra}};\n`,
    );
  const references = (overrides = {}) => {
    const api = model(
      "references",
      {
        "../core/fuse": {
          fuseReferences: async (pdf, api) => ({
            refs: pdf.length ? pdf : api,
            tailStart: pdf.length ? pdf.length : api.length,
            stats: {},
          }),
        },
        "../pdf/parser": { parsePDFReferences: async () => [] },
        // The PDF is not there unless a test says otherwise.
        "../sources/cnki": { isUnverified: () => false },
        "../pdf/closedPDF": { readClosedPDF: async () => undefined },
        "../pdf/reviewProvider": {},
        "./citations": { noteCitedPaper: () => {} },
        ...overrides,
        "../sources": {
          sources: { crossref: {} },
          getReferencesByAPI: async () => null,
          // Knows no paper unless a test says otherwise.
          lookUpWorks: async () => ({ works: [], complete: true }),
          canLookUp: ({ DOI, openAlex }) => !!(DOI || openAlex),
          lookUpReferences: () => assert.fail("asked for OpenAlex's own list"),
          ...overrides["../sources"],
        },
      },
      ",fetchReferences",
    );
    return {
      ...api,
      listOf: (item) => api.referencesOf(itemSubject(item)),
      show: api.showReferences,
      leave: api.leaveReferences,
    };
  };
  const citations = (overrides = {}) => {
    const api = model("citations", {
      "../sources": {},
      "./citedWithin": {
        citationsKnown: async () => {},
        citingItems: () => [],
      },
      ...overrides,
    });
    return {
      ...api,
      listOf: (item) => api.citationsOf(itemSubject(item)),
      show: (list, view) => api.showCitations(list, view),
      leave: api.leaveCitations,
    };
  };
  const related = (overrides = {}) => {
    const api = model("related", {
      "../core/related": load("src/core/related.ts", {
        "./text": text,
        "./types": types,
      }),
      "../sources": { getRelatedByAPI: async () => relatedResult([]) },
      ...overrides,
    });
    return {
      ...api,
      listOf: (item) => api.relatedOf(itemSubject(item)),
      show: (list, view) => api.showRelated(list, view, true),
      leave: api.leaveRelated,
      /** The answer that would be reused for this item, if any. */
      kept: (item) => {
        const list = api.lists.get(storage.itemStateKey(item));
        return list?.savedAt === undefined ? undefined : list;
      },
      keptCount: () =>
        [...api.lists.values()].filter((list) => list.savedAt !== undefined)
          .length,
    };
  };
  return {
    globals,
    load,
    shared,
    references,
    citations,
    related,
    storage,
    prefs,
    timers,
    files,
    /** What is written down for the one paper of most tests. */
    saved: () => files.paper("1/SHAREDKEY")?.slots,
    /** How many loads are due once the user has stayed. */
    planned: () =>
      [...timers.values()].filter(({ ms }) => ms === SETTLE).length,
    async fire(ms = SETTLE) {
      for (const [id, timer] of [...timers])
        if (timer.ms === ms && timers.delete(id)) timer.fn();
      await tick();
    },
  };
}

test("identity changes only with paper identity fields and includes library scope", () => {
  const {
    storage: { itemStateKey: key },
  } = fixture();
  const item = host();
  const original = key(item);
  item.fields.DOI = "https://doi.org/10.5555/A";
  assert.equal(key(item), original);
  item.fields.readingTime = "300";
  item.fields.abstractNote = "Updated abstract";
  assert.equal(key(item), original);
  for (const field of ["DOI", "title", "date", "extra"]) {
    const old = item.fields[field];
    item.fields[field] =
      field === "date"
        ? "2025"
        : field === "extra"
          ? "PMID: 123456"
          : "Changed identity";
    assert.notEqual(key(item), original, field);
    item.fields[field] = old;
  }
  item.libraryID = 2;
  assert.notEqual(key(item), original);
});

test("reader selection does not cross libraries sharing an item key", () => {
  const env = fixture(),
    item = host(22, 2),
    wrong = { itemID: 101 },
    right = { itemID: 202 };
  const items = new Map([
    [
      101,
      {
        id: 101,
        parentID: 11,
        key: "PDF1",
        libraryID: 1,
        parentItem: host(11, 1),
      },
    ],
    [
      202,
      { id: 202, parentID: 22, key: "PDF2", libraryID: 2, parentItem: item },
    ],
  ]);
  env.globals.Zotero.Reader._readers = [wrong, right];
  env.globals.Zotero.Items.get = (id) => items.get(id);
  assert.equal(env.references().findReaderForItem(item), right);
  assert.equal(env.references().findReaderForItem(host(33, 3)), null);
});

test("CNKI URL changes invalidate every slot and reject the previous paper's completion", async () => {
  const env = fixture(),
    item = host(),
    { itemStateKey: key, refStorage: store } = env.storage;
  item.fields.DOI = "";
  item.fields.url =
    "https://kns.cnki.net/kcms/detail/detail.aspx?filename=PAPER_A&dbname=CJFDLAST2024";
  const before = key(item);
  for (const slot of ["PDF", "API", "FUSED"])
    await store.set(item, slot, [reference("CNKI A reference")], before);
  item.fields.url = item.fields.url.replace("PAPER_A", "PAPER_B");
  assert.notEqual(key(item), before);
  for (const slot of ["PDF", "API", "FUSED"]) {
    assert.equal(await store.get(item, slot), undefined);
    await store.set(item, slot, [reference("Late CNKI A reference")], before);
    assert.equal(await store.get(item, slot), undefined);
  }
});

test("host title identity preserves semantic symbols while normalizing case and whitespace", async () => {
  const env = fixture(),
    item = host(),
    { itemStateKey: key, refStorage: store } = env.storage;
  item.fields.DOI = "";
  item.fields.title = "Prognosis of HER2+ breast cancer";
  const positive = key(item);
  await store.set(
    item,
    "API",
    [reference("HER2 positive reference")],
    positive,
  );
  item.fields.title = "  prognosis of  ＨＥＲ２+ breast\ncancer ";
  assert.equal(key(item), positive);
  item.fields.title = "Prognosis of HER2− breast cancer";
  assert.notEqual(key(item), positive);
  assert.equal(await store.get(item, "API"), undefined);
  await store.set(
    item,
    "API",
    [reference("Late positive reference")],
    positive,
  );
  assert.equal(await store.get(item, "API"), undefined);
});

test("all persistent slots reject changed host identity and old request writes", async () => {
  const env = fixture(),
    item = host(),
    { refStorage: store, itemStateKey: key } = env.storage;
  const old = key(item);
  for (const slot of ["PDF", "API", "FUSED"])
    await store.set(item, slot, [reference("Paper A reference")], old);
  assert.equal((await store.get(item, "FUSED"))[0].title, "Paper A reference");
  item.fields.DOI = "10.5555/b";
  for (const slot of ["PDF", "API", "FUSED"])
    assert.equal(await store.get(item, slot), undefined);
  const fresh = key(item);
  await store.set(item, "FUSED", [reference("Paper B reference")], fresh);
  for (const slot of ["PDF", "API", "FUSED"])
    await store.set(item, slot, [reference("Late A reference")], old);
  assert.equal((await store.get(item, "FUSED"))[0].title, "Paper B reference");
  assert.equal(await store.get(item, "API"), undefined);
  assert.equal(await store.get(item, "PDF"), undefined);
  await store.flush();
  assert.equal(env.saved().FUSED.identity, fresh);
  const reopened = fixture({ files: env.files });
  assert.equal(
    (await reopened.storage.refStorage.get(item, "FUSED"))[0].title,
    "Paper B reference",
  );
});

test("cache I/O captures identity before awaiting initial file load", async () => {
  const gate = deferred(),
    env = fixture({ loadGate: gate }),
    item = host();
  const pending = env.storage.refStorage.set(item, "API", [
    reference("Old request"),
  ]);
  item.fields.title = "Paper B";
  gate.resolve();
  await pending;
  assert.equal(await env.storage.refStorage.get(item, "API"), undefined);
});

test("a read started for A cannot return B after delayed cache-file loading", async () => {
  const item = host();
  const future = host();
  future.fields.DOI = "10.5555/b";
  const identity = fixture().storage.itemStateKey(future);
  const gate = deferred(),
    env = fixture({
      earlier: {
        "1/SHAREDKEY": {
          API: { identity, t: 1, refs: [reference("B reference")] },
        },
      },
      loadGate: gate,
    });
  const pending = env.storage.refStorage.get(item, "API");
  item.fields.DOI = "10.5555/b";
  gate.resolve();
  assert.equal(await pending, undefined);
  assert.equal(
    (await env.storage.refStorage.get(item, "API"))[0].title,
    "B reference",
  );
});

test("legacy unstamped entries remain recoverable but are never presented as verified references", async () => {
  const env = fixture({
      earlier: {
        "1/SHAREDKEY": { API: { t: 1, refs: [reference("Legacy reference")] } },
      },
    }),
    item = host();
  assert.equal(await env.storage.refStorage.get(item, "API"), undefined);
  await env.storage.refStorage.flush();
  assert.equal(env.saved().API.refs[0].title, "Legacy reference");
});

const pdfReferences = (count = 20) =>
  Array.from({ length: count }, (_, index) => ({
    ...reference(`Neutral reference ${index + 1}. Journal. 2024;1:1–8.`),
    number: index + 1,
    page: index < 14 ? 3 : 4,
    x: 50,
    y: 600 - index * 15,
  }));
function repairFixture(slots, { reader = true } = {}) {
  const item = host(),
    identity = fixture().storage.itemStateKey(item);
  const env = fixture({
    earlier: {
      "1/SHAREDKEY": Object.fromEntries(
        Object.entries(slots).map(([slot, refs]) => [
          slot,
          { t: 1, identity, refs },
        ]),
      ),
    },
  });
  const openReader = () => {
    env.globals.Zotero.Items.get = () => ({
      id: 2,
      parentID: item.id,
      libraryID: item.libraryID,
    });
    env.globals.Zotero.Reader._readers = [{ itemID: 2 }];
  };
  if (reader) openReader();
  return { env, item, identity, openReader, store: env.storage.refStorage };
}
function oldMixedReferences(marker = "（上接第85页）") {
  const refs = pdfReferences(16);
  refs.forEach((ref, index) => {
    ref.number = index < 10 ? index + 1 : index + 5;
    ref.page = 4;
  });
  refs[9].text += ` ${marker}`;
  return refs;
}
test("old DOI-bearing front matter is ignored and missing Crossref authors can be recovered from PDF", async () => {
  const api = [
    { ...reference("A structured reference"), source: "crossref", authors: [] },
  ];
  for (const withFrontMatter of [false, true]) {
    const item = host();
    const frontMatter = withFrontMatter
      ? [
          {
            ...pdfReferences(1)[0],
            authors: [],
            identifiers: { DOI: item.getField("DOI") },
          },
        ]
      : [];
    const { store } = repairFixture({
      API: api,
      FUSED: [...frontMatter, ...api],
      ...(withFrontMatter ? { PDF: frontMatter } : {}),
    });
    assert.equal(await store.needsPDFRefresh(item), true);
    assert.equal(await store.get(item, "FUSED"), undefined);
    assert.equal((await store.get(item, "API")).length, 1);
    const fixed = pdfReferences(3);
    assert.equal(
      await store.commitPDFRepair(item, fixed, fixed, {
        pdf: true,
        fused: true,
      }),
      true,
    );
    assert.equal(await store.needsPDFRefresh(item), false);
    assert.equal((await store.get(item, "FUSED")).length, 3);
  }
});

test("continuation cache rejection is narrow, anchored, and preserves the raw file", async () => {
  for (const marker of [
    "（上接第85页）",
    "( 下转 第 １０５ 页 )。",
    "(下接第105页)",
  ]) {
    const mixed = oldMixedReferences(marker);
    const { env, item, store } = repairFixture({
      PDF: mixed,
      FUSED: pdfReferences(16), // an edit removed the marker from the derived list
      API: mixed,
    });
    assert.equal(await store.needsPDFRefresh(item), true);
    assert.equal(await store.get(item, "PDF"), undefined);
    assert.equal(await store.get(item, "FUSED"), undefined);
    assert.equal((await store.get(item, "API")).length, 16);
    assert.deepEqual(env.files.log.written, [], "reading changes nothing");
    await store.set(item, "FUSED", [reference("API-only replacement")]);
    await store.set(item, "PDF", pdfReferences());
    await store.flush();
    const persisted = env.saved();
    assert.equal(persisted.PDF.t, 1);
    assert.equal(persisted.FUSED.t, 1);
    assert.equal(persisted.PDF.refs[9].text.includes("页"), true);
  }
  const negatives = [
    "A study of 上接第85页 text. Journal. 2024;1:1–8.",
    "A citation (上接第85页) with following publication data.",
    "A citation (上接第85页",
    "A citation 上接第85页)",
    "A citation [上接第85页]",
    "A citation (上接第85页]",
    "A citation (page 85)",
    "A citation (上接第85)",
  ];
  for (const text of negatives) {
    const refs = [{ ...pdfReferences(1)[0], text }];
    const { item, store } = repairFixture({ PDF: refs, FUSED: refs });
    assert.equal(await store.needsPDFRefresh(item), false, text);
    assert.equal((await store.get(item, "FUSED")).length, 1, text);
  }
  const unanchored = [{ ...reference("A reference (上接第85页)") }];
  const { item, store } = repairFixture({ FUSED: unanchored });
  assert.equal(await store.needsPDFRefresh(item), false);
  assert.equal((await store.get(item, "FUSED")).length, 1);
  const gapOnly = oldMixedReferences("");
  const normal = repairFixture({ PDF: gapOnly, FUSED: gapOnly });
  assert.equal(await normal.store.needsPDFRefresh(normal.item), false);
});

test("ordinary refresh reparses rejected PDF instead of returning edited old FUSED or API", async () => {
  const { env, item, store } = repairFixture({
    PDF: oldMixedReferences(),
    FUSED: pdfReferences(16),
    API: [reference("Clean API")],
  });
  let parses = 0;
  const model = env.references({
    "../pdf/parser": {
      parsePDFReferences: async () => {
        parses++;
        return pdfReferences();
      },
    },
  });
  const state = model.listOf(item);
  state.refs = oldMixedReferences();
  const refs = await model.fetchReferences(state, {
    useCache: true,
    fromCurrentPage: false,
  });
  assert.equal(parses, 1);
  assert.equal(refs.length, 20);
  assert.equal(state.needsPDFRefresh, false);
  assert.equal((await store.get(item, "PDF")).length, 20);
  assert.equal((await store.get(item, "FUSED")).length, 20);
  assert.equal((await store.get(item, "API"))[0].title, "Clean API");
});

test("FUSED contamination also reparses an unmarked but potentially incomplete raw PDF", async () => {
  const { env, item, store } = repairFixture({
    PDF: pdfReferences(14),
    FUSED: oldMixedReferences(),
  });
  let parses = 0;
  const model = env.references({
    "../pdf/parser": {
      parsePDFReferences: async () => {
        parses++;
        return pdfReferences();
      },
    },
  });
  const panel = visitor(model);
  await panel.visit(item);
  assert.equal(panel.refs.length, 0);
  assert.equal(await store.get(item, "PDF"), undefined);
  await env.fire();
  await tick();
  assert.equal(parses, 1);
  assert.equal(panel.refs.length, 20);
  assert.equal(await store.needsPDFRefresh(item), false);
  assert.equal((await store.get(item, "FUSED")).length, 20);
});

for (const slot of ["PDF", "FUSED"]) {
  test(`${slot} contamination survives no-reader API fallback and repairs when a reader opens`, async () => {
    const { env, item, store, openReader } = repairFixture(
      { [slot]: oldMixedReferences(), API: [reference("Clean API")] },
      { reader: false },
    );
    let parses = 0;
    const model = env.references({
      "../pdf/parser": {
        parsePDFReferences: async () => {
          parses++;
          return pdfReferences();
        },
      },
    });
    const panel = visitor(model);
    await panel.visit(item);
    assert.equal(panel.refs.length, 1);
    assert.equal(parses, 0);
    assert.equal(await store.needsPDFRefresh(item), true);
    await store.flush();
    assert.equal(env.saved()[slot].t, 1);
    openReader();
    await panel.visit(item);
    assert.equal(
      parses,
      0,
      "render schedules rather than awaits local parsing",
    );
    await env.fire();
    await tick();
    assert.equal(parses, 1);
    assert.equal(panel.refs.length, 20);
    assert.equal(await store.needsPDFRefresh(item), false);
  });
}

test("repair respects autoRefresh off but ordinary manual refresh still retries", async () => {
  const { env, item, store } = repairFixture({
    FUSED: oldMixedReferences(),
    API: [reference("Clean API")],
  });
  env.prefs.set("autoRefresh", false);
  let parses = 0;
  const model = env.references({
    "../pdf/parser": {
      parsePDFReferences: async () => {
        parses++;
        return pdfReferences();
      },
    },
  });
  const panel = visitor(model);
  await panel.visit(item);
  await env.fire();
  assert.equal(parses, 0);
  assert.equal(panel.refs.length, 1);
  await model.loadReferences(model.listOf(item), {
    useCache: true,
    fromCurrentPage: false,
  });
  assert.equal(parses, 1);
  assert.equal(panel.refs.length, 20);
  assert.equal(await store.needsPDFRefresh(item), false);
});

test("failed local repair clears old displayed refs, preserves cache, and does not loop automatically", async () => {
  const { env, item, store } = repairFixture({
    PDF: oldMixedReferences(),
    FUSED: pdfReferences(16),
  });
  let parses = 0;
  const model = env.references({
    "../pdf/parser": {
      parsePDFReferences: async () => {
        parses++;
        throw new Error("Local read failed");
      },
    },
  });
  const state = model.listOf(item);
  state.refs = oldMixedReferences();
  state.loadedOnce = true;
  const panel = visitor(model);
  await panel.visit(item);
  assert.equal(panel.refs.length, 0);
  await env.fire();
  await tick();
  assert.equal(parses, 1);
  await panel.visit(item);
  await env.fire();
  assert.equal(parses, 1);
  assert.equal(panel.refs.length, 0);
  assert.equal(await store.get(item, "FUSED"), undefined);
  await store.flush();
  assert.equal(env.saved().PDF.t, 1);
  await model.loadReferences(state, {
    useCache: true,
    fromCurrentPage: false,
  });
  assert.equal(parses, 2, "each user refresh may retry");
});

test("a new parse that still contains the continuation marker is never displayed or committed", async () => {
  const { env, item, store } = repairFixture({
    PDF: oldMixedReferences(),
    API: [reference("Clean API")],
  });
  const model = env.references({
    "../pdf/parser": { parsePDFReferences: async () => oldMixedReferences() },
  });
  const panel = visitor(model);
  await panel.visit(item);
  assert.equal(panel.refs.length, 1);
  await env.fire();
  await tick();
  assert.equal(panel.refs.length, 1);
  assert.equal(panel.refs[0].title, "Clean API");
  assert.equal(await store.needsPDFRefresh(item), true);
  assert.equal(await store.get(item, "PDF"), undefined);
  await store.flush();
  assert.equal(env.saved().PDF.t, 1);
});

for (const failure of ["API", "fusion"]) {
  test(`${failure} failure after PDF success cannot release edited stale FUSED`, async () => {
    const { env, item, store } = repairFixture({
      PDF: oldMixedReferences(),
      FUSED: pdfReferences(16),
    });
    const model = env.references({
      "../pdf/parser": { parsePDFReferences: async () => pdfReferences() },
      ...(failure === "API"
        ? {
            "../sources": {
              sources: { crossref: {} },
              getReferencesByAPI: async () => {
                throw new Error("API failed");
              },
            },
          }
        : {
            "../core/fuse": {
              fuseReferences: async () => {
                throw new Error("Fusion failed");
              },
            },
          }),
    });
    await assert.rejects(
      model.fetchReferences(model.listOf(item), {
        useCache: true,
        fromCurrentPage: false,
      }),
    );
    assert.equal(await store.get(item, "FUSED"), undefined);
    assert.equal(await store.needsPDFRefresh(item), true);
    await store.flush();
    assert.equal(env.saved().PDF.t, 1);
    assert.equal(env.saved().FUSED.t, 1);
    const reopened = fixture({ files: env.files }).storage.refStorage;
    assert.equal(await reopened.get(item, "FUSED"), undefined);
    assert.equal(await reopened.needsPDFRefresh(item), true);
  });
}

test("repair commit obeys save preferences and never alters API or the next host", async () => {
  for (const save of [
    { pdf: true, fused: true },
    { pdf: false, fused: true },
    { pdf: false, fused: false },
  ]) {
    const { env, item, store, identity } = repairFixture({
      PDF: oldMixedReferences(),
      FUSED: pdfReferences(16),
      API: [reference("API intact")],
    });
    assert.equal(
      await store.commitPDFRepair(
        item,
        pdfReferences(),
        pdfReferences(),
        save,
        identity,
      ),
      true,
    );
    assert.equal(await store.needsPDFRefresh(item), false);
    assert.equal(
      (await store.get(item, "PDF"))?.length,
      save.pdf ? 20 : undefined,
    );
    assert.equal(
      (await store.get(item, "FUSED"))?.length,
      save.fused ? 20 : undefined,
    );
    assert.equal((await store.get(item, "API"))[0].title, "API intact");
    await store.flush();
    const reopened = fixture({ files: env.files }).storage.refStorage;
    assert.equal(await reopened.needsPDFRefresh(item), false);
    item.fields.DOI = "10.5555/b";
    assert.equal(await store.needsPDFRefresh(item), false);
    assert.equal(
      await store.commitPDFRepair(
        item,
        pdfReferences(),
        pdfReferences(),
        save,
        identity,
      ),
      false,
    );
    assert.equal(await store.get(item, "FUSED"), undefined);
  }
});

test("successful repair with persistence off removes the entire same-host stale pair", async () => {
  const { env, item, store } = repairFixture({
    PDF: pdfReferences(14),
    FUSED: oldMixedReferences(),
  });
  env.prefs.set("savePDFReferences", false);
  env.prefs.set("saveAPIReferences", false);
  const model = env.references({
    "../pdf/parser": { parsePDFReferences: async () => pdfReferences() },
  });
  assert.equal(
    (
      await model.fetchReferences(model.listOf(item), {
        useCache: true,
        fromCurrentPage: false,
      })
    ).length,
    20,
  );
  await store.flush();
  const reopened = fixture({ files: env.files }).storage.refStorage;
  assert.equal(await reopened.get(item, "PDF"), undefined);
  assert.equal(await reopened.get(item, "FUSED"), undefined);
  assert.equal(await reopened.needsPDFRefresh(item), false);
});

test("repair cleanup preserves another identity's snapshot and delayed repair cannot write the next host", async () => {
  const former = host(),
    next = host();
  next.fields.DOI = "10.5555/b";
  const { itemStateKey } = fixture().storage;
  const otherIdentity = itemStateKey(next);
  const env = fixture({
    earlier: {
      "1/SHAREDKEY": {
        PDF: {
          t: 1,
          identity: itemStateKey(former),
          refs: oldMixedReferences(),
        },
        FUSED: { t: 1, identity: otherIdentity, refs: pdfReferences(14) },
      },
    },
  });
  await env.storage.refStorage.commitPDFRepair(
    former,
    pdfReferences(),
    pdfReferences(),
    { pdf: false, fused: false },
  );
  await env.storage.refStorage.flush();
  assert.equal(env.saved().FUSED.identity, otherIdentity);

  const {
    env: live,
    item,
    store,
  } = repairFixture({ PDF: oldMixedReferences() });
  const gate = deferred();
  let parses = 0;
  const model = live.references({
    "../pdf/parser": {
      parsePDFReferences: () => {
        parses++;
        return gate.promise;
      },
    },
  });
  const state = model.listOf(item);
  const pending = model.fetchReferences(state, {
    useCache: true,
    fromCurrentPage: false,
  });
  await tick();
  assert.equal(parses, 1);
  item.fields.DOI = "10.5555/b";
  await store.set(item, "FUSED", [reference("Current host reference")]);
  gate.resolve(pdfReferences());
  assert.deepEqual(await pending, []);
  assert.equal(await store.needsPDFRefresh(item), false);
  assert.equal(
    (await store.get(item, "FUSED"))[0].title,
    "Current host reference",
  );
  await store.flush();
  assert.equal(live.saved().PDF.t, 1);
});

test("another place's queued repair does not parse again after successful uncached repair", async () => {
  const { env, item } = repairFixture({ FUSED: oldMixedReferences() });
  env.prefs.set("savePDFReferences", false);
  env.prefs.set("saveAPIReferences", false);
  let parses = 0;
  const model = env.references({
    "../pdf/parser": {
      parsePDFReferences: async () => {
        parses++;
        return pdfReferences();
      },
    },
  });
  const first = visitor(model),
    second = visitor(model);
  await first.visit(item);
  await second.visit(item);
  const callbacks = [...env.timers.values()].filter(({ ms }) => ms === SETTLE);
  assert.equal(callbacks.length, 2);
  callbacks[0].fn();
  await tick();
  await tick();
  assert.equal(parses, 1);
  callbacks[1].fn();
  await tick();
  assert.equal(parses, 1);
  assert.equal(first.refs.length, 20);
  assert.equal(second.refs.length, 20);
});

test("references state changes on host edits and old PDF/API completion cannot write or repaint", async () => {
  const env = fixture(),
    item = host(),
    pdf = deferred(),
    api = deferred();
  const attachment = {
    id: 2,
    parentID: item.id,
    libraryID: item.libraryID,
    key: "PDF",
    parentItem: item,
  };
  env.globals.Zotero.Items.get = () => attachment;
  env.globals.Zotero.Reader._readers = [{ itemID: 2 }];
  const model = env.references({
    "../pdf/parser": { parsePDFReferences: () => pdf.promise },
    "../sources": {
      sources: { crossref: {} },
      getReferencesByAPI: () => api.promise,
    },
  });
  const state = model.listOf(item),
    { key } = state.subject;
  state.views.add({
    live: () => true,
    update: () =>
      assert.equal(
        env.storage.itemStateKey(item),
        key,
        "old request repainted changed host",
      ),
  });
  const pending = model.loadReferences(state, {
    useCache: false,
    fromCurrentPage: false,
  });
  item.fields.DOI = "10.5555/b";
  const next = model.listOf(item);
  assert.notEqual(next, state);
  assert.deepEqual(next.refs, []);
  await env.storage.refStorage.set(
    item,
    "FUSED",
    [reference("New host reference")],
    next.subject.key,
  );
  pdf.resolve([reference("Old PDF reference")]);
  api.resolve({ refs: [reference("Old API reference")], source: "crossref" });
  await pending;
  assert.equal(state.loadedOnce, false);
  assert.deepEqual(next.refs, []);
  assert.equal(
    (await env.storage.refStorage.get(item, "FUSED"))[0].title,
    "New host reference",
  );
  assert.equal(await env.storage.refStorage.get(item, "PDF"), undefined);
  assert.equal(await env.storage.refStorage.get(item, "API"), undefined);
});

test("citation paging discards a response belonging to the host's previous DOI", async () => {
  const env = fixture(),
    item = host(),
    wait = deferred();
  const model = env.citations({
    "../sources": { getCitationsByAPI: () => wait.promise },
  });
  const panel = visitor(model);
  await panel.visit(item);
  const state = panel.list;
  const pending = model.loadMoreCitations(state);
  item.fields.DOI = "10.5555/b";
  await panel.visit(item);
  assert.notEqual(panel.list, state);
  wait.resolve({
    items: [reference("Old citing paper")],
    source: "openalex",
    total: 1,
    nextOffset: 1,
  });
  await pending;
  assert.deepEqual(state.refs, []);
  assert.deepEqual(panel.list.refs, []);
  assert.deepEqual(panel.refs, []);
});

/** Someone who asks for the citing papers of a paper page by page. */
async function citing(env, getCitationsByAPI) {
  const model = env.citations({ "../sources": { getCitationsByAPI } });
  const panel = visitor(model);
  await panel.visit(host());
  const { list } = panel;
  return { model, panel, list, more: () => model.loadMoreCitations(list) };
}

test("trashing an unrelated item preserves lists on screen including in-flight pages", async () => {
  const env = fixture();
  const references = env.references();
  const item = host();
  const state = references.listOf(item);
  const next = deferred();
  const { model, panel, list, more } = await citing(
    env,
    async (_ids, offset) =>
      offset
        ? next.promise
        : {
            items: [reference("First")],
            nextOffset: 1,
            source: "semanticscholar",
          },
  );
  await more();
  const pending = more();
  const removed = new Set([item.id + 1]);
  model.forgetCitations(removed);
  references.forgetReferences(removed);
  next.resolve({
    items: [reference("Second")],
    nextOffset: 2,
    source: "semanticscholar",
  });
  await pending;
  assert.equal(references.listOf(item), state);
  assert.deepEqual(panel.refs, [reference("First"), reference("Second")]);
  assert.equal(list.loading, false);
  references.forgetReferences(new Set([item.id]));
  assert.notEqual(references.listOf(item), state);
  model.forgetCitations(new Set([item.id]));
  assert.notEqual(model.listOf(item), list);
  await more();
  assert.equal(panel.refs.length, 2, "nobody is asked for what is gone");
});

test("S2 paging advances across filtered pages and stops on a nonempty final page", async () => {
  const calls = [];
  const { panel, list, more } = await citing(
    fixture(),
    async (_ids, offset, _, { only }) => {
      calls.push([offset, only]);
      return {
        source: "semanticscholar",
        ...(offset === 0
          ? { items: [], nextOffset: 5 }
          : { items: [reference("Final result")] }),
      };
    },
  );
  await more();
  assert.deepEqual(panel.refs, []);
  assert.equal(list.exhausted, false, "an empty page isn't the last one");
  assert.equal(list.total, undefined, "and no answer of none");
  await more();
  assert.deepEqual(panel.refs, [reference("Final result")]);
  assert.equal(list.exhausted, true);
  assert.equal(list.total, 1);
  await more();
  assert.deepEqual(calls, [
    [0, undefined],
    [5, "semanticscholar"],
  ]);
});

test("S2 rejects invalid page cursors and retries the same page without a cached bad response", async () => {
  for (const nextOffset of [0, 5, 5.5, "10", Number.MAX_SAFE_INTEGER + 1]) {
    const calls = [];
    const { panel, list, more } = await citing(
      fixture(),
      async (_ids, offset, _, { only, cachePolicy }) => {
        calls.push([offset, only, cachePolicy]);
        return {
          source: "semanticscholar",
          ...[
            { items: [reference("First")], nextOffset: 5 },
            { items: [reference("Bad page")], nextOffset },
            { items: [reference("Last")] },
          ][calls.length - 1],
        };
      },
    );
    await more();
    await more();
    assert.deepEqual(panel.refs, [reference("First")]);
    assert.deepEqual([list.failed, list.loading], [true, false]);
    await more();
    assert.deepEqual(calls[2], [5, "semanticscholar", "refresh"]);
    assert.deepEqual(panel.refs, [reference("First"), reference("Last")]);
    assert.equal(list.failed, false);
  }
});

test("citations dedupe shared identifiers even when DOI availability changes", async () => {
  const ref = (identifiers) => ({ ...reference("Same title"), identifiers });
  const a = ref({ s2: "alpha" }),
    b = ref({ s2: "beta", DOI: "10.5555/b" }),
    c = ref({ PMID: "123" }),
    d = ref({ PMID: "456" }),
    conflict = ref({ s2: "alpha", DOI: "10.5555/different" });
  const { panel, more } = await citing(fixture(), async (_ids, offset) => ({
    source: "semanticscholar",
    ...(offset === 0
      ? { items: [a, b, c, reference("")], nextOffset: 4 }
      : {
          items: [
            ref({ s2: "alpha", DOI: "10.5555/a" }),
            ref({ DOI: "10.5555/a" }),
            ref({ s2: "beta" }),
            ref({ DOI: "10.5555/B" }),
            d,
            conflict,
            reference("No identifiers"),
            reference("No identifiers."),
          ],
        }),
  }));
  await more();
  await more();
  assert.deepEqual(panel.refs, [
    a,
    b,
    c,
    d,
    conflict,
    reference("No identifiers"),
  ]);
});

test("OpenAlex paging retains its page size when preferences change mid-list", async () => {
  const env = fixture(),
    calls = [];
  const works = Array.from({ length: 60 }, (_, i) => ({
    id: "W" + (i + 1),
    title: "Title " + (i + 1),
  }));
  const { openalex } = env.load("src/sources/openalex.ts", {
    ...env.shared,
    "../core/related": {},
    "../core/http": {
      http: {
        getJSON: async (url) => {
          const query = new URL(url).searchParams;
          const size = Number(query.get("per-page")),
            page = Number(query.get("page"));
          calls.push([size, page]);
          return {
            results: works.slice((page - 1) * size, page * size),
            meta: { count: works.length },
          };
        },
      },
    },
  });
  const { panel, list, more } = await citing(
    env,
    async (_ids, offset, limit) => ({
      source: "openalex",
      ...(await openalex.getCitations({ openAlex: "W0" }, offset, limit)),
    }),
  );
  env.prefs.set("citationsPageSize", 25);
  await more();
  env.prefs.set("citationsPageSize", 50);
  await more();
  await more();
  assert.deepEqual(calls, [
    [25, 1],
    [25, 2],
    [25, 3],
  ]);
  assert.deepEqual(
    panel.refs.map((ref) => ref.identifiers.openAlex),
    works.map((work) => work.id),
  );
  assert.equal(list.exhausted, true);
});

test("related recommendations cannot cache or paint an obsolete host response", async () => {
  const env = fixture(),
    item = host(),
    old = deferred(),
    fresh = deferred();
  let calls = 0;
  const model = env.related({
    "../sources": {
      getRelatedByAPI: () => (++calls === 1 ? old.promise : fresh.promise),
    },
  });
  const panel = visitor(model);
  await panel.visit(item);
  await env.fire();
  item.fields.DOI = "10.5555/b";
  await panel.visit(item);
  await env.fire();
  old.resolve(relatedResult([reference("Old recommendation")]));
  await tick();
  assert.equal(model.keptCount(), 0);
  assert.deepEqual(panel.titles(), []);
  fresh.resolve(relatedResult([reference("Current recommendation")]));
  await tick();
  assert.equal(
    model.kept(item).result.items[0].ref.title,
    "Current recommendation",
  );
  assert.deepEqual(panel.titles(), ["Current recommendation"]);
});

test("related shows the first partial result before final completion and keeps only the final result", async () => {
  const env = fixture(),
    item = host(),
    wait = deferred(),
    calls = [];
  let publish;
  const model = env.related({
    "../sources": {
      getRelatedByAPI: (ids, limit, partial, current) => {
        calls.push({ ids, limit, current });
        publish = partial;
        return wait.promise;
      },
    },
  });
  const panel = visitor(model);
  await panel.visit(item);
  assert.equal(calls.length, 0, "nobody is asked while browsing");
  await env.fire();
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].ids, { DOI: "10.5555/a" });
  assert.equal(calls[0].limit, 40);
  assert.equal(calls[0].current(), true);
  publish(relatedResult([reference("First provider")], { complete: false }));
  assert.deepEqual(panel.titles(), ["First provider"]);
  assert.equal(panel.busy, true);
  assert.equal(model.keptCount(), 0);
  const final = relatedResult([
    reference("First provider"),
    reference("Second provider"),
  ]);
  final.items[0].evidence.push({ source: "semanticscholar", rank: 3 });
  final.sources[0] = { source: "semanticscholar", status: "ready", count: 1 };
  wait.resolve(final);
  await tick();
  assert.deepEqual(panel.titles(), ["First provider", "Second provider"]);
  assert.equal(panel.busy, false);
  assert.deepEqual(
    panel.list.evidence,
    final.items.map(({ evidence }) => evidence),
  );
  assert.equal(model.kept(item).result, final);
  assert.equal(typeof model.kept(item).savedAt, "number");
});

for (const change of ["hidden", "left", "switch", "shutdown", "identity"]) {
  test(`related drops partial/final completion after ${change}`, async () => {
    const env = fixture(),
      item = host(),
      wait = deferred();
    let publish, current;
    const model = env.related({
      "../sources": {
        getRelatedByAPI: (_ids, _limit, partial, owns) => {
          publish = partial;
          current = owns;
          return wait.promise;
        },
      },
    });
    const panel = visitor(model);
    await panel.visit(item);
    await env.fire();
    publish(relatedResult([reference("Visible partial")], { complete: false }));
    if (change === "hidden") panel.shown = false;
    if (change === "left") panel.leave();
    if (change === "shutdown") env.globals.addon.data.alive = false;
    if (change === "identity") item.fields.DOI = "10.5555/changed";
    if (change === "switch") {
      const next = host(2);
      next.key = "OTHERKEY";
      next.fields.DOI = "10.5555/next";
      await panel.visit(next);
    }
    const { painted, refs } = panel;
    assert.equal(current(), false, "source cancellation predicate is live");
    publish(relatedResult([reference("Late partial")], { complete: false }));
    wait.resolve(relatedResult([reference("Late final")]));
    await tick();
    assert.equal(panel.painted, painted);
    assert.equal(panel.refs, refs);
    assert.equal(model.keptCount(), 0);
  });
}

test("related cancels work that is only planned when the list is hidden or left, and retries later", async () => {
  for (const change of ["hidden", "left"]) {
    const env = fixture(),
      item = host();
    let calls = 0;
    const model = env.related({
      "../sources": {
        getRelatedByAPI: async () => {
          calls++;
          return relatedResult([reference("Fresh result")]);
        },
      },
    });
    const panel = visitor(model);
    await panel.visit(item);
    if (change === "hidden") await panel.turn(false);
    else panel.leave();
    await env.fire();
    assert.equal(calls, 0, change);
    assert.equal(model.keptCount(), 0);
    if (change === "hidden") await panel.turn(true);
    else await panel.visit(item);
    await env.fire();
    assert.equal(calls, 1, change);
    assert.deepEqual(panel.titles(), ["Fresh result"]);
  }
});

test("related reopening an interrupted request starts a fresh one without keeping the late old result", async () => {
  const env = fixture(),
    item = host(),
    old = deferred(),
    fresh = deferred(),
    owns = [];
  let calls = 0;
  const model = env.related({
    "../sources": {
      getRelatedByAPI: (_ids, _limit, _partial, current) => {
        owns.push(current);
        return ++calls === 1 ? old.promise : fresh.promise;
      },
    },
  });
  const panel = visitor(model);
  await panel.visit(item);
  await env.fire();
  await panel.turn(false);
  assert.equal(panel.list.loading, false);
  await panel.turn(true);
  await env.fire();
  assert.equal(calls, 2);
  assert.equal(owns[0](), false);
  assert.equal(owns[1](), true);
  old.resolve(relatedResult([reference("Abandoned request")]));
  await tick();
  assert.equal(model.keptCount(), 0);
  assert.deepEqual(panel.titles(), []);
  fresh.resolve(relatedResult([reference("Retried request")]));
  await tick();
  assert.deepEqual(panel.titles(), ["Retried request"]);
  assert.equal(model.keptCount(), 1);
});

test("what happens to related rows cannot reach the kept answer or later rows", async () => {
  const env = fixture(),
    item = host(),
    manual = host(3);
  const ref = {
    ...reference("Provider paper"),
    text: "Provider description",
    identifiers: { DOI: "10.5555/recommended" },
    firstAuthors: ["First Author"],
    correspondingAuthors: ["Corresponding Author"],
    references: [
      {
        ...reference("Nested reference"),
        identifiers: { DOI: "10.5555/nested" },
      },
    ],
  };
  const result = relatedResult([ref]),
    snapshot = JSON.parse(JSON.stringify(result));
  let calls = 0;
  const model = env.related({
    "../sources": {
      getRelatedByAPI: async () => {
        calls++;
        return result;
      },
    },
  });
  const panel = visitor(model);
  await panel.visit(item);
  await env.fire();
  const [row] = panel.refs;
  assert.notEqual(row, ref);
  assert.equal(row.text, "Provider description");
  row.libItemID = 99;
  row.identifiers.DOI = "10.5555/import-enriched";
  row.authors.push("Enriched Author");
  row.firstAuthors.push("Enriched First Author");
  row.correspondingAuthors.push("Enriched Corresponding Author");
  row.references[0].identifiers.DOI = "10.5555/nested-enrichment";
  row.references.push(reference("Extra nested reference"));
  row.text = "Modified row description";
  assert.deepEqual(model.kept(item).result, snapshot);
  await panel.visit(item);
  assert.equal(panel.refs[0], row, "the same answer keeps its rows");

  // A new link of the user's puts the list together again.
  manual.fields.title = "Linked meanwhile";
  manual.fields.DOI = "10.5555/manual";
  manual.getCreators = () => [];
  item.relatedItems = ["MANUAL"];
  env.globals.Zotero.Items.getByLibraryAndKey = () => manual;
  await panel.visit(item);
  await env.fire();
  assert.equal(calls, 1, "the kept answer is still good");
  assert.deepEqual(panel.titles(), ["Linked meanwhile", "Provider paper"]);
  assert.deepEqual(panel.refs[1], ref);
});

test("related failure is not kept and an explicit refresh retries while the user's links stay", async () => {
  const env = fixture(),
    item = host(),
    manual = host(3);
  manual.fields.title = "Manual paper retained on failure";
  manual.fields.DOI = "10.5555/manual";
  manual.getCreators = () => [];
  item.relatedItems = ["MANUAL"];
  env.globals.Zotero.Items.getByLibraryAndKey = () => manual;
  let calls = 0;
  const model = env.related({
    "../sources": {
      getRelatedByAPI: async () =>
        ++calls === 1
          ? relatedResult([], {
              sources: [
                { source: "openalex", status: "unavailable", count: 0 },
                { source: "semanticscholar", status: "unavailable", count: 0 },
              ],
            })
          : relatedResult([reference("Recovered recommendation")]),
    },
  });
  const panel = visitor(model);
  await panel.visit(item);
  await env.fire();
  assert.deepEqual(panel.titles(), ["Manual paper retained on failure"]);
  assert.equal(model.keptCount(), 0);
  assert.equal(panel.busy, false);
  await model.loadRelated(panel.list, true);
  assert.equal(calls, 2);
  assert.deepEqual(panel.titles(), [
    "Manual paper retained on failure",
    "Recovered recommendation",
  ]);
  assert.equal(model.keptCount(), 1);
});

test("related items without an identifier show the user's links and ask nobody", async () => {
  const env = fixture(),
    item = host(),
    manual = host(3);
  item.fields.DOI = "";
  manual.fields.title = "Local relation";
  manual.getCreators = () => [];
  item.relatedItems = ["MANUAL"];
  env.globals.Zotero.Items.getByLibraryAndKey = () => manual;
  const model = env.related({
    "../sources": {
      getRelatedByAPI: () => assert.fail("asked without an identifier"),
    },
  });
  const panel = visitor(model);
  await panel.visit(item);
  assert.equal(env.planned(), 0);
  await model.loadRelated(panel.list, true);
  assert.deepEqual(panel.titles(), ["Local relation"]);
  assert.equal(model.hasRelatedSource(panel.list.subject), false);
  assert.equal(model.keptCount(), 0);
});

test("related keeps an answer of none, but not one that a source is missing from", async () => {
  for (const [statuses, kept] of [
    [["ready", "ready"], true],
    [["ready", "unavailable"], false],
    [["unavailable", "unavailable"], false],
  ]) {
    const env = fixture(),
      item = host();
    const result = relatedResult([], {
      sources: [
        { source: "semanticscholar", status: statuses[0], count: 0 },
        { source: "openalex", status: statuses[1], count: 0 },
      ],
    });
    const model = env.related({
      "../sources": { getRelatedByAPI: async () => result },
    });
    const panel = visitor(model);
    await panel.visit(item);
    await env.fire();
    assert.deepEqual(panel.titles(), []);
    assert.equal(!!model.kept(item), kept);
  }
});

test("related partial provider failure keeps useful recommendations but asks again next time", async () => {
  const env = fixture(),
    item = host();
  let calls = 0;
  const model = env.related({
    "../sources": {
      getRelatedByAPI: async () => {
        calls++;
        return relatedResult([reference("Available provider paper")], {
          sources: [
            { source: "semanticscholar", status: "unavailable", count: 0 },
            { source: "openalex", status: "ready", count: 1 },
          ],
        });
      },
    },
  });
  const panel = visitor(model);
  await panel.visit(item);
  await env.fire();
  assert.deepEqual(panel.titles(), ["Available provider paper"]);
  assert.equal(model.keptCount(), 0);
  await panel.visit(item);
  await env.fire();
  assert.equal(calls, 2, "a new view can retry the missing provider");
});

test("related reuse does not extend the time an answer is kept, and an expired one is fetched again", async () => {
  const env = fixture(),
    item = host(),
    cached = relatedResult([reference("Cached result")]),
    fresh = relatedResult([reference("Fresh result")]);
  let calls = 0;
  const model = env.related({
    "../sources": {
      getRelatedByAPI: async () => {
        calls++;
        return fresh;
      },
    },
  });
  const time = Date.now() - 10000,
    list = model.listOf(item);
  Object.assign(list, { result: cached, savedAt: time });
  const panel = visitor(model);
  await panel.visit(item);
  await env.fire();
  assert.equal(calls, 0);
  assert.deepEqual(panel.titles(), ["Cached result"]);
  assert.equal(list.savedAt, time);
  list.savedAt = Date.now() - 31 * 60 * 1000;
  await panel.visit(item);
  await env.fire();
  assert.equal(calls, 1);
  assert.deepEqual(panel.titles(), ["Fresh result"]);
  assert.equal(list.result, fresh);
  assert(list.savedAt > time);
});

test("related provider display cap does not consume or truncate the user's links", async () => {
  const env = fixture(),
    item = host();
  const manuals = Array.from({ length: 22 }, (_, index) => {
    const entry = host(index + 2);
    entry.fields.title = `Manual ${index + 1}`;
    entry.fields.DOI = `10.5555/manual-${index + 1}`;
    entry.getCreators = () => [];
    return entry;
  });
  item.relatedItems = manuals.map((_, index) => String(index));
  env.globals.Zotero.Items.getByLibraryAndKey = (_libraryID, key) =>
    manuals[Number(key)];
  const result = relatedResult(
    Array.from({ length: 25 }, (_, index) => ({
      ...reference(`Recommendation ${index + 1}`),
      identifiers: { DOI: `10.5555/recommendation-${index + 1}` },
    })),
  );
  const model = env.related({
    "../sources": { getRelatedByAPI: async () => result },
  });
  const panel = visitor(model);
  await panel.visit(item);
  await env.fire();
  assert.equal(panel.refs.length, 42);
  assert.deepEqual(
    panel.titles().slice(0, 22),
    manuals.map((entry) => entry.fields.title),
  );
  assert.equal(panel.titles().at(-1), "Recommendation 20");
  assert.equal(model.kept(item).result.items.length, 25);
});

test("related preserves an ambiguous ID bridge already retained by real rank fusion", async () => {
  const env = fixture(),
    item = host();
  const { fuseRelated } = env.load("src/core/related.ts");
  const a = {
    ...reference("Work A"),
    identifiers: { DOI: "10.5555/bridge", PMID: "11111111" },
  };
  const b = {
    ...reference("Work B"),
    identifiers: { DOI: "10.5555/bridge", PMID: "22222222" },
  };
  const bridge = {
    ...reference("Ambiguous bridge"),
    identifiers: { DOI: "10.5555/bridge" },
  };
  const result = fuseRelated([
    { source: "semanticscholar", status: "ready", items: [a, b] },
    { source: "openalex", status: "ready", items: [bridge] },
  ]);
  assert.equal(
    result.items.length,
    3,
    "core retains a bridge matching two mutually conflicting identities",
  );
  const model = env.related({
    "../sources": { getRelatedByAPI: async () => result },
  });
  const panel = visitor(model);
  await panel.visit(item);
  await env.fire();
  assert.deepEqual(
    panel.titles(),
    result.items.map(({ ref }) => ref.title),
    "only the paper itself and the user's links are left out of the pool",
  );
  assert.deepEqual(
    panel.refs.map((ref) => ref.identifiers),
    result.items.map(({ ref }) => ref.identifiers),
  );
});

test("related puts the user's links first, deduplicates strict IDs, and does not drop distinct same-title papers", async () => {
  const env = fixture(),
    item = host(),
    manual = host(3),
    deleted = host(4);
  manual.fields.DOI = "10.5555/manual";
  manual.fields.title = "Manually linked paper";
  manual.getCreators = () => [{ firstName: "Manual", lastName: "Author" }];
  deleted.deleted = true;
  item.relatedItems = ["MANUAL", "DELETED", "MISSING"];
  env.globals.Zotero.Items.getByLibraryAndKey = (libraryID, key) => {
    assert.equal(libraryID, item.libraryID);
    return key === "MANUAL" ? manual : key === "DELETED" ? deleted : undefined;
  };
  const result = relatedResult([
    {
      ...reference("Remote manual duplicate"),
      identifiers: { DOI: "https://doi.org/10.5555/MANUAL" },
    },
    {
      ...reference("Host returned under a different title"),
      identifiers: { DOI: "https://doi.org/10.5555/A" },
    },
    {
      ...reference(item.fields.title),
      identifiers: { DOI: "10.5555/distinct" },
    },
    reference(item.fields.title),
    {
      ...reference("Fresh recommendation"),
      identifiers: { DOI: "10.5555/fresh" },
    },
  ]);
  const model = env.related({
    "../sources": { getRelatedByAPI: async () => result },
  });
  const panel = visitor(model);
  await panel.visit(item);
  assert.deepEqual(panel.titles(), ["Manually linked paper"]);
  assert.deepEqual(panel.list.evidence, [undefined], "linked by the user");
  await env.fire();
  assert.deepEqual(panel.titles(), [
    "Manually linked paper",
    "Paper A",
    "Paper A",
    "Fresh recommendation",
  ]);
  assert.equal(panel.refs[0].libItemID, manual.id);
  assert.deepEqual(
    panel.list.evidence.map((reason) => reason?.[0].rank),
    [undefined, 3, 4, 5],
    "a paper keeps the rank it had among all",
  );
  assert.equal(
    model.kept(item).result.items.length,
    5,
    "what is shown does not change what is kept",
  );
});

test("a list that was left keeps its papers and nothing of the place it was shown in", async () => {
  const env = fixture(),
    item = host();
  const model = env.references({
    "../sources": {
      getReferencesByAPI: async () => ({
        refs: [reference("Loaded")],
        source: "crossref",
        status: "ok",
      }),
    },
  });
  const panel = visitor(model);
  await panel.visit(item);
  await env.fire();
  const first = panel.list;
  assert.equal(first.views.size, 1);
  const other = host(2);
  other.key = "OTHER";
  await panel.visit(other);
  assert.equal(first.views.size, 0);
  assert.equal(first.refs.length, 1, "the papers can be shown again");
  assert.equal(env.planned(), 1);
  panel.leave();
  assert.equal(env.planned(), 0, "leaving cancels what was planned");
  assert.equal(model.listOf(other).views.size, 0);
});

function attachSyntheticReader(env, item) {
  env.globals.Zotero.Reader._readers = [{ itemID: 7 }];
  env.globals.Zotero.Items.get = (id) =>
    id === 7
      ? { id: 7, parentID: item.id, libraryID: item.libraryID }
      : undefined;
}

test("only an opted-in force refresh may offer the PDF parser online review", async () => {
  const env = fixture(),
    item = host();
  attachSyntheticReader(env, item);
  env.prefs.set("savePDFReferences", false);
  env.prefs.set("saveAPIReferences", false);
  env.prefs.set("reviewProvider", "codex");
  const seen = [];
  const requestReview = async () => [];
  const model = env.references({
    "../pdf/reviewProvider": { requestReview },
    "../pdf/parser": {
      parsePDFReferences: async (_reader, options) => {
        seen.push(options.review);
        options.onDiagnostics({
          status: "ok",
          segmentation: { reviewFailed: !!options.review },
        });
        return pdfReferences(3);
      },
    },
  });
  const panel = visitor(model);
  await panel.visit(item);
  await env.fire();
  await tick();
  assert.deepEqual(seen, [undefined], "auto refresh must remain local");
  const { list } = panel;
  const reload = (useCache, fromCurrentPage = false) =>
    model.loadReferences(list, { useCache, fromCurrentPage });
  await reload(true);
  await reload(true, true);
  await reload(false);
  assert.equal(panel.refs.length, 3, "failure must retain the local list");
  assert.deepEqual(list.notes, ["unreviewed"]);
  assert.equal(list.partial, false);
  await reload(false, true);
  env.prefs.set("reviewProvider", "off");
  await reload(false);
  assert.deepEqual(list.notes, []);
  env.prefs.delete("reviewProvider");
  await reload(false);
  assert.deepEqual(seen, [
    undefined,
    undefined,
    undefined,
    requestReview,
    requestReview,
    undefined,
    undefined,
  ]);
});

test("the online list is shown while the PDF is read, and only the final fusion is saved", async () => {
  const env = fixture(),
    item = host(),
    pdf = deferred();
  attachSyntheticReader(env, item);
  const model = env.references({
    "../pdf/parser": { parsePDFReferences: () => pdf.promise },
    "../sources": {
      getReferencesByAPI: async () => ({
        refs: [reference("API available")],
        source: "crossref",
        status: "ok",
      }),
    },
  });
  const panel = visitor(model);
  await panel.visit(item);
  const { list } = panel;
  const pending = model.loadReferences(list, {
    useCache: false,
    fromCurrentPage: false,
  });
  await tick();
  assert.equal(list.provisional, true);
  assert.equal(model.isEditable(list), false);
  assert.deepEqual(panel.titles(), ["API available"]);
  assert.equal(await env.storage.refStorage.get(item, "FUSED"), undefined);
  pdf.resolve([reference("Printed PDF entry")]);
  await pending;
  assert.equal(list.provisional, false);
  assert.equal(model.isEditable(list), true);
  assert.deepEqual(panel.titles(), ["Printed PDF entry"]);
  assert.equal(
    (await env.storage.refStorage.get(item, "FUSED"))[0].title,
    "Printed PDF entry",
  );
});

test("late References refresh cannot overwrite an edit started on an existing row", async () => {
  const env = fixture(),
    item = host(),
    api = deferred();
  const model = env.references({
    "../sources": { getReferencesByAPI: () => api.promise },
  });
  const list = model.listOf(item);
  list.refs = [reference("Existing citation")];
  const pending = model.loadReferences(list, {
    useCache: false,
    fromCurrentPage: false,
  });
  await tick();
  model.beginEdit(list);
  model.keepEdit(list, 0, reference("User correction"), list.refs[0]);
  api.resolve({
    refs: [reference("Late online replacement")],
    source: "crossref",
    status: "ok",
  });
  await pending;
  assert.equal(list.refs[0].title, "User correction");
  assert.equal(
    (await env.storage.refStorage.get(item, "FUSED"))[0].title,
    "User correction",
  );
});

test("menu cache and copy actions report partial lists without persisting them", async () => {
  const env = fixture(),
    item = host(),
    messages = [],
    copied = [];
  env.globals.ztoolkit.ProgressWindow = class extends (
    env.globals.ztoolkit.ProgressWindow
  ) {
    createLine({ text }) {
      messages.push(text);
      return this;
    }
    changeLine({ text }) {
      messages.push(text);
    }
  };
  env.globals.ztoolkit.Clipboard = class {
    addText(value) {
      copied.push(value);
      return this;
    }
    copy() {}
  };
  const menu = env.load(
    "src/modules/menus.ts",
    {
      ...env.shared,
      "../ui/batchImport": {},
      "../sources": {
        getReferencesByAPI: async () => ({
          source: "openalex",
          status: "partial",
          refs: [{ ...reference("Only result"), number: 51 }],
        }),
      },
    },
    "\nexport {fetchAction,copyAction};\n",
  );
  await menu.fetchAction([item]);
  assert.match(messages.at(-1), /0\/1.*panel-partial/);
  await menu.copyAction([item]);
  assert.deepEqual(copied, ["[51] Only result"]);
  assert.equal(messages.at(-1), "panel-partial");
  assert.equal(await env.storage.refStorage.get(item, "API"), undefined);
});

test("library menu never caches partial results or offers them as a complete import", async () => {
  const env = fixture(),
    item = host();
  let requests = 0;
  const imports = [];
  const menu = env.load(
    "src/modules/menus.ts",
    {
      ...env.shared,
      "../ui/batchImport": {
        runBatchImport: async (_host, refs, title) => {
          imports.push({ titles: refs.map((row) => row.title), title });
          return { stopped: 0 };
        },
      },
      "../sources": {
        getReferencesByAPI: async () =>
          ++requests === 1
            ? {
                source: "openalex",
                status: "partial",
                refs: [reference("First")],
              }
            : {
                source: "openalex",
                status: "ok",
                refs: [reference("First"), reference("Second")],
              },
      },
    },
    "\nexport {importAction};\n",
  );
  await menu.importAction([item]);
  assert.equal(await env.storage.refStorage.get(item, "API"), undefined);
  assert.match(imports[0].title, /panel-partial/);
  await menu.importAction([item]);
  assert.doesNotMatch(imports[1].title, /panel-partial/);
  assert.deepEqual(imports[1].titles, ["First", "Second"]);
  await menu.importAction([item]);
  assert.deepEqual(imports[2], imports[1]);
  assert.equal(requests, 2);
});

for (const partial of ["api", "pdf", "pdf-partial", "pdf-ambiguous"]) {
  test(`partial ${partial} references remain visible without a complete persistent snapshot`, async () => {
    const env = fixture(),
      item = host();
    if (partial.startsWith("pdf")) attachSyntheticReader(env, item);
    let policy;
    const model = env.references({
      "../pdf/parser": {
        parsePDFReferences: async (_reader, opts) => {
          opts.onDiagnostics({
            status:
              partial === "pdf-partial"
                ? "partial"
                : partial === "pdf-ambiguous"
                  ? "ambiguous"
                  : "limited",
          });
          return [reference("Limited PDF")];
        },
      },
      "../sources": {
        sources: { crossref: {} },
        getReferencesByAPI: async (_item, _status, opts) => {
          policy = opts.cachePolicy;
          return {
            refs: [reference("Online result")],
            source: "semanticscholar",
            status: partial === "api" ? "partial" : "ok",
          };
        },
      },
    });
    const state = model.listOf(item);
    const refs = await model.fetchReferences(state, {
      useCache: false,
      fromCurrentPage: false,
    });
    assert.equal(policy, "refresh");
    assert.equal(refs.length, 1);
    assert.equal(state.partial, true);
    assert.deepEqual(state.notes, ["partial"]);
    assert.equal(model.isEditable(state), false);
    assert.equal(await env.storage.refStorage.get(item, "FUSED"), undefined);
    assert.equal(
      await env.storage.refStorage.get(item, partial === "api" ? "API" : "PDF"),
      undefined,
    );
  });
}

test("existing correction survives a later refresh", async () => {
  const env = fixture(),
    item = host();
  const model = env.references({
    "../sources": {
      getReferencesByAPI: async () => ({
        refs: [reference("Fresh uncorrected source")],
        source: "crossref",
        status: "ok",
      }),
    },
  });
  const list = model.listOf(item);
  list.refs = [reference("Original")];
  model.beginEdit(list);
  model.keepEdit(list, 0, reference("User correction"), list.refs[0]);
  await model.loadReferences(list, {
    useCache: false,
    fromCurrentPage: false,
  });
  assert.equal(list.refs[0].title, "Fresh uncorrected source");
  assert.deepEqual(list.notes, ["loose"], "and the user is told");
  assert.deepEqual(
    Array.from(list.loose, ({ title }) => title),
    ["User correction"],
  );
  // The user says where it belongs, and that holds from then on.
  model.placeCorrection(list, list.loose[0], list.refs[0]);
  assert.equal(list.refs[0].title, "User correction");
  assert.deepEqual(list.notes, []);
  await tick();
  await model.loadReferences(list, { useCache: false, fromCurrentPage: false });
  assert.equal(list.refs[0].title, "User correction");
  assert.deepEqual(list.notes, []);
});

test("corrections stay when the saved lists are gone, each one finds its place alone", async () => {
  const env = fixture(),
    item = host();
  const printed = ["One", "Two", "Three"].map((name) => ({
    ...reference(`${name} printed citation`),
    identifiers: { DOI: `10.5555/${name}` },
  }));
  let fresh = printed;
  const model = env.references({
    "../sources": {
      getReferencesByAPI: async () => ({
        refs: fresh.map((ref) => ({ ...ref })),
        source: "crossref",
        status: "ok",
      }),
    },
  });
  const list = model.listOf(item);
  const load = () =>
    model.loadReferences(list, { useCache: false, fromCurrentPage: false });
  const titles = () => Array.from(list.refs, ({ title }) => title);
  await load();
  for (const at of [0, 2])
    model.keepEdit(list, at, reference(`Corrected ${at}`), list.refs[at]);
  await tick();
  await env.storage.refStorage.clearAll();
  list.refs = [];
  // The last one isn't in the list any more.
  fresh = printed.slice(0, 2);
  await load();
  assert.deepEqual(titles(), ["Corrected 0", "Two printed citation"]);
  assert.equal(list.loose.length, 1);
  model.forgetCorrection(list, list.loose[0]);
  await tick();
  fresh = printed;
  await load();
  assert.deepEqual(titles(), [
    "Corrected 0",
    "Two printed citation",
    "Three printed citation",
  ]);
  assert.deepEqual(list.notes, []);
});

test("corrections from a newer version are not written over, and the user hears of it", async () => {
  const path = `${DATA}/refs-corrections.json`;
  const newer = JSON.stringify({ v: 2, lists: { "1/A": "more" } });
  const env = fixture({
    files: disk({
      [path]: newer,
      [`${path}.bak`]: JSON.stringify({ v: 1, papers: {} }),
    }),
  });
  const model = env.references();
  const list = model.listOf(host());
  list.refs = [reference("One printed citation")];
  model.keepEdit(list, 0, reference("Corrected"), list.refs[0]);
  await tick();
  assert.equal(env.files.held.get(path).text, newer);
  assert.deepEqual(list.notes, ["unsaved"]);
});

test("References are not asked for once the paper was left, and only once however often it is shown", async () => {
  const env = fixture(),
    item = host();
  let calls = 0;
  const model = env.references({
    "../sources": {
      getReferencesByAPI: async () => {
        calls++;
        return null;
      },
    },
  });
  const panel = visitor(model);
  await panel.visit(item);
  panel.leave();
  await env.fire();
  assert.equal(calls, 0);
  await panel.visit(item);
  await panel.visit(item);
  assert.equal(env.planned(), 1);
  panel.leave();
  assert.equal(env.planned(), 0);
  await panel.visit(item);
  await env.fire();
  assert.equal(calls, 1);
});

test("cancelled first fetch remains retryable on return", async () => {
  const env = fixture(),
    item = host(),
    api = deferred();
  const model = env.references({
    "../sources": { getReferencesByAPI: () => api.promise },
  });
  const panel = visitor(model);
  await panel.visit(item);
  const { list } = panel;
  const pending = model.loadReferences(list, {
    useCache: false,
    fromCurrentPage: false,
  });
  await tick();
  panel.leave();
  api.resolve({
    refs: [reference("Late API")],
    source: "crossref",
    status: "ok",
  });
  await pending;
  assert.equal(
    list.loadedOnce,
    false,
    "cancelled first fetch must remain eligible for auto-refresh",
  );
});

test("DOI fusion checks receive refresh and interaction deadline", async () => {
  const env = fixture(),
    item = host();
  attachSyntheticReader(env, item);
  const author = env.load("src/core/authorNames.ts", {
    "./text": env.shared["../core/text"],
  });
  const fuse = env.load("src/core/fuse.ts", {
    "./text": env.shared["../core/text"],
    "./types": env.shared["../core/types"],
    "./authorNames": author,
  });
  const pdf = [1, 2].map((i) => ({
    ...reference(`Synthetic clinical treatment outcomes ${i}`),
    number: i,
    year: "2020",
    text: `Smith. Synthetic clinical treatment outcomes ${i}. 2020.`,
  }));
  // DOI-only deposits need positional checks. Fully titled references
  // can now be matched locally without any metadata requests.
  const api = pdf.map((_, i) => ({
    identifiers: { DOI: `10.5555/${i}` },
    authors: [],
  }));
  let received = [];
  const model = env.references({
    "../core/fuse": fuse,
    "../pdf/parser": { parsePDFReferences: async () => pdf },
    "../sources": {
      sources: {
        crossref: {
          getInfoByDOI: async (...args) => {
            received.push(args[1]);
            return null;
          },
        },
      },
      getReferencesByAPI: async () => ({
        refs: api,
        source: "crossref",
        status: "ok",
      }),
    },
  });
  await model.fetchReferences(model.listOf(item), {
    useCache: false,
    fromCurrentPage: false,
  });
  assert.equal(received.length, 2);
  assert.equal(received[0]?.cachePolicy, "refresh");
  assert.equal(typeof received[0]?.deadline, "number");
});

test("edited citations survive a cache reload and uniquely match reordered fresh sources", async () => {
  const env = fixture(),
    item = host();
  const first = {
    ...reference("Original citation"),
    identifiers: { DOI: "10.5555/original" },
  };
  const other = {
    ...reference("Other citation"),
    identifiers: { DOI: "10.5555/other" },
  };
  const model = env.references({
    "../sources": {
      getReferencesByAPI: async () => ({
        refs: [other, { ...first, number: 2 }],
        source: "crossref",
        status: "ok",
      }),
    },
  });
  const list = model.listOf(item);
  list.refs = [first, other];
  model.beginEdit(list);
  model.keepEdit(list, 0, reference("User corrected citation"), first);
  const persisted = await env.storage.refStorage.get(item, "FUSED");
  assert.ok(persisted[0].editBase.includes("doi:10.5555/original"));
  list.refs = [];
  const fresh = await model.fetchReferences(list, {
    useCache: false,
    fromCurrentPage: false,
  });
  assert.equal(fresh[0].title, "Other citation");
  assert.equal(fresh[1].title, "User corrected citation");
  assert.equal(fresh[1].number, 2);
  assert.deepEqual(fresh[1].identifiers, {});
  assert.ok(fresh[1].editBase.includes("doi:10.5555/original"));
});

test("cancelled API preview is discarded and the first fetch remains retryable", async () => {
  const env = fixture(),
    item = host(),
    pdf = deferred();
  attachSyntheticReader(env, item);
  const model = env.references({
    "../pdf/parser": { parsePDFReferences: () => pdf.promise },
    "../sources": {
      getReferencesByAPI: async () => ({
        refs: [reference("Preview")],
        source: "crossref",
        status: "ok",
      }),
    },
  });
  const panel = visitor(model);
  await panel.visit(item);
  const { list } = panel;
  const pending = model.loadReferences(list, {
    useCache: false,
    fromCurrentPage: false,
  });
  await tick();
  assert.equal(list.provisional, true);
  panel.leave();
  pdf.resolve([]);
  await pending;
  assert.equal(list.loadedOnce, false);
  assert.equal(list.provisional, false);
  assert.equal(list.refs.length, 0);
});

test("failed fetch demotes its API preview to a partial list instead of a pending one", async () => {
  const env = fixture(),
    item = host(),
    pdf = deferred();
  attachSyntheticReader(env, item);
  const model = env.references({
    "../pdf/parser": { parsePDFReferences: () => pdf.promise },
    "../core/fuse": {
      fuseReferences: async () => {
        throw new Error("injected fusion failure");
      },
    },
    "../sources": {
      getReferencesByAPI: async () => ({
        refs: [reference("Preview")],
        source: "crossref",
        status: "ok",
      }),
    },
  });
  const panel = visitor(model);
  await panel.visit(item);
  const { list } = panel;
  const pending = model.loadReferences(list, {
    useCache: false,
    fromCurrentPage: false,
  });
  await tick();
  assert.equal(list.provisional, true);
  pdf.resolve([reference("Printed PDF entry")]);
  await pending;
  assert.equal(list.provisional, false);
  assert.equal(list.partial, true);
  assert.deepEqual(list.notes, ["partial"]);
  assert.equal(model.isEditable(list), false);
  assert.deepEqual(panel.titles(), ["Preview"]);
  assert.equal(panel.busy, false);
  assert.equal(await env.storage.refStorage.get(item, "FUSED"), undefined);
});

test("edit evidence rejects a conflicting original DOI despite identical citation text", async () => {
  const env = fixture(),
    item = host();
  const edited = {
    ...reference("User edit of original paper"),
    identifiers: { DOI: "10.5555/corrected" },
    editBase: ["doi:10.5555/original", "text:Same citation"],
  };
  const model = env.references({
    "../sources": {
      sources: { crossref: {} },
      getReferencesByAPI: async () => ({
        refs: [
          {
            ...reference("Same citation"),
            identifiers: { DOI: "10.5555/another" },
          },
        ],
        source: "crossref",
        status: "ok",
      }),
    },
  });
  const state = model.listOf(item);
  state.refs = [edited];
  const result = await model.fetchReferences(state, {
    useCache: false,
    fromCurrentPage: false,
  });
  assert.deepEqual(
    Array.from(result, ({ title }) => title),
    ["Same citation"],
  );
  assert.deepEqual(state.notes, ["loose"]);
  assert.equal(state.loose[0].title, edited.title);
});

test("showing the same paper again keeps a pending manual refresh alive", async () => {
  const env = fixture(),
    item = host(),
    api = deferred();
  let calls = 0;
  const model = env.references({
    "../sources": {
      getReferencesByAPI: () => {
        calls++;
        return api.promise;
      },
    },
  });
  const list = model.listOf(item);
  list.refs = [reference("Previous")];
  list.loadedOnce = true;
  const panel = visitor(model);
  await panel.visit(item);
  const pending = model.loadReferences(list, {
    useCache: false,
    fromCurrentPage: false,
  });
  await tick();
  await panel.visit(item);
  api.resolve({
    refs: [reference("Updated")],
    source: "crossref",
    status: "ok",
  });
  await pending;
  await env.fire();
  assert.deepEqual(panel.titles(), ["Updated"]);
  assert.equal(calls, 1);
  assert.equal(panel.busy, false);
});

test("legacy fused snapshots remain recoverable after subsequent refreshes and edits", async () => {
  const env = fixture(),
    item = host();
  await env.storage.refStorage.set(item, "FUSED", [
    reference("Unmarked legacy correction"),
  ]);
  await env.storage.refStorage.set(item, "FUSED", [reference("Fresh source")]);
  await env.storage.refStorage.set(item, "FUSED", [reference("Later edit")]);
  assert.equal(
    (await env.storage.refStorage.get(item, "FUSED"))[0].title,
    "Later edit",
  );
  assert.equal(
    (await env.storage.refStorage.get(item, "FUSED_BEFORE_REFRESH"))[0].title,
    "Unmarked legacy correction",
  );
});

test("an empty list knows why it is empty", async () => {
  const unlisted = null,
    offline = { refs: [], status: "unavailable" };
  for (const [name, fields, pdf, answer] of [
    ["unlisted", {}, false, unlisted],
    ["offline", {}, false, offline],
    ["nowhere", {}, true, unlisted],
    ["offline", {}, true, offline],
    ["nowhere", { DOI: "" }, true, unlisted],
  ]) {
    const env = fixture(),
      item = host();
    Object.assign(item.fields, fields);
    if (pdf) attachSyntheticReader(env, item);
    const model = env.references({
      "../sources": { getReferencesByAPI: async () => answer },
    });
    const panel = visitor(model);
    await panel.visit(item);
    assert.equal(panel.list.absence, undefined, "nobody was asked yet");
    await env.fire();
    for (let i = 0; i < 5; i++) await tick();
    assert.equal(panel.list.absence, name);
    assert.equal(panel.busy, false);
  }
  // Nothing to ask by and nothing to read: that takes no request.
  const env = fixture(),
    item = host();
  item.fields.DOI = "";
  const model = env.references({
    "../sources": { getReferencesByAPI: () => assert.fail("asked") },
  });
  const panel = visitor(model);
  await panel.visit(item);
  await env.fire();
  assert.equal(panel.list.absence, "unknown");
});

test("opening the PDF loads a list that could not be found without it", async () => {
  for (const during of [false, true]) {
    const env = fixture(),
      item = host(),
      online = deferred();
    let parsed = 0;
    const model = env.references({
      "../sources": {
        sources: { crossref: {} },
        getReferencesByAPI: () => online.promise,
      },
      "../pdf/parser": {
        parsePDFReferences: async () => {
          parsed++;
          return [reference("Printed in the PDF")];
        },
      },
    });
    const openPDF = () => {
      env.globals.Zotero.Items.get = () => ({
        id: 2,
        parentID: item.id,
        libraryID: item.libraryID,
      });
      env.globals.Zotero.Reader._readers = [{ itemID: 2 }];
    };
    const settle = async () => {
      for (let i = 0; i < 6; i++) await tick();
    };
    const library = visitor(model);
    await library.visit(item);
    await env.fire();
    if (during) openPDF();
    online.resolve(null);
    await settle();
    assert.equal(parsed, 0);
    let panel = library;
    if (!during) {
      assert.equal(library.refs.length, 0);
      // Without a PDF, coming back does not ask the sources again.
      await library.visit(item);
      assert.equal(env.planned(), 0);
      openPDF();
      panel = visitor(model);
      await panel.visit(item);
    }
    await env.fire();
    await settle();
    assert.equal(parsed, 1);
    assert.equal(panel.refs.length, 1);
  }
});

/** An entry with its place in the PDF. */
const printed = (title, page = 7) => ({
  ...reference(title),
  page,
  x: 1,
  y: 2,
});
const settled = async () => {
  for (let i = 0; i < 6; i++) await tick();
};
/** A parser that knows what is in the PDF, however it gets to see it. */
const parserFor = (seen, answer, status = "extracted") => ({
  parsePDFReferences: async (reader, options) => {
    seen.push({ reader, ...options });
    options.onDiagnostics({ status });
    return answer();
  },
});

test("a closed PDF is read for someone who asks, never for someone who looks", async () => {
  const env = fixture(),
    item = host();
  const parsed = [],
    opened = [];
  let requests = 0;
  const model = env.references({
    "../pdf/closedPDF": {
      readClosedPDF: async (paper, read, stopped) => {
        opened.push(paper);
        assert.equal(stopped(), false);
        return read({ itemID: 9 });
      },
    },
    "../pdf/parser": parserFor(parsed, () => [printed("In the PDF")]),
    "../sources": {
      getReferencesByAPI: async () => {
        requests++;
        return { refs: [], status: "ok" };
      },
    },
  });
  const panel = visitor(model);
  await panel.visit(item);
  await env.fire();
  await settled();
  assert.deepEqual([requests, opened.length], [1, 0]);
  assert.equal(panel.list.absence, "unlisted");
  assert.equal(panel.list.needsOpening, undefined);
  await model.loadReferences(panel.list, {
    useCache: true,
    fromCurrentPage: false,
    closedPDF: true,
  });
  assert.deepEqual(opened, [item]);
  assert.equal(parsed[0].reader.itemID, 9);
  assert.deepEqual(panel.titles(), ["In the PDF"]);
  assert.equal(panel.list.needsOpening, false);
  await env.storage.refStorage.flush();
  assert.deepEqual(Object.keys(env.saved()).sort(), ["FUSED", "PDF"]);
  // Another plugin asks for papers that nobody looks at.
  const other = host(5);
  other.key = "OTHERKEY";
  const read = await model.readReferences(other, () => false);
  assert.deepEqual(opened, [item, other]);
  assert.equal(read.refs[0].page, 7);
  assert.equal(read.complete, true);
});

test("a closed PDF has its own time, however long it waited", async (t) => {
  const env = fixture(),
    item = host();
  const now = Date.now();
  const clock = t.mock.method(Date, "now", () => now);
  const parsed = [];
  let lookedUp;
  const model = env.references({
    "../pdf/closedPDF": {
      readClosedPDF: async (_item, read) => {
        clock.mock.mockImplementation(() => now + 300_000);
        return read({});
      },
    },
    "../pdf/parser": parserFor(parsed, () => [printed("In the PDF")]),
    "../core/fuse": {
      fuseReferences: async (pdf, _api, _source, lookUp) => {
        await lookUp("10.1000/x");
        return { refs: pdf, tailStart: pdf.length, stats: {} };
      },
    },
    "../sources": {
      sources: {
        crossref: {
          getInfoByDOI: async (_doi, options) => (lookedUp = options),
        },
      },
    },
  });
  await model.loadReferences(model.listOf(item), {
    useCache: false,
    fromCurrentPage: false,
    closedPDF: true,
  });
  assert.equal(parsed[0].deadline, now + 330_000);
  assert.equal(lookedUp.deadline, now + 330_000);
  assert.equal(lookedUp.cachePolicy, "refresh");
});

test("a closed PDF that has to be opened first takes nothing from the online list", async () => {
  for (const [readClosedPDF, answer] of [
    [async () => undefined, "online"],
    [async () => Promise.reject(new Error("password")), "online"],
    [async () => undefined, "none"],
  ]) {
    const env = fixture(),
      item = host();
    const model = env.references({
      "../pdf/closedPDF": { readClosedPDF },
      "../sources": {
        getReferencesByAPI: async () => ({
          refs: answer === "none" ? [] : [reference("Online")],
          source: "crossref",
          status: "ok",
        }),
      },
    });
    const list = model.listOf(item);
    await model.loadReferences(list, {
      useCache: false,
      fromCurrentPage: false,
      closedPDF: true,
    });
    assert.equal(list.needsOpening, true);
    if (answer === "none") {
      assert.equal(list.absence, "unlisted");
      continue;
    }
    assert.deepEqual(
      list.refs.map((ref) => ref.title),
      ["Online"],
    );
    assert.equal(list.partial, false);
    assert.deepEqual(list.notes, []);
    await env.storage.refStorage.flush();
    assert.equal(env.saved().FUSED.refs.length, 1);
  }
});

/** A paper whose saved list came from the web, and whose PDF is open now. */
async function openedLater(answer, { status, change, prefs = {} } = {}) {
  const env = fixture(),
    item = host();
  for (const [key, value] of Object.entries(prefs)) env.prefs.set(key, value);
  const online = { ...reference("Online"), source: "crossref" };
  await env.storage.refStorage.set(item, "API", [online]);
  await env.storage.refStorage.set(item, "FUSED", [
    { ...online, ...change, onlineOnly: true },
  ]);
  attachSyntheticReader(env, item);
  const parsed = [];
  const model = env.references({
    "../pdf/parser": parserFor(parsed, answer, status),
    "../sources": { getReferencesByAPI: () => assert.fail("asked online") },
  });
  const panel = visitor(model);
  await panel.visit(item);
  assert.deepEqual(panel.titles(), ["Online"], "there without any waiting");
  assert.equal(parsed.length, 0);
  await env.fire();
  await settled();
  await env.storage.refStorage.flush();
  return { env, item, model, panel, parsed };
}

test("a PDF that is opened later completes a list from the web, once", async () => {
  const entries = () => [printed("Online"), printed("Only in the PDF", 8)];
  const { env, item, panel, parsed } = await openedLater(entries);
  assert.equal(parsed.length, 1);
  assert.deepEqual(panel.titles(), ["Online", "Only in the PDF"]);
  assert.equal(panel.refs[0].page, 7);
  assert.equal(env.saved().FUSED.refs.length, 2);
  assert.equal(env.saved().PDF.refs.length, 2);
  await panel.visit(item);
  await env.fire();
  await settled();
  assert.equal(parsed.length, 1);
});

test("a PDF that adds nothing for certain leaves the list from the web alone", async () => {
  for (const [answer, options, tried] of [
    [() => [], {}, 1],
    [() => [printed("Half a list")], { status: "partial" }, 1],
    [() => Promise.reject(new Error("unreadable")), {}, 1],
    // What the user corrected is not read again behind their back.
    [() => [printed("Other")], { change: { editBase: ["text:x"] } }, 0],
    [() => [printed("Other")], { prefs: { autoRefresh: false } }, 0],
  ]) {
    const { env, item, model, panel, parsed } = await openedLater(
      answer,
      options,
    );
    assert.equal(parsed.length, tried);
    assert.deepEqual(panel.titles(), ["Online"]);
    assert.equal(panel.busy, false);
    assert.deepEqual(panel.list.notes, []);
    assert.equal(model.isEditable(panel.list), true);
    assert.equal(env.saved().FUSED.refs[0].title, "Online");
    // Nor is it tried again each time someone looks.
    await panel.visit(item);
    await env.fire();
    await settled();
    assert.equal(parsed.length, tried);
  }
});

test("a PDF opened while the web answered, or left too early, is still read", async () => {
  const env = fixture(),
    item = host(),
    online = deferred();
  const parsed = [];
  let reading = deferred();
  const model = env.references({
    "../pdf/parser": parserFor(parsed, () => reading.promise),
    "../sources": { getReferencesByAPI: () => online.promise },
  });
  const panel = visitor(model);
  await panel.visit(item);
  await env.fire();
  attachSyntheticReader(env, item);
  online.resolve({
    refs: [reference("Online")],
    source: "crossref",
    status: "ok",
  });
  await settled();
  assert.deepEqual(panel.titles(), ["Online"]);
  await env.fire();
  await settled();
  assert.equal(parsed.length, 1);
  // The user goes on to another paper before it is done.
  panel.leave();
  assert.equal(parsed[0].shouldCancel(), true);
  reading.resolve([printed("Too late")]);
  await settled();
  reading = deferred();
  await panel.visit(item);
  assert.deepEqual(panel.titles(), ["Online"]);
  await env.fire();
  await settled();
  assert.equal(parsed.length, 2);
  reading.resolve([printed("In the PDF")]);
  await settled();
  assert.deepEqual(panel.titles(), ["In the PDF"]);
});

/** A place that shows a list, reduced to what the model needs from it. */
function plainView(list) {
  const view = {
    shown: true,
    rows: [],
    live: () => view.shown,
    update: () => {
      view.rows = list.refs.map((ref) => ref.title);
    },
  };
  return view;
}

test("a paper outside the library can be followed without touching saved lists", async () => {
  const env = fixture(),
    { refSubject } = env.shared["../core/subject"],
    asked = [];
  env.globals.Zotero.Reader._readers = [{ itemID: 2 }];
  env.prefs.set("autoRefresh", true);
  const answer = (name, value) => (paper) => {
    asked.push([name, paper.identifiers ?? paper]);
    return Promise.resolve(value);
  };
  const paper = {
    ...reference("Not collected yet"),
    year: "2019",
    identifiers: { DOI: "10.5555/OUTSIDE", openAlex: "W7" },
  };
  const sources = {
    sources: { crossref: {} },
    getReferencesByAPI: answer("references", {
      refs: [reference("Cited by it")],
      source: "crossref",
      status: "ok",
    }),
    getCitationsByAPI: answer("citations", {
      items: [reference("Citing it")],
      source: "openalex",
      total: 1,
    }),
    getRelatedByAPI: answer("related", relatedResult([reference("Near it")])),
  };
  const subject = refSubject(paper, 2);
  assert.equal(
    subject.key,
    refSubject({ ...paper, identifiers: { DOI: "10.5555/outside" } }, 2).key,
  );
  assert.notEqual(subject.key, refSubject(paper, 1).key);
  assert.equal(refSubject({ ...reference(""), text: "[7]" }, 1), undefined);

  const { showReferences, referencesOf } = env.references({
    "../sources": sources,
    "../pdf/parser": {
      parsePDFReferences: () => assert.fail("another paper's PDF was read"),
    },
  });
  const references = referencesOf(subject),
    view = plainView(references);
  await showReferences(references, view);
  assert.deepEqual(asked, [], "nothing is requested before the user stays");
  await env.fire();
  assert.deepEqual(view.rows, ["Cited by it"]);
  assert.equal(references.refs[0].source, "crossref");

  const { citationsOf, loadMoreCitations } = env.citations({
    "../sources": sources,
  });
  const citations = citationsOf(subject),
    citing = plainView(citations);
  citations.views.add(citing);
  await loadMoreCitations(citations);
  assert.deepEqual(citing.rows, ["Citing it"]);

  const { relatedOf, showRelated } = env.related({ "../sources": sources });
  const related = relatedOf(subject),
    near = plainView(related);
  showRelated(related, near, true);
  await env.fire();
  assert.deepEqual(near.rows, ["Near it"]);

  assert.deepEqual(
    asked.map(([name, ids]) => [name, ids.DOI, ids.openAlex]),
    ["references", "citations", "related"].map((name) => [
      name,
      "10.5555/OUTSIDE",
      "W7",
    ]),
  );
  await env.storage.refStorage.flush();
  assert.deepEqual(env.files.papers(), [], "only library items are saved");
});

test("every place that shows a list is updated, and the last one to leave stops its load", async () => {
  const env = fixture(),
    first = deferred(),
    second = deferred();
  let calls = 0;
  const model = env.references({
    "../sources": {
      sources: { crossref: {} },
      getReferencesByAPI: () =>
        ++calls === 1 ? first.promise : second.promise,
    },
  });
  const list = model.listOf(host()),
    pane = plainView(list),
    workbench = plainView(list),
    load = () =>
      model.loadReferences(list, { useCache: false, fromCurrentPage: false });
  await model.showReferences(list, pane);
  await model.showReferences(list, workbench);
  const loading = load();
  model.leaveReferences(list, pane);
  first.resolve({
    refs: [reference("Loaded once")],
    source: "crossref",
    status: "ok",
  });
  await loading;
  assert.deepEqual(workbench.rows, ["Loaded once"]);
  assert.deepEqual(pane.rows, [], "a view that left is not painted");

  const abandoned = load();
  model.leaveReferences(list, workbench);
  second.resolve({
    refs: [reference("Nobody waited")],
    source: "crossref",
    status: "ok",
  });
  await abandoned;
  assert.deepEqual(
    list.refs.map((ref) => ref.title),
    ["Loaded once"],
  );
});

test("a saved list that is read late does not replace a newer one", async () => {
  const gate = deferred(),
    env = fixture(),
    item = host();
  await env.storage.refStorage.set(item, "FUSED", [reference("Saved")]);
  const { refStorage } = env.storage;
  const model = env.references({
    "../core/storage": {
      ...env.storage,
      refStorage: {
        needsPDFRefresh: async () => false,
        find: async (...args) => {
          await gate.promise;
          return refStorage.find(...args);
        },
      },
    },
  });
  const list = model.listOf(item),
    view = plainView(list),
    showing = model.showReferences(list, view);
  await tick();
  list.refs = [reference("Loaded meanwhile")];
  gate.resolve();
  await showing;
  assert.equal(list.refs[0].title, "Loaded meanwhile");
});

test("a library item and a listed paper are described to the sources alike", () => {
  const { itemQuery, itemSubject, refSubject, subjectQuery } =
    fixture().shared["../core/subject"];
  const item = host();
  Object.assign(item.fields, {
    title: "一篇论文",
    DOI: "",
    url: "https://kns.cnki.net/kcms/detail/detail.aspx?filename=A",
  });
  item.getCreatorsJSON = () => [
    { creatorType: "author", firstName: "Ada", lastName: "Smith" },
    { creatorType: "editor", name: "Editor" },
    { creatorType: "author", name: "Study Group" },
  ];
  const query = itemQuery(item);
  assert.deepEqual(query.identifiers, { CNKI: item.fields.url });
  assert.equal(query.title, "一篇论文");
  assert.equal(query.year, "2024");
  assert.deepEqual(query.authors(), ["Ada Smith", "Study Group"]);
  assert.deepEqual(
    subjectQuery(itemSubject(item)).identifiers,
    query.identifiers,
  );

  const paper = { ...reference("Listed"), year: "2020" },
    listed = subjectQuery(refSubject(paper, 1));
  assert.deepEqual(
    [listed.title, listed.year, listed.identifiers, listed.authors()],
    ["Listed", "2020", {}, paper.authors],
  );
});

/** What a lookup says about a paper. */
const work = (title, citationCount, extra = {}) => ({
  ...reference(title),
  authors: ["Ada Smith", "Bo Li"],
  citationCount,
  ...extra,
  identifiers: { openAlex: `W${citationCount}`, ...extra.identifiers },
});

test("a lookup adds counts, retractions and missing titles, and leaves print and corrections alone", async () => {
  const env = fixture(),
    item = host(),
    pending = [],
    noted = [];
  const entry = (DOI, extra) => ({
    ...reference(undefined),
    text: `Printed citation of ${DOI}`,
    source: "crossref",
    ...extra,
    identifiers: { DOI },
  });
  const model = env.references({
    "../sources": {
      getReferencesByAPI: async () => ({
        refs: [
          entry("10.5555/titled", { title: "Printed title", year: "2001" }),
          entry("10.5555/nameless"),
          entry("10.5555/unknown", { title: "Known to nobody" }),
          entry("10.5555/corrected", { title: "Before the correction" }),
        ],
        source: "crossref",
        status: "ok",
      }),
      lookUpWorks: (papers) => {
        const { promise, resolve } = deferred();
        pending.push({ papers, resolve });
        return promise;
      },
    },
    "./citations": {
      noteCitedPaper: (subject, paper) => noted.push([subject.key, paper]),
    },
  });
  const list = model.listOf(item),
    view = plainView(list),
    changes = [];
  const { update } = view;
  view.update = (change) => {
    changes.push(change);
    update();
  };
  list.views.add(view);
  await model.loadReferences(list, { useCache: false, fromCurrentPage: false });
  assert.equal(list.refs[0].citationCount, undefined, "unknown is not 0");
  const [first] = pending;
  assert.deepEqual(
    first.papers.map(({ identifiers, nameless }) => [
      identifiers.DOI,
      !!nameless,
    ]),
    [
      ["10.5555/a", false],
      ["10.5555/titled", false],
      ["10.5555/nameless", true],
      ["10.5555/unknown", false],
      ["10.5555/corrected", false],
    ],
  );

  // The user corrects an entry while the answer is on its way.
  model.keepEdit(
    list,
    3,
    { ...reference("My correction"), identifiers: { DOI: "10.5555/mine" } },
    list.refs[3],
  );
  changes.length = 0;
  first.resolve({
    works: [
      work("The paper itself", 7168),
      work("Another title", 12, { retracted: true, year: "1999" }),
      work("Found title", 0, { primaryVenue: "Nature", year: "2010" }),
      undefined,
      work("Wrong paper", 99),
    ],
    complete: true,
  });
  await tick();
  assert.deepEqual(changes, ["facts"]);
  assert.deepEqual(
    noted.map(([key, paper]) => [key, paper.citationCount]),
    [[list.subject.key, 7168]],
  );
  const facts = () =>
    list.refs.map((ref) => [
      ref.title,
      ref.year,
      ref.authors[0],
      ref.citationCount,
      !!ref.retracted,
    ]);
  assert.deepEqual(facts(), [
    ["Printed title", "2001", "Synthetic Author", 12, true],
    ["Found title", "2010", "Ada Smith", 0, false],
    ["Known to nobody", undefined, "Synthetic Author", undefined, false],
    ["My correction", undefined, "Synthetic Author", undefined, false],
  ]);
  assert.equal(list.refs[1].text, "Printed citation of 10.5555/nameless");
  assert.equal(list.refs[1].identifiers.DOI, "10.5555/nameless");

  // The correction is looked up by itself and keeps its own words.
  pending[1].resolve({
    works: [undefined, work("Title of the corrected paper", 3)],
    complete: true,
  });
  await tick();
  assert.deepEqual(facts()[3].slice(0, 4), [
    "My correction",
    undefined,
    "Synthetic Author",
    3,
  ]);

  // Everything is saved with the list, and nothing is put aside for recovery.
  const { refStorage } = env.storage;
  assert.deepEqual(
    (await refStorage.get(item, "FUSED")).map((ref) => ref.citationCount),
    [12, 0, undefined, 3],
  );
});

/** The real matcher in place of the stand-in. */
const strictFuse = ({ load, shared }) => ({
  "../core/fuse": load("src/core/fuse.ts", {
    "./text": shared["../core/text"],
    "./authorNames": load("src/core/authorNames.ts", {
      "./text": shared["../core/text"],
    }),
  }),
});

test("entries without an identifier are named from OpenAlex's own list, and only those that are surely the same", async () => {
  const env = fixture(),
    item = host(),
    title = (name) => `A synthetic study of ${name} in adults`,
    entry = (name, extra) => ({
      ...reference(title(name)),
      text: `Smith A. ${title(name)}. Journal. 2001`,
      authors: ["Ada Smith"],
      year: "2001",
      source: "crossref",
      ...extra,
    }),
    own = (name, id, extra) =>
      work(title(name), id, {
        year: "2001",
        source: "openalex",
        ...extra,
        identifiers: { DOI: `10.5555/${id}`, ...extra?.identifiers },
      });
  const asked = [];
  let answer;
  const model = env.references({
    ...strictFuse(env),
    "../sources": {
      getReferencesByAPI: async () => ({
        refs: [
          entry("one drug", { identifiers: { DOI: "10.5555/known" } }),
          entry("sleep"),
          entry("another year", { year: "2002" }),
          entry("another author", { authors: ["Cy Wu"] }),
          entry("two versions"),
          entry("x", { title: "Short title" }),
          entry("corrected"),
          // nothing but the printed citation, as some publishers leave it
          {
            ...reference(undefined),
            authors: [],
            text: `Smith, A. (2001). ${title("plain text")}. Journal, 1, 2.`,
            source: "crossref",
          },
          // either of them could be the work that OpenAlex means
          entry("two editions", { identifiers: { DOI: "10.5555/first" } }),
          entry("two editions"),
          // it has an identifier, if only one that OpenAlex doesn't know
          entry("a dataset", { identifiers: { DOI: "10.5555/dataset" } }),
        ],
        source: "crossref",
        status: "ok",
      }),
      lookUpWorks: async ([, ...entries]) => ({
        works: [
          work("The paper", 1),
          ...entries.map(({ identifiers }) =>
            identifiers.DOI === "10.5555/known"
              ? own("one drug", 2)
              : undefined,
          ),
        ],
        complete: true,
      }),
      lookUpReferences: (...args) => {
        asked.push(args);
        answer = deferred();
        return answer.promise;
      },
    },
  });
  const list = model.listOf(item),
    view = plainView(list),
    changes = [];
  const { update } = view;
  view.update = (change) => {
    changes.push(change);
    update();
  };
  list.views.add(view);
  await model.loadReferences(list, { useCache: false, fromCurrentPage: false });
  await tick();
  assert.equal(view.rows.length, 11, "the list doesn't wait for it");
  assert.equal(asked.length, 1);
  assert.equal(asked[0][0], "W1");
  assert.ok(asked[0][1].has("W2"), "what is known isn't asked about again");

  const before = list.refs.map(({ title, text }) => [title, text]);
  model.keepEdit(
    list,
    6,
    { ...list.refs[6], title: "My correction" },
    list.refs[6],
  );
  changes.length = 0;
  answer.resolve([
    own("sleep", 11, { retracted: true }),
    own("another year", 12),
    own("another author", 13),
    own("two versions", 14),
    own("two versions", 15),
    { ...own("x", 16), title: "Short title" },
    own("corrected", 17),
    own("plain text", 18),
    own("nobody here", 19),
    own("two editions", 20, { identifiers: { DOI: undefined } }),
    own("a dataset", 21, { identifiers: { DOI: undefined } }),
  ]);
  await tick();
  assert.deepEqual(changes, ["facts"], "the rows stay where they are");
  assert.deepEqual(
    list.refs.map(({ identifiers, citationCount }) => [
      identifiers.DOI,
      citationCount,
    ]),
    [
      ["10.5555/known", 2],
      ["10.5555/11", 11],
      [undefined, undefined],
      [undefined, undefined],
      [undefined, undefined],
      [undefined, undefined],
      [undefined, undefined],
      ["10.5555/18", 18],
      ["10.5555/first", undefined],
      [undefined, undefined],
      ["10.5555/dataset", undefined],
    ],
  );
  assert.equal(list.refs[1].retracted, true);
  assert.equal(list.refs[1].source, "crossref");
  assert.equal(list.refs[6].title, "My correction");
  assert.equal(list.refs[7].title, title("plain text"));
  assert.deepEqual(
    list.refs.slice(0, 6).map(({ title, text }) => [title, text]),
    before.slice(0, 6),
  );
  // it is saved with the list; what the sources said themselves stays so
  const { refStorage } = env.storage;
  const dois = async (slot) =>
    (await refStorage.get(item, slot)).map((ref) => ref.identifiers.DOI);
  assert.deepEqual((await dois("FUSED"))[1], "10.5555/11");
  assert.deepEqual((await dois("API"))[1], undefined);
});

test("OpenAlex's own list is asked for once, only where something is missing, and again after a failure", async () => {
  const known = { identifiers: { DOI: "10.5555/a" } };
  const corrected = { editBase: ["text:Saved"] };
  for (const [what, entry, paper, failing, expected] of [
    ["nothing is missing", known, 1, false, [0, 0]],
    ["the user corrected the entry", corrected, 1, false, [0, 0]],
    ["OpenAlex doesn't know the paper", {}, undefined, false, [0, 0]],
    ["an entry has no identifier", {}, 1, false, [1, 1]],
    ["it could not be reached", {}, 1, true, [1, 2]],
  ]) {
    const env = fixture(),
      item = host();
    let asked = 0;
    await env.storage.refStorage.set(item, "FUSED", [
      { ...reference("Saved"), ...entry },
    ]);
    const model = env.references({
      "../sources": {
        lookUpWorks: async () => ({
          works: [paper && work("The paper", paper)],
          complete: true,
        }),
        lookUpReferences: async () => {
          asked++;
          return failing ? undefined : [];
        },
      },
    });
    const list = model.listOf(item),
      view = plainView(list);
    for (const count of expected) {
      await model.showReferences(list, view);
      await env.fire();
      assert.equal(asked, count, what);
    }
  }
});

test("OpenAlex's own list is of no use once the paper is another one or its list was read again", async () => {
  const title = "A synthetic study of sleep in adults";
  const anew = { useCache: false, fromCurrentPage: false };
  for (const [what, times, meanwhile] of [
    ["another paper", 1, ({ item }) => (item.fields.DOI = "10.5555/b")],
    ["read again", 2, ({ model, list }) => model.loadReferences(list, anew)],
  ]) {
    const env = fixture(),
      item = host(),
      answers = [],
      changes = [];
    const model = env.references({
      ...strictFuse(env),
      "../sources": {
        getReferencesByAPI: async () => ({
          refs: [{ ...reference(title), year: "2001", source: "crossref" }],
          source: "crossref",
          status: "ok",
        }),
        lookUpWorks: async () => ({
          works: [work("The paper", 1)],
          complete: true,
        }),
        lookUpReferences: () => {
          answers.push(deferred());
          return answers.at(-1).promise;
        },
      },
    });
    const list = model.listOf(item);
    await model.loadReferences(list, anew);
    await tick();
    await meanwhile({ item, model, list });
    await tick();
    list.views.add({ live: () => true, update: (one) => changes.push(one) });
    const found = work(title, 2, {
      authors: ["Synthetic Author"],
      year: "2001",
      identifiers: { DOI: "10.5555/2" },
    });
    assert.equal(answers.length, times, what);
    answers[0].resolve([found]);
    await tick();
    assert.equal(list.refs[0].identifiers.DOI, undefined, what);
    assert.deepEqual(changes, [], what);
    answers[1]?.resolve([found]);
    await tick();
    assert.equal(list.refs[0].identifiers.DOI, answers[1] && "10.5555/2", what);
  }
});

test("a saved list is shown first and looked up once, when the user stays and allows it", async () => {
  for (const autoRefresh of [true, false]) {
    const env = fixture(),
      item = host();
    let lookups = 0;
    env.prefs.set("autoRefresh", autoRefresh);
    env.prefs.set("notAutoRefreshItemTypes", "");
    await env.storage.refStorage.set(item, "FUSED", [
      { ...reference("Saved"), citationCount: 5 },
    ]);
    const model = env.references({
      "../sources": {
        getReferencesByAPI: () => assert.fail("a saved list was loaded again"),
        lookUpWorks: async () => ({
          works: [undefined, ++lookups === 1 ? undefined : work("Saved", 6)],
          // The first time OpenAlex is out of reach.
          complete: lookups > 1,
        }),
      },
    });
    const list = model.listOf(item),
      view = plainView(list),
      visit = async () => {
        await model.showReferences(list, view);
        await env.fire();
      };
    await model.showReferences(list, view);
    assert.deepEqual(view.rows, ["Saved"]);
    assert.equal(lookups, 0, "nothing is asked while browsing");
    await env.fire();
    assert.equal(lookups, autoRefresh ? 1 : 0);
    assert.equal(list.refs[0].citationCount, 5, "the saved count stays");
    await visit();
    assert.equal(lookups, autoRefresh ? 2 : 0, "a failed lookup is repeated");
    assert.equal(list.refs[0].citationCount, autoRefresh ? 6 : 5);
    await visit();
    assert.equal(lookups, autoRefresh ? 2 : 0, "a complete one is not");
    const saved = await env.storage.refStorage.get(item, "FUSED");
    assert.equal(saved[0].citationCount, autoRefresh ? 6 : 5);
  }
});

test("the citing papers can be sorted, narrowed and searched without losing the list on the way", async () => {
  const env = fixture(),
    asked = [];
  let answer;
  const model = env.citations({
    "../sources": {
      getCitationsByAPI: (
        ids,
        offset,
        _limit,
        { query, only, cachePolicy },
      ) => {
        asked.push([ids.openAlex, offset, query, only, cachePolicy]);
        return answer;
      },
    },
  });
  const page = (titles, total, nextOffset) => ({
    items: titles.map(reference),
    source: "openalex",
    total,
    nextOffset,
  });
  const list = model.listOf(host()),
    view = plainView(list),
    titles = () => list.refs.map((ref) => ref.title);
  list.views.add(view);
  // The lookup of the paper itself tells the total before anything is loaded.
  model.noteCitedPaper(list.subject, work("The paper", 7170));
  assert.equal(list.total, 7170);
  assert.equal(list.exhausted, false);

  answer = page(["Most cited"], 7168, 1);
  await model.loadMoreCitations(list);
  assert.deepEqual(asked.at(-1), ["W7170", 0, {}, undefined, "default"]);
  assert.equal(list.total, 7168);

  // A question that is still open leaves the list as it is.
  const slow = deferred();
  answer = slow.promise;
  const reviews = model.askCitations(list, { reviews: true });
  assert.equal(list.loading, true);
  assert.deepEqual(titles(), ["Most cited"]);
  // Another one overtakes it.
  answer = page(["Newest review"], 84, 1);
  await model.askCitations(list, { reviews: true, newest: true });
  slow.resolve(page(["Too late"], 84));
  await reviews;
  assert.deepEqual(titles(), ["Newest review"]);
  assert.equal(list.found, 84);
  assert.equal(list.total, 7168, "the paper is still cited as often");
  assert.equal(list.loading, false);

  // More of the same question.
  answer = page(["Older review"], 84, 2);
  await model.loadMoreCitations(list);
  assert.deepEqual(asked.at(-1).slice(1, 4), [
    1,
    { reviews: true, newest: true },
    "openalex",
  ]);
  assert.deepEqual(titles(), ["Newest review", "Older review"]);

  // A failed question can be repeated, or dropped for the list that is there.
  answer = null;
  await model.askCitations(list, { words: "statin" });
  assert.equal(list.failed, true);
  assert.deepEqual(titles(), ["Newest review", "Older review"]);
  answer = page(["About statins"], 1);
  await model.loadMoreCitations(list);
  assert.deepEqual(asked.at(-1).slice(1), [
    0,
    { words: "statin" },
    undefined,
    "refresh",
  ]);
  assert.deepEqual(titles(), ["About statins"]);
  assert.equal(list.exhausted, true);
  answer = null;
  await model.askCitations(list, {});
  assert.equal(list.failed, true);
  const requests = asked.length;
  await model.askCitations(list, { words: "statin" });
  assert.equal(list.failed, false);
  assert.equal(asked.length, requests, "that answer is still there");
});
