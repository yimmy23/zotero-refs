import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, URL } from "node:url";
import { transformSync } from "esbuild";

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
  for (let i = 0; i < 20; i++) await Promise.resolve();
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
function relatedPanel(env, related) {
  related.registerRelatedSection();
  const pane = env.panes.get("related-papers"),
    doc = document(),
    section = doc.createElement("collapsible-section"),
    summaries = [];
  doc.body.root = false;
  section.root = true;
  section.open = true;
  section.append(doc.body);
  return {
    pane,
    doc,
    section,
    summaries,
    render: (item) =>
      pane.onAsyncRender({
        body: doc.body,
        item,
        setSectionSummary: (value) => summaries.push(value),
      }),
    rows: () => doc.body.querySelectorAll(".references-row"),
    titles: () =>
      doc.body.querySelectorAll(".references-row").map((row) => row.ref.title),
    status: () =>
      doc.body.querySelector(".references-related-status").textContent,
    list: () => doc.body.querySelector(".references-list"),
    reload: () => doc.body.querySelector(".references-toolbar").children[1],
    toggle: (open) => {
      section.open = open;
      pane.onToggle({ body: doc.body });
    },
  };
}
class Element {
  constructor(tag, doc) {
    this.localName = tag;
    this.ownerDocument = doc;
    this.children = [];
    this.dataset = {};
    this.attributes = new Map();
    this.style = {};
    this.events = new Map();
    this.className = "";
    this.hidden = false;
    this.value = "";
    this.classList = {
      add: (name) => {
        this.className += " " + name;
      },
    };
  }
  get isConnected() {
    return !!(this.root || this.parentElement?.isConnected);
  }
  set textContent(value) {
    for (const child of this.children) child.parentElement = undefined;
    this.children = [];
    this.text = String(value);
  }
  get textContent() {
    return (
      (this.text || "") +
      this.children.map((child) => child.textContent).join("")
    );
  }
  append(...children) {
    for (let child of children) {
      if (typeof child === "string") {
        const text = this.ownerDocument.createElement("text");
        text.textContent = child;
        child = text;
      }
      child.parentElement = this;
      this.children.push(child);
    }
  }
  appendChild(child) {
    this.append(child);
    return child;
  }
  setAttribute(key, value) {
    this.attributes.set(key, String(value));
  }
  getAttribute(key) {
    return this.attributes.get(key) ?? null;
  }
  closest(selector) {
    for (let node = this; node; node = node.parentElement) {
      if (node.localName === selector) return node;
    }
    return null;
  }
  addEventListener(key, fn) {
    this.events.set(key, fn);
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
  querySelectorAll(selector) {
    const result = [];
    const match = selector.replace(/^.*\./, "");
    for (const child of this.children) {
      if (child.className.split(/\s+/).includes(match)) result.push(child);
      result.push(...child.querySelectorAll(selector));
    }
    return result;
  }
}
function document() {
  const events = new Map();
  const doc = {
    hidden: false,
    createElement: (tag) => new Element(tag, doc),
    events,
    addEventListener: (name, fn) => {
      if (!events.has(name)) events.set(name, new Set());
      events.get(name).add(fn);
    },
    removeEventListener: (name, fn) => events.get(name)?.delete(fn),
    dispatch: (name) => {
      for (const fn of [...(events.get(name) || [])]) fn();
    },
  };
  doc.body = doc.createElement("body");
  doc.body.root = true;
  return doc;
}
function fixture(options = {}) {
  const prefs = new Map([
    ["savePDFReferences", true],
    ["saveAPIReferences", true],
    ["loadingCitations", false],
    ["loadingRelated", true],
    ["graphMaxNodes", 10],
  ]);
  const timers = new Map(),
    writes = [],
    panes = new Map();
  let sequence = 0;
  const file = { raw: options.raw };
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
      DataDirectory: { dir: "/synthetic" },
      File: {
        getContentsAsync: async () => file.raw,
        putContentsAsync: async (_path, raw) => {
          file.raw = raw;
          writes.push(raw);
        },
      },
      Items: { get: () => undefined, getByLibraryAndKey: () => undefined },
      Reader: { _readers: [] },
      ItemPaneManager: {
        registerSection: (definition) => {
          panes.set(definition.paneID, definition);
        },
      },
      Prefs: { get: () => undefined },
    },
    addon: { data: { alive: true } },
    ztoolkit: { log: () => {}, ProgressWindow },
    PathUtils: { join: path.join },
    IOUtils: {
      exists: () =>
        options.loadGate?.promise || Promise.resolve(file.raw !== undefined),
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
    "../utils/window": windowTools,
    "./text": text,
  });
  const shared = {
    "../utils/window": windowTools,
    "../utils/locale": { getString: (key) => key, getLocaleID: (key) => key },
    "../utils/prefs": {
      getPref: (key) => prefs.get(key),
      getNumPref: (key, fallback) => prefs.get(key) ?? fallback,
    },
    "../utils/guard": { guard: (_key, fn) => fn, guardAsync: (_key, fn) => fn },
    "../core/text": text,
    "../core/types": types,
    "../core/storage": storage,
    "./controls": {
      createSearch: (body) => {
        const node = body.ownerDocument.createElement("input");
        body.append(node);
        return node;
      },
      actionButton: (doc) => doc.createElement("button"),
      iconButton: (doc) => doc.createElement("button"),
      setListMessage: (list, message) => {
        list.message = message;
      },
    },
    "./rows": {
      renderRefRow: (ctx, refs, index) => {
        const row = ctx.list.ownerDocument.createElement("div");
        row.className = "references-row";
        row.ref = refs[index];
        row.textContent = refs[index].title;
        ctx.list.append(row);
        return row;
      },
      filterRows: () => {},
      closePopup: () => {},
    },
  };
  shared["./itemSection"] = load("src/ui/itemSection.ts", shared);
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
  // Each section is a view of its model; tests drive both as one.
  const panel = (name, view, imports, overrides, extra = "") => {
    const model = load(
      `src/model/${name}.ts`,
      { ...shared, ...imports, ...overrides },
      `\nexport {lists${extra}};\n`,
    );
    return {
      ...load(`src/ui/${view}.ts`, {
        ...shared,
        "./batchImport": {},
        [`../model/${name}`]: model,
        ...overrides,
      }),
      ...model,
    };
  };
  const section = (overrides = {}) => {
    const api = panel(
      "references",
      "section",
      {
        "../core/fuse": {
          fuseReferences: async (pdf, api) => ({
            refs: pdf.length ? pdf : api,
            tailStart: pdf.length ? pdf.length : api.length,
            stats: {},
          }),
        },
        "../pdf/parser": { parsePDFReferences: async () => [] },
        "../pdf/reviewProvider": {},
        "./citations": { noteCitedPaper: () => {} },
      },
      {
        ...overrides,
        "../sources": {
          sources: { crossref: {} },
          getReferencesByAPI: async () => null,
          // Knows no paper unless a test says otherwise.
          lookUpWorks: async () => ({ works: [], complete: true }),
          ...overrides["../sources"],
        },
      },
      ",fetchReferences",
    );
    return { ...api, listOf: (item) => api.referencesOf(itemSubject(item)) };
  };
  const citations = (overrides = {}) => {
    const api = panel(
      "citations",
      "citations",
      { "../sources": {} },
      overrides,
    );
    return { ...api, listOf: (item) => api.citationsOf(itemSubject(item)) };
  };
  const related = (overrides = {}) => {
    const api = panel(
      "related",
      "related",
      {
        "../core/related": load("src/core/related.ts", {
          "./text": text,
          "./types": types,
        }),
        "../sources": { getRelatedByAPI: async () => relatedResult([]) },
      },
      overrides,
    );
    return {
      ...api,
      listOf: (item) => api.relatedOf(itemSubject(item)),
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
    section,
    citations,
    related,
    storage,
    prefs,
    timers,
    writes,
    file,
    panes,
    async fire(ms) {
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
  assert.equal(env.section().findReaderForItem(item), right);
  assert.equal(env.section().findReaderForItem(host(33, 3)), null);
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
  const persisted = JSON.parse(env.writes.at(-1));
  assert.equal(persisted.items["1/SHAREDKEY"].FUSED.identity, fresh);
  const reopened = fixture({ raw: env.file.raw });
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
  gate.resolve(false);
  await pending;
  assert.equal(await env.storage.refStorage.get(item, "API"), undefined);
});

test("a read started for A cannot return B after delayed cache-file loading", async () => {
  const item = host();
  const future = host();
  future.fields.DOI = "10.5555/b";
  const identity = fixture().storage.itemStateKey(future);
  const raw = JSON.stringify({
    v: 2,
    items: {
      "1/SHAREDKEY": {
        API: { identity, t: 1, refs: [reference("B reference")] },
      },
    },
  });
  const gate = deferred(),
    env = fixture({ raw, loadGate: gate });
  const pending = env.storage.refStorage.get(item, "API");
  item.fields.DOI = "10.5555/b";
  gate.resolve(true);
  assert.equal(await pending, undefined);
  assert.equal(
    (await env.storage.refStorage.get(item, "API"))[0].title,
    "B reference",
  );
});

test("legacy unstamped entries remain recoverable but are never presented as verified references", async () => {
  const raw = JSON.stringify({
    v: 2,
    items: {
      "1/SHAREDKEY": { API: { t: 1, refs: [reference("Legacy reference")] } },
    },
  });
  const env = fixture({ raw }),
    item = host();
  assert.equal(await env.storage.refStorage.get(item, "API"), undefined);
  await env.storage.refStorage.flush();
  assert.equal(
    JSON.parse(env.writes.at(-1)).items["1/SHAREDKEY"].API.refs[0].title,
    "Legacy reference",
  );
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
    raw: JSON.stringify({
      v: 2,
      items: {
        "1/SHAREDKEY": Object.fromEntries(
          Object.entries(slots).map(([slot, refs]) => [
            slot,
            { t: 1, identity, refs },
          ]),
        ),
      },
    }),
  });
  env.prefs.set("autoRefresh", true);
  env.prefs.set("notAutoRefreshItemTypes", "");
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
function referencesPanel(env, section) {
  section.registerReferencesSection();
  const pane = env.panes.get("references"),
    doc = document();
  return {
    doc,
    render: (item) =>
      pane.onAsyncRender({ body: doc.body, item, setSectionSummary: () => {} }),
    rows: () => doc.body.querySelectorAll(".references-row"),
  };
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
    assert.equal(env.writes.length, 0, "reads must not rewrite old evidence");
    await store.set(item, "FUSED", [reference("API-only replacement")]);
    await store.set(item, "PDF", pdfReferences());
    await store.flush();
    const persisted = JSON.parse(env.file.raw).items["1/SHAREDKEY"];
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
  const section = env.section({
    "../pdf/parser": {
      parsePDFReferences: async () => {
        parses++;
        return pdfReferences();
      },
    },
  });
  const state = section.listOf(item);
  state.refs = oldMixedReferences();
  const refs = await section.fetchReferences(state, {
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
  const section = env.section({
    "../pdf/parser": {
      parsePDFReferences: async () => {
        parses++;
        return pdfReferences();
      },
    },
  });
  const panel = referencesPanel(env, section);
  await panel.render(item);
  assert.equal(panel.rows().length, 0);
  assert.equal(await store.get(item, "PDF"), undefined);
  await env.fire(350);
  await tick();
  assert.equal(parses, 1);
  assert.equal(panel.rows().length, 20);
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
    const section = env.section({
      "../pdf/parser": {
        parsePDFReferences: async () => {
          parses++;
          return pdfReferences();
        },
      },
    });
    const panel = referencesPanel(env, section);
    await panel.render(item);
    assert.equal(panel.rows().length, 1);
    assert.equal(parses, 0);
    assert.equal(await store.needsPDFRefresh(item), true);
    await store.flush();
    assert.equal(JSON.parse(env.file.raw).items["1/SHAREDKEY"][slot].t, 1);
    openReader();
    await panel.render(item);
    assert.equal(
      parses,
      0,
      "render schedules rather than awaits local parsing",
    );
    await env.fire(350);
    await tick();
    assert.equal(parses, 1);
    assert.equal(panel.rows().length, 20);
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
  const section = env.section({
    "../pdf/parser": {
      parsePDFReferences: async () => {
        parses++;
        return pdfReferences();
      },
    },
  });
  const panel = referencesPanel(env, section);
  await panel.render(item);
  await env.fire(350);
  assert.equal(parses, 0);
  assert.equal(panel.rows().length, 1);
  await section.loadReferences(section.listOf(item), {
    useCache: true,
    fromCurrentPage: false,
  });
  assert.equal(parses, 1);
  assert.equal(panel.rows().length, 20);
  assert.equal(await store.needsPDFRefresh(item), false);
});

test("failed local repair clears old displayed refs, preserves cache, and does not loop automatically", async () => {
  const { env, item, store } = repairFixture({
    PDF: oldMixedReferences(),
    FUSED: pdfReferences(16),
  });
  let parses = 0;
  const section = env.section({
    "../pdf/parser": {
      parsePDFReferences: async () => {
        parses++;
        throw new Error("Local read failed");
      },
    },
  });
  const state = section.listOf(item);
  state.refs = oldMixedReferences();
  state.loadedOnce = true;
  const panel = referencesPanel(env, section);
  await panel.render(item);
  assert.equal(panel.rows().length, 0);
  await env.fire(350);
  await tick();
  assert.equal(parses, 1);
  await panel.render(item);
  await env.fire(350);
  assert.equal(parses, 1);
  assert.equal(panel.rows().length, 0);
  assert.equal(await store.get(item, "FUSED"), undefined);
  await store.flush();
  assert.equal(JSON.parse(env.file.raw).items["1/SHAREDKEY"].PDF.t, 1);
  await section.loadReferences(state, {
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
  const section = env.section({
    "../pdf/parser": { parsePDFReferences: async () => oldMixedReferences() },
  });
  const panel = referencesPanel(env, section);
  await panel.render(item);
  assert.equal(panel.rows().length, 1);
  await env.fire(350);
  await tick();
  assert.equal(panel.rows().length, 1);
  assert.equal(panel.rows()[0].ref.title, "Clean API");
  assert.equal(await store.needsPDFRefresh(item), true);
  assert.equal(await store.get(item, "PDF"), undefined);
  await store.flush();
  assert.equal(JSON.parse(env.file.raw).items["1/SHAREDKEY"].PDF.t, 1);
});

for (const failure of ["API", "fusion"]) {
  test(`${failure} failure after PDF success cannot release edited stale FUSED`, async () => {
    const { env, item, store } = repairFixture({
      PDF: oldMixedReferences(),
      FUSED: pdfReferences(16),
    });
    const section = env.section({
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
      section.fetchReferences(section.listOf(item), {
        useCache: true,
        fromCurrentPage: false,
      }),
    );
    assert.equal(await store.get(item, "FUSED"), undefined);
    assert.equal(await store.needsPDFRefresh(item), true);
    await store.flush();
    const raw = JSON.parse(env.file.raw).items["1/SHAREDKEY"];
    assert.equal(raw.PDF.t, 1);
    assert.equal(raw.FUSED.t, 1);
    const reopened = fixture({ raw: env.file.raw }).storage.refStorage;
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
    const reopened = fixture({ raw: env.file.raw }).storage.refStorage;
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
  const section = env.section({
    "../pdf/parser": { parsePDFReferences: async () => pdfReferences() },
  });
  assert.equal(
    (
      await section.fetchReferences(section.listOf(item), {
        useCache: true,
        fromCurrentPage: false,
      })
    ).length,
    20,
  );
  await store.flush();
  const reopened = fixture({ raw: env.file.raw }).storage.refStorage;
  assert.equal(await reopened.get(item, "PDF"), undefined);
  assert.equal(await reopened.get(item, "FUSED"), undefined);
  assert.equal(await reopened.needsPDFRefresh(item), false);
});

test("repair cleanup preserves another identity's snapshot and delayed repair cannot write the next host", async () => {
  const original = repairFixture({
    PDF: oldMixedReferences(),
    FUSED: pdfReferences(14),
  });
  const next = host();
  next.fields.DOI = "10.5555/b";
  const otherIdentity = original.env.storage.itemStateKey(next);
  const raw = JSON.parse(original.env.file.raw);
  raw.items["1/SHAREDKEY"].FUSED.identity = otherIdentity;
  const env = fixture({ raw: JSON.stringify(raw) });
  await env.storage.refStorage.commitPDFRepair(
    original.item,
    pdfReferences(),
    pdfReferences(),
    { pdf: false, fused: false },
  );
  await env.storage.refStorage.flush();
  assert.equal(
    JSON.parse(env.file.raw).items["1/SHAREDKEY"].FUSED.identity,
    otherIdentity,
  );

  const {
    env: live,
    item,
    store,
  } = repairFixture({ PDF: oldMixedReferences() });
  const gate = deferred();
  let parses = 0;
  const section = live.section({
    "../pdf/parser": {
      parsePDFReferences: () => {
        parses++;
        return gate.promise;
      },
    },
  });
  const state = section.listOf(item);
  const pending = section.fetchReferences(state, {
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
  assert.equal(JSON.parse(live.file.raw).items["1/SHAREDKEY"].PDF.t, 1);
});

test("another panel's queued repair does not parse again after successful uncached repair", async () => {
  const { env, item } = repairFixture({ FUSED: oldMixedReferences() });
  env.prefs.set("savePDFReferences", false);
  env.prefs.set("saveAPIReferences", false);
  let parses = 0;
  const section = env.section({
    "../pdf/parser": {
      parsePDFReferences: async () => {
        parses++;
        return pdfReferences();
      },
    },
  });
  const first = referencesPanel(env, section),
    second = referencesPanel(env, section);
  await first.render(item);
  await second.render(item);
  const callbacks = [...env.timers.values()].filter(
    (timer) => timer.ms === 350,
  );
  assert.equal(callbacks.length, 2);
  callbacks[0].fn();
  await tick();
  await tick();
  assert.equal(parses, 1);
  callbacks[1].fn();
  await tick();
  assert.equal(parses, 1);
  assert.equal(first.rows().length, 20);
  assert.equal(second.rows().length, 20);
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
  const section = env.section({
    "../pdf/parser": { parsePDFReferences: () => pdf.promise },
    "../sources": {
      sources: { crossref: {} },
      getReferencesByAPI: () => api.promise,
    },
  });
  const state = section.listOf(item),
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
  const pending = section.loadReferences(state, {
    useCache: false,
    fromCurrentPage: false,
  });
  item.fields.DOI = "10.5555/b";
  const next = section.listOf(item);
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
  const citations = env.citations({
    "../sources": { getCitationsByAPI: () => wait.promise },
  });
  citations.registerCitationsSection();
  const pane = env.panes.get("citations"),
    doc = document();
  await pane.onAsyncRender({
    body: doc.body,
    item,
    setSectionSummary: () => {},
  });
  const state = citations.listOf(item);
  const pending = citations.loadMoreCitations(state);
  item.fields.DOI = "10.5555/b";
  await pane.onAsyncRender({
    body: doc.body,
    item,
    setSectionSummary: () => {},
  });
  const next = citations.listOf(item);
  assert.notEqual(next, state);
  wait.resolve({
    items: [reference("Old citing paper")],
    source: "openalex",
    total: 1,
    nextOffset: 1,
  });
  await pending;
  assert.deepEqual(state.refs, []);
  assert.deepEqual(next.refs, []);
  assert.equal(doc.body.querySelectorAll(".references-row").length, 0);
});

async function citationPanel(env, getCitationsByAPI) {
  const citations = env.citations({ "../sources": { getCitationsByAPI } });
  citations.registerCitationsSection();
  const doc = document(),
    summaries = [];
  await env.panes.get("citations").onAsyncRender({
    body: doc.body,
    item: host(),
    setSectionSummary: (value) => summaries.push(value),
  });
  const more = doc.body.querySelector(".references-load-more");
  return {
    citations,
    more,
    summaries,
    list: doc.body.querySelector(".references-list"),
    count: doc.body.querySelector(".references-count"),
    click: () => more.events.get("click")(),
    rows: () => doc.body.querySelectorAll(".references-row").map((r) => r.ref),
  };
}

test("trashing an unrelated item preserves active panels including in-flight pages", async () => {
  const env = fixture();
  const section = env.section();
  const item = host();
  const state = section.listOf(item);
  const next = deferred();
  const panel = await citationPanel(env, async (_ids, offset) =>
    offset
      ? next.promise
      : {
          items: [reference("First")],
          nextOffset: 1,
          source: "semanticscholar",
        },
  );
  await panel.click();
  const pending = panel.click();
  const removed = new Set([item.id + 1]);
  panel.citations.forgetCitations(removed);
  section.forgetReferences(removed);
  next.resolve({
    items: [reference("Second")],
    nextOffset: 2,
    source: "semanticscholar",
  });
  await pending;
  assert.equal(section.listOf(item), state);
  assert.deepEqual(panel.rows(), [reference("First"), reference("Second")]);
  assert.equal(panel.more.disabled, false);
  section.forgetReferences(new Set([item.id]));
  assert.notEqual(section.listOf(item), state);
  panel.citations.forgetCitations(new Set([item.id]));
  await panel.click();
  assert.equal(panel.rows().length, 2);
});

test("S2 paging advances across filtered pages and stops on a nonempty final page", async () => {
  const calls = [];
  const panel = await citationPanel(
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
  await panel.click();
  assert.equal(panel.list.message, "citations-ready");
  assert.equal(panel.more.style.display, "");
  await panel.click();
  assert.deepEqual(panel.rows(), [reference("Final result")]);
  assert.equal(panel.more.style.display, "none");
  assert.equal(panel.summaries.at(-1), "1");
  await panel.click();
  assert.deepEqual(calls, [
    [0, undefined],
    [5, "semanticscholar"],
  ]);
});

test("S2 rejects invalid page cursors and retries the same page without a cached bad response", async () => {
  for (const nextOffset of [0, 5, 5.5, "10", Number.MAX_SAFE_INTEGER + 1]) {
    const calls = [];
    const panel = await citationPanel(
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
    await panel.click();
    await panel.click();
    assert.deepEqual(panel.rows(), [reference("First")]);
    assert.match(panel.count.textContent, /panel-load-failed/);
    assert.equal(panel.more.disabled, false);
    await panel.click();
    assert.deepEqual(calls[2], [5, "semanticscholar", "refresh"]);
    assert.deepEqual(panel.rows(), [reference("First"), reference("Last")]);
    assert.doesNotMatch(panel.count.textContent, /panel-load-failed/);
  }
});

test("citations dedupe shared identifiers even when DOI availability changes", async () => {
  const ref = (identifiers) => ({ ...reference("Same title"), identifiers });
  const a = ref({ s2: "alpha" }),
    b = ref({ s2: "beta", DOI: "10.5555/b" }),
    c = ref({ PMID: "123" }),
    d = ref({ PMID: "456" }),
    conflict = ref({ s2: "alpha", DOI: "10.5555/different" });
  const panel = await citationPanel(fixture(), async (_ids, offset) => ({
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
  await panel.click();
  await panel.click();
  assert.deepEqual(panel.rows(), [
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
  const panel = await citationPanel(env, async (_ids, offset, limit) => ({
    source: "openalex",
    ...(await openalex.getCitations({ openAlex: "W0" }, offset, limit)),
  }));
  env.prefs.set("citationsPageSize", 25);
  await panel.click();
  env.prefs.set("citationsPageSize", 50);
  await panel.click();
  await panel.click();
  assert.deepEqual(calls, [
    [25, 1],
    [25, 2],
    [25, 3],
  ]);
  assert.deepEqual(
    panel.rows().map((r) => r.identifiers.openAlex),
    works.map((w) => w.id),
  );
  assert.equal(panel.more.style.display, "none");
});

test("related recommendations cannot cache or paint an obsolete host response", async () => {
  const env = fixture(),
    item = host(),
    old = deferred(),
    fresh = deferred();
  let calls = 0;
  const related = env.related({
    "../sources": {
      getRelatedByAPI: () => (++calls === 1 ? old.promise : fresh.promise),
    },
  });
  const panel = relatedPanel(env, related);
  await panel.render(item);
  await env.fire(350);
  item.fields.DOI = "10.5555/b";
  await panel.render(item);
  await env.fire(350);
  old.resolve(relatedResult([reference("Old recommendation")]));
  await tick();
  assert.equal(related.keptCount(), 0);
  fresh.resolve(relatedResult([reference("Current recommendation")]));
  await tick();
  assert.equal(
    related.kept(item).result.items[0].ref.title,
    "Current recommendation",
  );
  assert.equal(panel.rows()[0].ref.title, "Current recommendation");
});

test("related renders the first partial result before final completion and caches only the final result", async () => {
  const env = fixture(),
    item = host(),
    wait = deferred(),
    calls = [];
  let publish;
  const related = env.related({
    "../sources": {
      getRelatedByAPI: (ids, limit, partial, current) => {
        calls.push({ ids, limit, current });
        publish = partial;
        return wait.promise;
      },
    },
  });
  const panel = relatedPanel(env, related);
  await panel.render(item);
  assert.equal(calls.length, 0, "render does not await provider requests");
  await env.fire(350);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].ids, { DOI: "10.5555/a" });
  assert.equal(calls[0].limit, 40);
  assert.equal(calls[0].current(), true);
  publish(relatedResult([reference("First provider")], { complete: false }));
  assert.deepEqual(panel.titles(), ["First provider"]);
  assert.equal(panel.status(), "related-loading-more");
  assert.equal(panel.list().getAttribute("aria-busy"), "true");
  assert.equal(panel.reload().disabled, true);
  assert.equal(related.keptCount(), 0);
  const final = relatedResult([
    reference("First provider"),
    reference("Second provider"),
  ]);
  final.items[0].evidence.push({ source: "semanticscholar", rank: 3 });
  final.sources[0] = { source: "semanticscholar", status: "ready", count: 1 };
  wait.resolve(final);
  await tick();
  assert.deepEqual(panel.titles(), ["First provider", "Second provider"]);
  assert.equal(panel.status(), "related-ranking");
  assert.equal(panel.list().getAttribute("aria-busy"), "false");
  assert.equal(panel.reload().disabled, false);
  assert.equal(panel.summaries.at(-1), "2");
  assert.equal(
    panel.rows()[0].querySelector(".references-related-reason").textContent,
    "related-source-rank · related-source-rank",
  );
  assert.equal(related.kept(item).result, final);
  assert.equal(typeof related.kept(item).savedAt, "number");
});

for (const change of [
  "collapse",
  "destroy",
  "detach",
  "switch",
  "hidden",
  "shutdown",
  "identity",
]) {
  test(`related drops partial/final completion after ${change}`, async () => {
    const env = fixture(),
      item = host(),
      wait = deferred();
    let publish, current;
    const related = env.related({
      "../sources": {
        getRelatedByAPI: (_ids, _limit, partial, owns) => {
          publish = partial;
          current = owns;
          return wait.promise;
        },
      },
    });
    const panel = relatedPanel(env, related);
    await panel.render(item);
    await env.fire(350);
    publish(relatedResult([reference("Visible partial")], { complete: false }));
    if (change === "collapse") panel.toggle(false);
    if (change === "destroy") panel.pane.onDestroy({ body: panel.doc.body });
    if (change === "detach") panel.section.root = false;
    if (change === "hidden") panel.doc.hidden = true;
    if (change === "shutdown") env.globals.addon.data.alive = false;
    if (change === "identity") item.fields.DOI = "10.5555/changed";
    if (change === "switch") {
      const next = host(2);
      next.key = "OTHERKEY";
      next.fields.DOI = "10.5555/next";
      panel.pane.onItemChange({
        setSectionSummary() {},
        body: panel.doc.body,
        item: next,
        setEnabled: () => {},
      });
      await panel.render(next);
    }
    const before = panel.doc.body.textContent;
    const summaries = panel.summaries.length;
    assert.equal(current(), false, "source cancellation predicate is live");
    publish(relatedResult([reference("Late partial")], { complete: false }));
    wait.resolve(relatedResult([reference("Late final")]));
    await tick();
    assert.equal(panel.doc.body.textContent, before);
    assert.equal(panel.summaries.length, summaries);
    assert.equal(related.keptCount(), 0);
  });
}

test("related cancels collapsed/destroyed debounce work and retries when reopened", async () => {
  for (const change of ["collapse", "destroy"]) {
    const env = fixture(),
      item = host();
    let calls = 0;
    const related = env.related({
      "../sources": {
        getRelatedByAPI: async () => {
          calls++;
          return relatedResult([reference("Fresh result")]);
        },
      },
    });
    const panel = relatedPanel(env, related);
    await panel.render(item);
    if (change === "collapse") panel.toggle(false);
    else panel.pane.onDestroy({ body: panel.doc.body });
    await env.fire(350);
    assert.equal(calls, 0, change);
    assert.equal(related.keptCount(), 0);
    if (change === "collapse") panel.toggle(true);
    else await panel.render(item);
    await env.fire(350);
    assert.equal(calls, 1, change);
    assert.deepEqual(panel.titles(), ["Fresh result"]);
  }
});

test("related reopening an interrupted request starts a fresh generation without caching the late old result", async () => {
  const env = fixture(),
    item = host(),
    old = deferred(),
    fresh = deferred(),
    owns = [];
  let calls = 0;
  const related = env.related({
    "../sources": {
      getRelatedByAPI: (_ids, _limit, _partial, current) => {
        owns.push(current);
        return ++calls === 1 ? old.promise : fresh.promise;
      },
    },
  });
  const panel = relatedPanel(env, related);
  await panel.render(item);
  await env.fire(350);
  panel.toggle(false);
  assert.equal(panel.list().getAttribute("aria-busy"), "false");
  assert.equal(panel.reload().disabled, false);
  panel.toggle(true);
  await env.fire(350);
  assert.equal(calls, 2);
  assert.equal(owns[0](), false);
  assert.equal(owns[1](), true);
  old.resolve(relatedResult([reference("Abandoned request")]));
  await tick();
  assert.equal(related.keptCount(), 0);
  assert.deepEqual(panel.titles(), []);
  fresh.resolve(relatedResult([reference("Retried request")]));
  await tick();
  assert.deepEqual(panel.titles(), ["Retried request"]);
  assert.equal(related.keptCount(), 1);
});

test("related row/import enrichment cannot mutate cached provider metadata or later cached views", async () => {
  const env = fixture(),
    item = host();
  const ref = {
    ...reference("Provider paper"),
    text: "Provider description",
    identifiers: { DOI: "10.5555/recommended" },
    tags: [{ tag: "Evidence" }, "Original"],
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
  const related = env.related({
    "../sources": {
      getRelatedByAPI: async () => {
        calls++;
        return result;
      },
    },
  });
  const panel = relatedPanel(env, related);
  await panel.render(item);
  await env.fire(350);
  const rendered = panel.rows()[0].ref;
  assert.notEqual(rendered, ref);
  assert.equal(rendered.text, "Provider description");
  rendered.libItemID = 99;
  rendered.identifiers.DOI = "10.5555/import-enriched";
  rendered.authors.push("Enriched Author");
  rendered.tags[0].tag = "Modified";
  rendered.tags.push("Extra");
  rendered.firstAuthors.push("Enriched First Author");
  rendered.correspondingAuthors.push("Enriched Corresponding Author");
  rendered.references[0].identifiers.DOI = "10.5555/nested-enrichment";
  rendered.references.push(reference("Extra nested reference"));
  rendered.text = "Modified row description";
  assert.deepEqual(related.kept(item).result, snapshot);
  await panel.render(item);
  await env.fire(350);
  assert.equal(calls, 1, "reopen uses the valid final cache");
  assert.deepEqual(panel.rows()[0].ref, ref);
  assert.equal(panel.rows()[0].ref.libItemID, undefined);
});

test("related visibility changes cancel pending work, resume it, and dispose listeners", async () => {
  const env = fixture(),
    item = host(),
    old = deferred(),
    fresh = deferred();
  let calls = 0;
  const related = env.related({
    "../sources": {
      getRelatedByAPI: () => (++calls === 1 ? old.promise : fresh.promise),
    },
  });
  const panel = relatedPanel(env, related);
  await panel.render(item);
  assert.equal(panel.doc.events.get("visibilitychange").size, 1);
  await env.fire(350);
  panel.doc.hidden = true;
  panel.doc.dispatch("visibilitychange");
  old.resolve(relatedResult([reference("Hidden completion")]));
  await tick();
  assert.deepEqual(panel.titles(), []);
  assert.equal(related.keptCount(), 0);
  panel.doc.hidden = false;
  panel.doc.dispatch("visibilitychange");
  await env.fire(350);
  assert.equal(calls, 2);
  fresh.resolve(relatedResult([reference("Visible retry")]));
  await tick();
  assert.deepEqual(panel.titles(), ["Visible retry"]);
  await panel.render(item);
  assert.equal(
    panel.doc.events.get("visibilitychange").size,
    1,
    "rerender removes the previous listener",
  );
  panel.pane.onDestroy({ body: panel.doc.body });
  assert.equal(panel.doc.events.get("visibilitychange").size, 0);
  panel.doc.dispatch("visibilitychange");
  await env.fire(350);
  assert.equal(calls, 2, "destroyed visibility callbacks cannot restart work");
});

test("related failure is not cached and explicit refresh retries while keeping manual links", async () => {
  const env = fixture(),
    item = host(),
    manual = host(3);
  manual.fields.title = "Manual paper retained on failure";
  manual.fields.DOI = "10.5555/manual";
  manual.getCreators = () => [];
  item.relatedItems = ["MANUAL"];
  env.globals.Zotero.Items.getByLibraryAndKey = () => manual;
  let calls = 0;
  const related = env.related({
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
  const panel = relatedPanel(env, related);
  await panel.render(item);
  await env.fire(350);
  assert.deepEqual(panel.titles(), ["Manual paper retained on failure"]);
  assert.equal(panel.status(), "panel-load-failed");
  assert.equal(related.keptCount(), 0);
  assert.equal(panel.reload().disabled, false);
  panel.reload().events.get("click")();
  await tick();
  assert.equal(calls, 2);
  assert.deepEqual(panel.titles(), [
    "Manual paper retained on failure",
    "Recovered recommendation",
  ]);
  assert.equal(related.keptCount(), 1);
});

test("related no-identifier items retain manual links without making provider requests", async () => {
  const env = fixture(),
    item = host(),
    manual = host(3);
  item.fields.DOI = "";
  manual.fields.title = "Local relation";
  manual.getCreators = () => [];
  item.relatedItems = ["MANUAL"];
  env.globals.Zotero.Items.getByLibraryAndKey = () => manual;
  const related = env.related({
    "../sources": {
      getRelatedByAPI: () =>
        assert.fail("missing identifier must not trigger provider request"),
    },
  });
  const panel = relatedPanel(env, related);
  await panel.render(item);
  await env.fire(350);
  assert.deepEqual(panel.titles(), ["Local relation"]);
  assert.equal(panel.status(), "related-no-identifier");
  assert.equal(panel.reload().disabled, true);
  assert.equal(related.keptCount(), 0);
});

test("related distinguishes empty success, incomplete empty results, and unavailable providers", async () => {
  for (const [statuses, message, cached] of [
    [["ready", "ready"], "related-empty-result", true],
    [["ready", "unavailable"], "related-partial-empty", false],
    [["unavailable", "unavailable"], "panel-load-failed", false],
  ]) {
    const env = fixture(),
      item = host();
    const result = relatedResult([], {
      sources: [
        { source: "semanticscholar", status: statuses[0], count: 0 },
        { source: "openalex", status: statuses[1], count: 0 },
      ],
    });
    const related = env.related({
      "../sources": { getRelatedByAPI: async () => result },
    });
    const panel = relatedPanel(env, related);
    await panel.render(item);
    await env.fire(350);
    assert.equal(panel.list().message, message);
    assert.equal(!!related.kept(item), cached);
    if (message === "panel-load-failed")
      assert.equal(
        panel.status(),
        "",
        "failure is not duplicated in status and list",
      );
  }
});

test("related partial provider failure keeps useful recommendations but does not freeze them in cache", async () => {
  const env = fixture(),
    item = host();
  let calls = 0;
  const related = env.related({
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
  const panel = relatedPanel(env, related);
  await panel.render(item);
  await env.fire(350);
  assert.deepEqual(panel.titles(), ["Available provider paper"]);
  assert.equal(panel.status(), "related-partial");
  assert.equal(related.keptCount(), 0);
  await panel.render(item);
  await env.fire(350);
  assert.equal(calls, 2, "a new view can retry the missing provider");
});

test("related cache reuse does not extend TTL and an expired result is fetched again", async () => {
  const env = fixture(),
    item = host(),
    cached = relatedResult([reference("Cached result")]),
    fresh = relatedResult([reference("Fresh result")]);
  let calls = 0;
  const related = env.related({
    "../sources": {
      getRelatedByAPI: async () => {
        calls++;
        return fresh;
      },
    },
  });
  const time = Date.now() - 10000,
    list = related.listOf(item);
  Object.assign(list, { result: cached, savedAt: time });
  const panel = relatedPanel(env, related);
  await panel.render(item);
  await env.fire(350);
  assert.equal(calls, 0);
  assert.deepEqual(panel.titles(), ["Cached result"]);
  assert.equal(list.savedAt, time);
  list.savedAt = Date.now() - 31 * 60 * 1000;
  await panel.render(item);
  await env.fire(350);
  assert.equal(calls, 1);
  assert.deepEqual(panel.titles(), ["Fresh result"]);
  assert.equal(list.result, fresh);
  assert(list.savedAt > time);
});

test("related provider display cap does not consume or truncate manual links", async () => {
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
  const related = env.related({
    "../sources": { getRelatedByAPI: async () => result },
  });
  const panel = relatedPanel(env, related);
  await panel.render(item);
  await env.fire(350);
  assert.equal(panel.rows().length, 42);
  assert.deepEqual(
    panel.titles().slice(0, 22),
    manuals.map((entry) => entry.fields.title),
  );
  assert.equal(panel.titles().at(-1), "Recommendation 20");
  assert.equal(related.kept(item).result.items.length, 25);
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
  const related = env.related({
    "../sources": { getRelatedByAPI: async () => result },
  });
  const panel = relatedPanel(env, related);
  await panel.render(item);
  await env.fire(350);
  assert.deepEqual(
    panel.titles(),
    result.items.map(({ ref }) => ref.title),
    "UI only excludes host/manual records, never greedily deduplicates the fused pool again",
  );
  assert.equal(panel.rows().length, 3);
  assert.deepEqual(
    panel.rows().map(({ ref }) => ref.identifiers),
    result.items.map(({ ref }) => ref.identifiers),
  );
});

test("related preserves manual links first, deduplicates strict IDs, and does not drop distinct same-title papers", async () => {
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
  const related = env.related({
    "../sources": { getRelatedByAPI: async () => result },
  });
  const panel = relatedPanel(env, related);
  await panel.render(item);
  assert.deepEqual(panel.titles(), ["Manually linked paper"]);
  assert.equal(
    panel.rows()[0].querySelector(".references-related-reason").textContent,
    "related-manual",
  );
  await env.fire(350);
  assert.deepEqual(panel.titles(), [
    "Manually linked paper",
    "Paper A",
    "Paper A",
    "Fresh recommendation",
  ]);
  assert.equal(panel.rows()[0].ref.libItemID, manual.id);
  assert.equal(
    related.kept(item).result.items.length,
    5,
    "presentation filtering does not rewrite provider cache",
  );
});

test("graph builds cannot cache or paint after host identity changes", async () => {
  const env = fixture(),
    item = host(),
    wait = deferred(),
    painted = [];
  const graph = env.load(
    "src/ui/graphSection.ts",
    {
      ...env.shared,
      "../graph/build": { buildGraph: () => wait.promise },
      "../graph/view": {
        GraphView: class {
          destroy() {}
          setData(data) {
            painted.push(data);
          }
        },
      },
      "../core/importer": {},
      "../core/libmatch": {},
    },
    "\nexport {renderGraph,dataCache};\n",
  );
  const doc = document();
  for (const className of [
    "references-graph-container",
    "references-graph-status",
  ]) {
    const child = doc.createElement("div");
    child.className = className;
    doc.body.append(child);
  }
  const pending = graph.renderGraph(doc.body, item, () => {});
  item.fields.DOI = "10.5555/b";
  wait.resolve({
    originId: "W1",
    nodes: [
      {
        id: "W1",
        kind: "origin",
        inLibrary: false,
        ref: reference("Old graph"),
      },
    ],
    edges: [],
  });
  await pending;
  assert.equal(graph.dataCache.size, 0);
  assert.equal(painted.length, 0);
});

test("graph node imports do not relate or repaint after host changes, deletion or shutdown", async () => {
  for (const change of ["identity", "delete", "shutdown", "unchanged"]) {
    const env = fixture(),
      item = host(),
      wait = deferred(),
      relations = [],
      painted = [];
    const graph = env.load(
      "src/ui/graphSection.ts",
      {
        ...env.shared,
        "../graph/build": {},
        "../graph/view": {},
        "../core/importer": {
          importReference: () => wait.promise,
          addRelation: async (...args) => relations.push(args),
        },
        "../core/libmatch": { isRelated: () => false },
      },
      "\nexport {importNode};\n",
    );
    const node = {
      id: "W2",
      kind: "reference",
      inLibrary: false,
      ref: reference("Imported graph work"),
    };
    const pending = graph.importNode(item, node, {
      setInLibrary: (...args) => painted.push(args),
    });
    if (change === "identity") item.fields.DOI = "10.5555/b";
    if (change === "delete") item.deleted = true;
    if (change === "shutdown") env.globals.addon.data.alive = false;
    wait.resolve({ id: 99 });
    await pending;
    assert.equal(relations.length, change === "unchanged" ? 1 : 0, change);
    assert.equal(painted.length, change === "unchanged" ? 1 : 0, change);
    assert.equal(node.inLibrary, change === "unchanged", change);
    assert.equal(node.ref.libItemID, change === "unchanged" ? 99 : undefined);
  }
});

test("graph node import completion does not repaint if the host changes during relation save", async () => {
  const env = fixture(),
    item = host(),
    wait = deferred(),
    painted = [];
  const graph = env.load(
    "src/ui/graphSection.ts",
    {
      ...env.shared,
      "../graph/build": {},
      "../graph/view": {},
      "../core/importer": {
        importReference: async () => ({ id: 99 }),
        addRelation: () => wait.promise,
      },
      "../core/libmatch": { isRelated: () => false },
    },
    "\nexport {importNode};\n",
  );
  const node = {
    id: "W2",
    kind: "reference",
    inLibrary: false,
    ref: reference("Imported graph work"),
  };
  const pending = graph.importNode(item, node, {
    setInLibrary: (...args) => painted.push(args),
  });
  await tick();
  item.fields.DOI = "10.5555/b";
  wait.resolve();
  await pending;
  assert.equal(painted.length, 0);
  assert.equal(node.inLibrary, false);
  assert.equal(node.ref.libItemID, undefined);
});

test("graph navigation revalidates cached bindings in the current library and rejects obsolete views", async () => {
  for (const scenario of [
    "stale-binding",
    "valid",
    "detached",
    "obsolete-before-start",
    "failed-match",
  ]) {
    const env = fixture(),
      wait = deferred(),
      selected = [],
      matchedLibraries = [];
    const win = {
      Zotero_Tabs: {
        select: () => {
          throw new Error("Native item selection chooses the library tab");
        },
      },
      ZoteroPane: { selectItem: (id) => selected.push(id) },
    };
    const graph = env.load(
      "src/ui/graphSection.ts",
      {
        ...env.shared,
        "../utils/window": {
          ...env.shared["../utils/window"],
          getWin: () => {
            throw new Error("Use the document's owning window");
          },
        },
        "../graph/build": {},
        "../graph/view": {},
        "../core/importer": {},
        "../core/libmatch": {
          libraryIndex: {
            match: (_ref, libraryID) => {
              matchedLibraries.push(libraryID);
              if (scenario === "failed-match")
                throw new Error("Synthetic unavailable library");
              return wait.promise;
            },
          },
        },
      },
      "\nexport {nodeClicked};\n",
    );
    const node = {
      id: "W2",
      kind: "reference",
      inLibrary: true,
      ref: { ...reference("Originally matched paper"), libItemID: 77 },
    };
    let current = scenario !== "obsolete-before-start";
    const pending = graph.nodeClicked(
      node,
      2,
      { ownerDocument: { defaultView: win }, closest: () => null },
      () => current,
    );
    if (scenario === "detached") current = false;
    wait.resolve(scenario === "stale-binding" ? undefined : { id: 99 });
    await pending;
    assert.deepEqual(selected, scenario === "valid" ? [99] : [], scenario);
    assert.deepEqual(
      matchedLibraries,
      scenario === "obsolete-before-start" ? [] : [2],
      scenario,
    );
  }
});

test("an already opened graph hover card cannot import after its host or graph changes", async () => {
  for (const change of ["identity", "detached", "generation", "unchanged"]) {
    const env = fixture(),
      item = host(),
      doc = document();
    env.prefs.set("showPopup", true);
    let actions,
      imports = 0;
    const graph = env.load(
      "src/ui/graphSection.ts",
      {
        ...env.shared,
        "../graph/build": {},
        "../graph/view": {},
        "../core/importer": {
          importReference: async () => {
            imports++;
            return { id: 99 };
          },
          addRelation: async () => {},
        },
        "../core/libmatch": { isRelated: () => false },
        "./rows": {
          getCurrentPopup: () => undefined,
          showRefPopup: (_ref, _rect, _position, _id, callbacks) => {
            actions = callbacks;
            return {};
          },
        },
      },
      "\nexport {makeHoverHandler,requests};\n",
    );
    const hover = graph.makeHoverHandler(doc.body, item);
    hover(
      {
        id: "W2",
        kind: "reference",
        inLibrary: false,
        ref: reference("Graph reference"),
      },
      { x: 0, y: 0, width: 10, height: 10 },
    );
    await env.fire(550);
    assert.ok(actions);
    if (change === "identity") item.fields.DOI = "10.5555/b";
    if (change === "detached") doc.body.root = false;
    if (change === "generation") graph.requests.set(doc.body, 1);
    actions.onImport();
    await tick();
    assert.equal(imports, change === "unchanged" ? 1 : 0, change);
  }
});

test("an already opened graph context menu cannot import after a host edit", async () => {
  for (const changed of [false, true]) {
    const env = fixture(),
      item = host(),
      doc = document();
    let imports = 0;
    doc.createXULElement = (tag) => {
      const element = doc.createElement(tag);
      element.openPopupAtScreen = () => {};
      return element;
    };
    doc.getElementById = () => undefined;
    doc.querySelector = () => undefined;
    doc.documentElement = doc.body;
    const graph = env.load(
      "src/ui/graphSection.ts",
      {
        ...env.shared,
        "../utils/window": {
          ...env.shared["../utils/window"],
          getWin: () => ({ document: doc }),
        },
        "../graph/build": {},
        "../graph/view": {},
        "../core/importer": {
          importReference: async () => {
            imports++;
            return { id: 99 };
          },
          addRelation: async () => {},
        },
        "../core/libmatch": { isRelated: () => false },
      },
      "\nexport {showNodeMenu};\n",
    );
    graph.showNodeMenu(
      doc.body,
      item,
      () => {},
      {
        id: "W2",
        kind: "reference",
        inLibrary: false,
        ref: reference("Graph reference"),
      },
      0,
      0,
    );
    const command = doc.body.children[0].children[0];
    assert.equal(command.attributes.get("label"), "graph-menu-import");
    if (changed) item.fields.DOI = "10.5555/b";
    command.events.get("command")();
    await tick();
    assert.equal(imports, changed ? 0 : 1);
  }
});

test("citations unsubscribe old bodies on item switch and destruction while retaining data", async () => {
  const env = fixture(),
    item = host();
  const citations = env.citations({
    "../sources": {
      getCitationsByAPI: async () => ({
        items: [reference("Citing paper")],
        source: "openalex",
        nextOffset: 1,
      }),
    },
  });
  citations.registerCitationsSection();
  const pane = env.panes.get("citations"),
    doc = document();
  const render = (item) =>
    pane.onAsyncRender({ body: doc.body, item, setSectionSummary() {} });
  await render(item);
  const first = citations.listOf(item);
  await citations.loadMoreCitations(first);
  const oldList = doc.body.querySelector(".references-list");
  assert.equal(first.views.size, 1);
  const other = host(2);
  other.key = "OTHER";
  await render(other);
  assert.equal(oldList.isConnected, false);
  assert.equal(
    first.views.size,
    0,
    "the old data cache retains no detached DOM",
  );
  assert.equal(first.refs.length, 1, "data remains reusable");
  const next = citations.listOf(other);
  pane.onDestroy({ body: doc.body });
  assert.equal(next.views.size, 0);
  env.prefs.set("loadingCitations", true);
  await render(other);
  assert.equal(env.timers.size, 1);
  pane.onItemChange({
    body: doc.body,
    item: null,
    setEnabled() {},
    setSectionSummary() {},
  });
  assert.equal(env.timers.size, 0, "unsubscribing cancels the owned debounce");
});

test("graph collapse, item change and destruction dispose views and cancel old builds", async () => {
  const env = fixture(),
    item = host(),
    waiting = deferred();
  env.prefs.set("graphEnable", true);
  let created = 0,
    destroyed = 0,
    block = false;
  const data = { originId: "W1", nodes: [], edges: [] };
  const graph = env.load(
    "src/ui/graphSection.ts",
    {
      ...env.shared,
      "../graph/build": {
        buildGraph: async () => (block ? waiting.promise : data),
      },
      "../graph/view": {
        GraphView: class {
          constructor() {
            created++;
          }
          destroy() {
            destroyed++;
          }
          setData() {}
        },
      },
      "../core/importer": {},
      "../core/libmatch": {},
    },
    "\nexport { views, dataCache, renderGraph };\n",
  );
  graph.registerGraphSection();
  const pane = env.panes.get("citation-graph"),
    doc = document();
  const section = doc.createElement("collapsible-section");
  doc.body.root = false;
  section.root = true;
  section.open = true;
  section.append(doc.body);
  const args = { body: doc.body, item, setSectionSummary() {} };
  await pane.onAsyncRender(args);
  await env.fire(350);
  assert.equal(created, 1);
  section.open = false;
  pane.onToggle(args);
  assert.equal(destroyed, 1);
  assert.equal(graph.views.has(doc.body), false);
  section.open = true;
  pane.onToggle(args);
  await tick();
  assert.equal(created, 2, "reopening uses data to create a fresh live view");
  pane.onItemChange({
    ...args,
    item: null,
    setEnabled() {},
    setSectionSummary() {},
  });
  assert.equal(destroyed, 2);
  await pane.onAsyncRender(args);
  pane.onDestroy(args);
  await env.fire(350);
  assert.equal(created, 2, "destroying cancels the scheduled build");
  await pane.onAsyncRender(args);
  block = true;
  const pending = graph.renderGraph(doc.body, item, () => {}, true);
  pane.onDestroy(args);
  waiting.resolve(data);
  await pending;
  assert.equal(created, 2, "late completion cannot recreate a disposed view");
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
  env.prefs.set("autoRefresh", true);
  env.prefs.set("notAutoRefreshItemTypes", "");
  env.prefs.set("savePDFReferences", false);
  env.prefs.set("saveAPIReferences", false);
  env.prefs.set("reviewProvider", "codex");
  const seen = [];
  const requestReview = async () => [];
  const section = env.section({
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
  const panel = referencesPanel(env, section);
  await panel.render(item);
  await env.fire(350);
  await tick();
  assert.deepEqual(seen, [undefined], "auto refresh must remain local");
  const reload = (useCache, fromCurrentPage = false) =>
    section.loadReferences(section.listOf(item), {
      useCache,
      fromCurrentPage,
    });
  await reload(true);
  await reload(true, true);
  await reload(false);
  assert.equal(panel.rows().length, 3, "failure must retain the local list");
  assert.match(section.listOf(item).sourceUsed, /panel-review-failed/);
  assert.equal(section.listOf(item).partial, false);
  await reload(false, true);
  env.prefs.set("reviewProvider", "off");
  await reload(false);
  assert.doesNotMatch(section.listOf(item).sourceUsed, /panel-review-failed/);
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

test("References displays ready API results before pending PDF and only saves final fusion", async () => {
  const env = fixture(),
    item = host(),
    pdf = deferred();
  attachSyntheticReader(env, item);
  const section = env.section({
    "../pdf/parser": { parsePDFReferences: () => pdf.promise },
    "../sources": {
      sources: { crossref: {} },
      getReferencesByAPI: async () => ({
        refs: [reference("API available")],
        source: "crossref",
        status: "ok",
      }),
    },
  });
  section.registerReferencesSection();
  const pane = env.panes.get("references"),
    doc = document();
  await pane.onAsyncRender({ body: doc.body, item, setSectionSummary() {} });
  const state = section.listOf(item);
  const pending = section.loadReferences(state, {
    useCache: false,
    fromCurrentPage: false,
  });
  await tick();
  assert.equal(state.refs[0].title, "API available");
  assert.equal(state.provisional, true);
  assert.match(doc.body.textContent, /API available/);
  assert.equal(await env.storage.refStorage.get(item, "FUSED"), undefined);
  pdf.resolve([reference("Printed PDF entry")]);
  await pending;
  assert.equal(state.provisional, false);
  assert.equal(state.refs[0].title, "Printed PDF entry");
  assert.equal(
    (await env.storage.refStorage.get(item, "FUSED"))[0].title,
    "Printed PDF entry",
  );
});

test("late References refresh cannot overwrite an edit started on an existing row", async () => {
  const env = fixture(),
    item = host(),
    api = deferred();
  let rowContext;
  const section = env.section({
    "./rows": {
      ...env.shared["./rows"],
      renderRefRow(ctx, refs, index) {
        rowContext = ctx;
        return env.shared["./rows"].renderRefRow(ctx, refs, index);
      },
    },
    "../sources": {
      sources: { crossref: {} },
      getReferencesByAPI: () => api.promise,
    },
  });
  const state = section.listOf(item);
  state.refs = [reference("Existing citation")];
  section.registerReferencesSection();
  const doc = document();
  await env.panes
    .get("references")
    .onAsyncRender({ body: doc.body, item, setSectionSummary() {} });
  const pending = section.loadReferences(state, {
    useCache: false,
    fromCurrentPage: false,
  });
  await tick();
  rowContext.onEditStart();
  rowContext.onEdited(reference("User correction"), 0);
  api.resolve({
    refs: [reference("Late online replacement")],
    source: "crossref",
    status: "ok",
  });
  await pending;
  assert.equal(state.refs[0].title, "User correction");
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
    const section = env.section({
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
    const state = section.listOf(item);
    const refs = await section.fetchReferences(state, {
      useCache: false,
      fromCurrentPage: false,
    });
    assert.equal(policy, "refresh");
    assert.equal(refs.length, 1);
    assert.equal(state.partial, true);
    assert.match(state.sourceUsed, /panel-partial/);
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
  let rowContext;
  const section = env.section({
    "./rows": {
      ...env.shared["./rows"],
      renderRefRow(ctx, refs, index) {
        rowContext = ctx;
        return env.shared["./rows"].renderRefRow(ctx, refs, index);
      },
    },
    "../sources": {
      sources: { crossref: {} },
      getReferencesByAPI: async () => ({
        refs: [reference("Fresh uncorrected source")],
        source: "crossref",
        status: "ok",
      }),
    },
  });
  const state = section.listOf(item);
  state.refs = [reference("Original")];
  section.registerReferencesSection();
  const doc = document();
  await env.panes
    .get("references")
    .onAsyncRender({ body: doc.body, item, setSectionSummary() {} });
  rowContext.onEditStart();
  rowContext.onEdited(reference("User correction"), 0);
  await section.loadReferences(state, {
    useCache: false,
    fromCurrentPage: false,
  });
  assert.equal(state.refs[0].title, "User correction");
});

test("a connected References body cannot auto-fetch after disposal or a rapid rerender", async () => {
  const env = fixture(),
    item = host();
  env.prefs.set("autoRefresh", true);
  env.prefs.set("notAutoRefreshItemTypes", "");
  let calls = 0;
  const section = env.section({
    "../sources": {
      sources: { crossref: {} },
      getReferencesByAPI: async () => {
        calls++;
        return null;
      },
    },
  });
  const panel = referencesPanel(env, section);
  const pane = env.panes.get("references");
  await panel.render(item);
  pane.onItemChange({
    body: panel.doc.body,
    item: null,
    setEnabled() {},
    setSectionSummary() {},
  });
  await env.fire(350);
  assert.equal(calls, 0);
  await panel.render(item);
  await panel.render(item);
  assert.equal([...env.timers.values()].filter((t) => t.ms === 350).length, 1);
  pane.onDestroy({ body: panel.doc.body });
  assert.equal(env.timers.size, 0);
  await panel.render(item);
  await env.fire(350);
  assert.equal(calls, 1);
});

test("cancelled first fetch remains retryable on return", async () => {
  const env = fixture(),
    item = host(),
    api = deferred();
  const section = env.section({
    "../sources": {
      sources: { crossref: {} },
      getReferencesByAPI: () => api.promise,
    },
  });
  section.registerReferencesSection();
  const pane = env.panes.get("references"),
    doc = document();
  await pane.onAsyncRender({ body: doc.body, item, setSectionSummary() {} });
  const state = section.listOf(item);
  const pending = section.loadReferences(state, {
    useCache: false,
    fromCurrentPage: false,
  });
  await tick();
  pane.onItemChange({
    setSectionSummary() {},
    body: doc.body,
    item: { ...host(99), key: "OTHERKEY" },
    setEnabled() {},
  });
  api.resolve({
    refs: [reference("Late API")],
    source: "crossref",
    status: "ok",
  });
  await pending;
  assert.equal(
    state.loadedOnce,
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
  const section = env.section({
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
  await section.fetchReferences(section.listOf(item), {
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
  let ctx;
  const first = {
    ...reference("Original citation"),
    identifiers: { DOI: "10.5555/original" },
  };
  const other = {
    ...reference("Other citation"),
    identifiers: { DOI: "10.5555/other" },
  };
  const section = env.section({
    "./rows": {
      ...env.shared["./rows"],
      renderRefRow(context, refs, index) {
        if (index === 0) ctx = context;
        return env.shared["./rows"].renderRefRow(context, refs, index);
      },
    },
    "../sources": {
      sources: { crossref: {} },
      getReferencesByAPI: async () => ({
        refs: [other, { ...first, number: 2 }],
        source: "crossref",
        status: "ok",
      }),
    },
  });
  const state = section.listOf(item);
  state.refs = [first, other];
  section.registerReferencesSection();
  const doc = document();
  await env.panes
    .get("references")
    .onAsyncRender({ body: doc.body, item, setSectionSummary() {} });
  ctx.onEditStart();
  ctx.onEdited(reference("User corrected citation"), 0);
  const persisted = await env.storage.refStorage.get(item, "FUSED");
  assert.ok(persisted[0].editBase.includes("doi:10.5555/original"));
  state.refs = [];
  const fresh = await section.fetchReferences(state, {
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
  const section = env.section({
    "../pdf/parser": { parsePDFReferences: () => pdf.promise },
    "../sources": {
      sources: { crossref: {} },
      getReferencesByAPI: async () => ({
        refs: [reference("Preview")],
        source: "crossref",
        status: "ok",
      }),
    },
  });
  section.registerReferencesSection();
  const pane = env.panes.get("references"),
    doc = document();
  await pane.onAsyncRender({ body: doc.body, item, setSectionSummary() {} });
  const state = section.listOf(item);
  const pending = section.loadReferences(state, {
    useCache: false,
    fromCurrentPage: false,
  });
  await tick();
  assert.equal(state.provisional, true);
  pane.onItemChange({
    setSectionSummary() {},
    body: doc.body,
    item: { ...host(99), key: "OTHERKEY" },
    setEnabled() {},
  });
  pdf.resolve([]);
  await pending;
  assert.equal(state.loadedOnce, false);
  assert.equal(state.provisional, false);
  assert.equal(state.refs.length, 0);
});

test("failed fetch demotes its API preview to a partial list instead of a pending one", async () => {
  const env = fixture(),
    item = host(),
    pdf = deferred();
  attachSyntheticReader(env, item);
  const section = env.section({
    "../pdf/parser": { parsePDFReferences: () => pdf.promise },
    "../core/fuse": {
      fuseReferences: async () => {
        throw new Error("injected fusion failure");
      },
    },
    "../sources": {
      sources: { crossref: {} },
      getReferencesByAPI: async () => ({
        refs: [reference("Preview")],
        source: "crossref",
        status: "ok",
      }),
    },
  });
  section.registerReferencesSection();
  const pane = env.panes.get("references"),
    doc = document();
  await pane.onAsyncRender({ body: doc.body, item, setSectionSummary() {} });
  const state = section.listOf(item);
  const pending = section.loadReferences(state, {
    useCache: false,
    fromCurrentPage: false,
  });
  await tick();
  assert.equal(state.provisional, true);
  assert.match(state.sourceUsed, /panel-pdf-pending/);
  pdf.resolve([reference("Printed PDF entry")]);
  await pending;
  assert.equal(state.provisional, false);
  assert.equal(state.partial, true);
  assert.equal(state.refs[0].title, "Preview");
  assert.doesNotMatch(state.sourceUsed, /panel-pdf-pending/);
  assert.match(state.sourceUsed, /panel-partial/);
  assert.doesNotMatch(doc.body.textContent, /panel-pdf-pending/);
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
  const section = env.section({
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
  const state = section.listOf(item);
  state.refs = [edited];
  const result = await section.fetchReferences(state, {
    useCache: false,
    fromCurrentPage: false,
  });
  assert.deepEqual(result, [edited]);
  assert.equal(state.sourceUsed, "panel-edits-preserved");
  assert.equal(
    await env.storage.refStorage.get(item, "FUSED"),
    undefined,
    "conflicted refresh must not persist a new list",
  );
});

test("same-item DOM rebuild keeps a pending manual refresh alive", async () => {
  const env = fixture(),
    item = host(),
    api = deferred();
  let calls = 0;
  env.prefs.set("autoRefresh", true);
  const section = env.section({
    "../sources": {
      sources: { crossref: {} },
      getReferencesByAPI: () => {
        calls++;
        return api.promise;
      },
    },
  });
  const state = section.listOf(item);
  state.refs = [reference("Previous")];
  state.loadedOnce = true;
  section.registerReferencesSection();
  const pane = env.panes.get("references"),
    doc = document();
  const args = { body: doc.body, item, setSectionSummary() {} };
  await pane.onAsyncRender(args);
  const pending = section.loadReferences(state, {
    useCache: false,
    fromCurrentPage: false,
  });
  await tick();
  pane.onItemChange({ ...args, setEnabled() {}, setSectionSummary() {} });
  await pane.onAsyncRender(args);
  api.resolve({
    refs: [reference("Updated")],
    source: "crossref",
    status: "ok",
  });
  await pending;
  await env.fire(350);
  assert.equal(state.refs[0].title, "Updated");
  assert.equal(calls, 1);
  assert.equal(state.loading, false);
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

test("a section drops the previous item's header count as soon as the item changes", async () => {
  const env = fixture();
  env.section().registerReferencesSection();
  env.related().registerRelatedSection();
  env.citations().registerCitationsSection();
  for (const id of ["references", "related-papers", "citations"]) {
    const summaries = [];
    env.panes.get(id).onItemChange({
      body: document().body,
      item: host(),
      setEnabled() {},
      setSectionSummary: (value) => summaries.push(value),
    });
    assert.deepEqual(summaries, [""], id);
  }
});

test("a list that loads by itself reports in the panel, never in a window", async () => {
  for (const [name, answer, message] of [
    ["not listed", null, "panel-not-found"],
    ["no connection", { refs: [], status: "unavailable" }, "panel-load-failed"],
    [
      "found",
      { refs: [reference("Found")], source: "crossref", status: "ok" },
      undefined,
    ],
  ]) {
    const env = fixture();
    let windows = 0;
    const Base = env.globals.ztoolkit.ProgressWindow;
    env.globals.ztoolkit.ProgressWindow = class extends Base {
      constructor() {
        super();
        windows++;
      }
    };
    env.prefs.set("autoRefresh", true);
    env.prefs.set("notAutoRefreshItemTypes", "");
    env.prefs.set("rowHelpSeen", true);
    const section = env.section({
      "../sources": {
        sources: { crossref: {} },
        getReferencesByAPI: async () => answer,
      },
    });
    const panel = referencesPanel(env, section),
      item = host();
    await panel.render(item);
    await env.fire(350);
    for (let i = 0; i < 5; i++) await tick();
    assert.equal(windows, 0, name);
    assert.equal(panel.rows().length, message ? 0 : 1, name);
    if (message)
      assert.equal(
        panel.doc.body.querySelector(".references-list").message,
        message,
        name,
      );
    await section.loadReferences(section.listOf(item), {
      useCache: false,
      fromCurrentPage: false,
    });
    assert.equal(windows, 0, name);
  }
});

test("Cited By shows no count before it knows one and names each button by what it does", async () => {
  let page = null;
  const panel = await citationPanel(fixture(), async () => page);
  assert.equal(panel.count.textContent, "");
  assert.equal(panel.more.textContent, "citations-load");
  await panel.click();
  assert.equal(panel.count.textContent, "", "a failure is not zero citations");
  assert.equal(panel.summaries.at(-1), "");
  assert.equal(panel.list.message, "panel-load-failed");
  assert.equal(panel.more.textContent, "panel-retry");
  page = {
    items: [reference("First")],
    nextOffset: 1,
    source: "semanticscholar",
  };
  await panel.click();
  assert.match(panel.count.textContent, /^1 /);
  assert.equal(panel.more.textContent, "citations-load-more");
});

test("a section comes back to life after a round trip that Zotero never rendered", async () => {
  // Zotero announces every item but skips rendering sections out of view, and
  // does not render the same item twice in a row.
  for (const id of ["references", "related-papers", "citations"]) {
    const env = fixture();
    env.prefs.set("loadingRelated", true);
    env
      .section({
        "../sources": {
          sources: { crossref: {} },
          getReferencesByAPI: async () => ({
            refs: [reference("First")],
            source: "crossref",
            status: "ok",
          }),
        },
      })
      .registerReferencesSection();
    env
      .related({
        "../sources": {
          getRelatedByAPI: async () => relatedResult([reference("First")]),
        },
      })
      .registerRelatedSection();
    env
      .citations({
        "../sources": {
          getCitationsByAPI: async (_ids, offset) => ({
            items: [reference(offset ? "Second" : "First")],
            nextOffset: offset + 1,
            source: "semanticscholar",
          }),
        },
      })
      .registerCitationsSection();
    env.prefs.set("autoRefresh", true);
    env.prefs.set("notAutoRefreshItemTypes", "");
    env.prefs.set("rowHelpSeen", true);
    const pane = env.panes.get(id),
      doc = document(),
      a = host(),
      b = host(2);
    b.key = "OTHERKEY";
    b.fields.DOI = "10.5555/b";
    let summary = "";
    const props = (item) => ({
      body: doc.body,
      item,
      setEnabled() {},
      setSectionSummary: (value) => (summary = value),
    });
    const more = () => doc.body.querySelector(".references-load-more");
    const settle = async () => {
      for (let i = 0; i < 6; i++) await tick();
    };
    pane.onItemChange(props(a));
    await pane.onAsyncRender(props(a));
    if (id === "citations") await more().events.get("click")();
    await env.fire(350);
    await settle();
    const loaded = summary;
    assert.match(loaded, /^1/, id);
    // Being told about the same item again changes nothing.
    const list = doc.body.querySelector(".references-list");
    pane.onItemChange(props(a));
    await settle();
    assert.equal(summary, loaded, id);
    assert.equal(doc.body.querySelector(".references-list"), list, id);

    pane.onItemChange(props(b));
    assert.equal(summary, "", id);
    pane.onItemChange(props(a));
    await settle();
    await env.fire(350);
    await settle();
    assert.equal(summary, loaded, `${id}: the count is back`);
    assert.equal(doc.body.querySelectorAll(".references-row").length, 1, id);
    if (id === "citations") {
      await more().events.get("click")();
      assert.equal(doc.body.querySelectorAll(".references-row").length, 2);
    }
    // Once B was rendered, Zotero renders A itself.
    pane.onItemChange(props(b));
    await pane.onAsyncRender(props(b));
    const other = doc.body.querySelector(".references-list");
    pane.onItemChange(props(a));
    await settle();
    assert.equal(doc.body.querySelector(".references-list"), other, id);
  }
});

test("Related shows no count before a source has answered", async () => {
  const env = fixture(),
    wait = deferred();
  env.prefs.set("loadingRelated", true);
  const panel = relatedPanel(
    env,
    env.related({ "../sources": { getRelatedByAPI: () => wait.promise } }),
  );
  await panel.render(host());
  const count = panel.doc.body.querySelector(".references-count");
  assert.equal(count.textContent, "");
  assert.equal(panel.summaries.at(-1), "");
  await env.fire(350);
  wait.resolve(relatedResult([]));
  await tick();
  assert.equal(panel.summaries.at(-1), "0", "an answer of none is zero");
  assert.match(count.textContent, /^0 /);
});

test("opening the PDF loads a list that could not be found without it", async () => {
  for (const during of [false, true]) {
    const env = fixture(),
      item = host(),
      online = deferred();
    env.prefs.set("autoRefresh", true);
    env.prefs.set("notAutoRefreshItemTypes", "");
    env.prefs.set("rowHelpSeen", true);
    let parsed = 0;
    const section = env.section({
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
    const library = referencesPanel(env, section);
    await library.render(item);
    await env.fire(350);
    if (during) openPDF();
    online.resolve(null);
    await settle();
    assert.equal(parsed, 0);
    let panel = library;
    if (!during) {
      assert.equal(library.rows().length, 0);
      // Without a PDF, coming back does not ask the sources again.
      await library.render(item);
      assert.equal(
        [...env.timers.values()].filter((t) => t.ms === 350).length,
        0,
      );
      openPDF();
      panel = referencesPanel(env, section);
      await panel.render(item);
    }
    await env.fire(350);
    await settle();
    assert.equal(parsed, 1);
    assert.equal(panel.rows().length, 1);
  }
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

  const { showReferences, referencesOf } = env.section({
    "../sources": sources,
    "../pdf/parser": {
      parsePDFReferences: () => assert.fail("another paper's PDF was read"),
    },
  });
  const references = referencesOf(subject),
    view = plainView(references);
  await showReferences(references, view);
  assert.deepEqual(asked, [], "nothing is requested before the user stays");
  await env.fire(350);
  assert.deepEqual(view.rows, ["Cited by it"]);
  assert.equal(references.sourceUsed, "Crossref");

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
  showRelated(related, near);
  await env.fire(350);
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
  assert.deepEqual(
    JSON.parse(env.writes.at(-1)).items,
    {},
    "only library items are saved",
  );
});

test("every place that shows a list is updated, and the last one to leave stops its load", async () => {
  const env = fixture(),
    first = deferred(),
    second = deferred();
  let calls = 0;
  const model = env.section({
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
  const model = env.section({
    "../core/storage": {
      ...env.storage,
      refStorage: {
        needsPDFRefresh: async () => false,
        get: async (...args) => {
          await gate.promise;
          return refStorage.get(...args);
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
  const model = env.section({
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
    const model = env.section({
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
        await env.fire(350);
      };
    await model.showReferences(list, view);
    assert.deepEqual(view.rows, ["Saved"]);
    assert.equal(lookups, 0, "nothing is asked while browsing");
    await env.fire(350);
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
