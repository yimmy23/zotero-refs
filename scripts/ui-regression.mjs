import console from "node:console";
import process from "node:process";
import { setImmediate } from "node:timers";
/** Synthetic UI regression checks. No application, profile, network or real data. */
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath, URL } from "node:url";
import { transformSync } from "esbuild";
import { DOMParser } from "@xmldom/xmldom";

const root = fileURLToPath(new URL("../", import.meta.url));
const pkg = JSON.parse(fs.readFileSync(root + "package.json", "utf8"));
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

// Only browser mechanics are simulated. Parsing, event callbacks, filtering,
// settings logic and async request ownership execute the actual source below.
class Node {
  constructor(name, doc) {
    this.localName = name;
    this.ownerDocument = doc;
    this.children = [];
    this.attributes = new Map();
    this.dataset = {};
    this.className = "";
    this.value = "";
    this.hidden = false;
    this.style = {
      setProperty(name, value) {
        this[name] = value;
      },
    };
    this.events = new Map();
    this.classList = {
      contains: (name) => this.className.split(/\s+/).includes(name),
      add: (...names) => {
        this.className = [
          ...new Set([...this.className.split(/\s+/), ...names]),
        ]
          .join(" ")
          .trim();
      },
      remove: (name) => {
        this.className = this.className
          .split(/\s+/)
          .filter((part) => part !== name)
          .join(" ");
      },
      toggle: (name, on) => {
        (on ? this.classList.add : this.classList.remove)(name);
      },
    };
  }
  get isConnected() {
    return !!(this.connectedRoot || this.parentElement?.isConnected);
  }
  get childElementCount() {
    return this.children.filter((child) => child.localName !== "#text").length;
  }
  get textContent() {
    return (
      this.ownText || this.children.map((child) => child.textContent).join("")
    );
  }
  set textContent(value) {
    for (const child of this.children) child.parentElement = null;
    this.children = [];
    this.ownText = String(value);
  }
  append(...nodes) {
    for (const node of nodes) this.insertBefore(node, null);
  }
  appendChild(node) {
    return this.insertBefore(node, null);
  }
  prepend(...nodes) {
    for (const node of [...nodes].reverse())
      this.insertBefore(node, this.children[0]);
  }
  insertBefore(node, before) {
    if (typeof node === "string") {
      const text = new Node("#text", this.ownerDocument);
      text.textContent = node;
      node = text;
    }
    node.remove();
    const index = before ? this.children.indexOf(before) : this.children.length;
    this.children.splice(index < 0 ? this.children.length : index, 0, node);
    node.parentElement = this;
    this.ownText = "";
    return node;
  }
  remove() {
    const parent = this.parentElement;
    if (parent) parent.children.splice(parent.children.indexOf(this), 1);
    this.parentElement = null;
  }
  replaceWith(node) {
    const parent = this.parentElement;
    if (!parent) return;
    node.remove();
    parent.insertBefore(node, this);
    this.remove();
  }
  setAttribute(name, value) {
    this.attributes.set(name, String(value));
    if (name === "id") this.id = String(value);
  }
  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }
  hasAttribute(name) {
    return this.attributes.has(name);
  }
  focus() {
    this.ownerDocument.activeElement = this;
  }
  contains(node) {
    return node === this || this.children.some((child) => child.contains(node));
  }
  matches(selector) {
    if (selector.startsWith("."))
      return this.classList.contains(selector.slice(1));
    if (selector.startsWith("#")) return this.id === selector.slice(1);
    const attr = selector.match(/^\[([^=]+)=([^\]]+)\]$/);
    if (attr)
      return this.getAttribute(attr[1]) === attr[2].replace(/["']/g, "");
    return this.localName === selector;
  }
  closest(selector) {
    for (let node = this; node; node = node.parentElement)
      if (node.matches(selector)) return node;
    return null;
  }
  querySelectorAll(selector) {
    if (selector.startsWith(":scope > "))
      return this.children.filter((child) => child.matches(selector.slice(9)));
    const parts = selector.split(/\s+/);
    const found = [];
    const walk = (node) => {
      for (const child of node.children) {
        if (child.matches(parts.at(-1))) {
          let ancestor = child.parentElement;
          let i = parts.length - 2;
          while (i >= 0 && ancestor) {
            if (ancestor.matches(parts[i])) i--;
            ancestor = ancestor.parentElement;
          }
          if (i < 0) found.push(child);
        }
        walk(child);
      }
    };
    walk(this);
    return found;
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  addEventListener(name, fn) {
    const list = this.events.get(name) || [];
    list.push(fn);
    this.events.set(name, list);
  }
  async emit(name, fields = {}) {
    const event = {
      type: name,
      target: this,
      currentTarget: this,
      button: 0,
      preventDefault() {
        this.defaultPrevented = true;
      },
      stopPropagation() {},
      stopImmediatePropagation() {
        this.stopped = true;
      },
      ...fields,
    };
    for (const fn of this.events.get(name) || []) {
      await fn(event);
      if (event.stopped) break;
    }
    return event;
  }
}
function document() {
  const doc = {
    createElement: (name) => new Node(name, doc),
    getElementById: (id) => doc.root.querySelector(`#${id}`),
  };
  doc.root = doc.createElement("root");
  doc.root.connectedRoot = true;
  doc.documentElement = doc.root;
  doc.defaultView = { document: doc };
  return doc;
}
function append(parent, tag, className) {
  const node = parent.ownerDocument.createElement(tag);
  node.className = className || "";
  parent.append(node);
  return node;
}
const locale = { getString: (key) => key, getLocaleID: (key) => key };
const identityGuards = {
  guard: (_label, fn) => fn,
  guardAsync: (_label, fn) => fn,
};
function environment() {
  const preferences = new Map([
    [`${pkg.config.prefsPrefix}.notInLibraryOpacity`, "0.7"],
  ]);
  const errors = [],
    timers = [],
    copied = [];
  const Zotero = {
    Prefs: {
      get: (key) => preferences.get(key),
      set: (key, value) => preferences.set(key, value),
    },
    Items: { get: () => undefined },
  };
  class ProgressWindow {
    createLine() {
      return this;
    }
    show() {
      return this;
    }
  }
  const ztoolkit = {
    log: (...args) => errors.push(args),
    ProgressWindow,
    Clipboard: class {
      addText(value) {
        this.value = value;
        return this;
      }
      copy() {
        copied.push(this.value);
      }
    },
  };
  const globals = { Zotero, addon: { data: { alive: true } }, ztoolkit };
  const windowTools = {
    getWin: () => ({}),
    setTimeout: (fn) => {
      timers.push(fn);
      return timers.length;
    },
    clearTimeout: (id) => {
      if (id) timers[id - 1] = null;
    },
  };
  function load(file, imports = {}, extra = "") {
    const code = transformSync(fs.readFileSync(root + file, "utf8") + extra, {
      loader: "ts",
      format: "cjs",
      target: "es2022",
    }).code;
    const module = { exports: {} };
    new Function("module", "exports", "require", ...Object.keys(globals), code)(
      module,
      module.exports,
      (name) => {
        if (name === "../../package.json") return pkg;
        assert.ok(name in imports, `${file}: unmocked dependency ${name}`);
        return imports[name];
      },
      ...Object.values(globals),
    );
    return module.exports;
  }
  const prefs = load("src/utils/prefs.ts");
  const text = load("src/core/text.ts");
  const controls = load("src/ui/controls.ts", { "../utils/locale": locale });
  const types = load("src/core/types.ts");
  const popupMetadata = load("src/core/popupMetadata.ts", {
    "./text": text,
    "./abstractText": load("src/core/abstractText.ts"),
    "./types": types,
  });
  const shared = {
    "./journal": load("src/ui/journal.ts"),
    "./apiTest": load("src/modules/apiTest.ts", {
      "../pdf/reviewProvider": {},
      "../utils/prefs": prefs,
      "../utils/locale": locale,
      "../utils/window": windowTools,
    }),
    "../pdf/reviewProvider": {},
    "../utils/locale": locale,
    "../utils/prefs": prefs,
    "../utils/window": windowTools,
    "../utils/guard": identityGuards,
    "../core/text": text,
    "../core/types": types,
    "../core/popupMetadata": popupMetadata,
    "./controls": controls,
    "./citationText": load("src/ui/citationText.ts"),
    "../core/storage": {
      itemCacheKey: (item) => `${item.libraryID}/${item.key}`,
      itemStateKey: (item) => `${item.libraryID}/${item.key}`,
    },
  };
  shared["./itemSection"] = load("src/ui/itemSection.ts", shared);
  shared["../core/subject"] = load("src/core/subject.ts", {
    "./storage": shared["../core/storage"],
    "./text": text,
  });
  shared["../core/refExport"] = load("src/core/refExport.ts", {
    "./text": text,
  });
  shared["./list"] = load("src/model/list.ts", shared);
  shared["../model/list"] = shared["./list"];
  return { load, shared, globals, errors, timers, copied, preferences, prefs };
}
function host() {
  return {
    libraryID: 1,
    key: "HOST",
    isRegularItem: () => true,
    getField: (key) => (key === "DOI" ? "10.1234/host" : ""),
    getCollections: () => [],
  };
}

test("the More button opens one reusable native menu below itself", async () => {
  const env = environment(),
    doc = document(),
    opened = [];
  doc.createXULElement = (name) => {
    const node = doc.createElement(name);
    node.openPopup = (...args) => opened.push(args);
    return node;
  };
  doc.querySelector = (selector) => doc.root.querySelector(selector);
  const { openMenu, LIST_MENU_ID } = env.shared["./controls"];
  const anchor = append(doc.root, "button");
  let ran = 0;
  openMenu(anchor, [{ label: "Old", run: () => {} }]);
  openMenu(anchor, [
    { label: "Copy", run: () => ran++ },
    null,
    { label: "Export", run: () => {}, disabled: true },
  ]);
  const menus = doc.root.querySelectorAll("menupopup");
  assert.equal(menus.length, 1);
  assert.equal(menus[0].id, LIST_MENU_ID);
  assert.deepEqual(
    menus[0].children.map((node) => [
      node.localName,
      node.getAttribute("label"),
      node.getAttribute("disabled"),
    ]),
    [
      ["menuitem", "Copy", null],
      ["menuseparator", null, null],
      ["menuitem", "Export", "true"],
    ],
  );
  await menus[0].children[0].emit("command");
  assert.equal(ran, 1);
  assert.deepEqual(opened.at(-1).slice(0, 2), [anchor, "after_end"]);
});

test("a new notice closes only this plugin's passing notices", () => {
  const env = environment(),
    closed = [];
  let closeAll = 0;
  env.globals.Zotero.ProgressWindowSet = { closeAll: () => closeAll++ };
  class ProgressWindowHelper {
    constructor(header, options) {
      this.options = options;
      this.win = { close: () => closed.push(header) };
      if (options.closeOtherProgressWindows)
        env.globals.Zotero.ProgressWindowSet.closeAll();
    }
    show() {
      return this;
    }
    close() {
      this.win.close();
    }
  }
  const { NoticeWindow } = env.load("src/ui/noticeWindow.ts", {
    "zotero-plugin-toolkit": { ProgressWindowHelper },
  });
  new NoticeWindow("import", { ongoing: true, closeTime: -1 }).show();
  new NoticeWindow("copied").show();
  const replacing = { closeOtherProgressWindows: true };
  new NoticeWindow("loaded", replacing).show();
  assert.deepEqual(closed, ["copied"]);
  new NoticeWindow("again", replacing).show();
  assert.deepEqual(closed, ["copied", "loaded"], "each closes only once");
  assert.equal(closeAll, 0, "other windows in Zotero are left alone");
});

test("open rows follow the library without being rendered again", async () => {
  const env = environment(),
    doc = document(),
    list = append(doc.root, "div", "references-list");
  doc.querySelectorAll = (selector) => doc.root.querySelectorAll(selector);
  env.globals.Zotero.getMainWindows = () => [{ document: doc }];
  let item,
    related = false;
  const rows = rowsModule(
    env,
    async () => item,
    () => related,
  );
  rows.renderRefRow({ hostItem: host(), list }, [ref("Study")], 0);
  await tick();
  const row = list.querySelector(".references-row"),
    action = row.querySelector(".references-row-action");
  const settle = async () => {
    rows.refreshRowStates();
    env.timers.at(-1)();
    await tick();
    return [action.dataset.state, row.style["--refs-row-opacity"]];
  };
  assert.equal(action.dataset.state, "import");
  item = { id: 2, itemType: "book" };
  assert.deepEqual(await settle(), ["relate", "1"]);
  related = true;
  assert.deepEqual(await settle(), ["unlink", "1"]);
  item = undefined;
  assert.deepEqual(await settle(), ["import", "0.7"]);
  // A running import owns its button.
  action.dataset.state = "busy";
  item = { id: 2, itemType: "book" };
  assert.equal((await settle())[0], "busy");
  assert.equal(env.errors.length, 0);
});

test("collapsed native panels are scoped to the direct body and retain expanded insets", () => {
  const env = environment(),
    doc = document(),
    win = { document: doc },
    styles = env.load("src/ui/styles.ts");
  styles.registerStyles(win);
  const css = doc.getElementById(`${pkg.config.addonRef}-styles`).textContent;

  // ItemPaneCustomSection.content() creates this exact native hierarchy:
  // collapsible-section > [data-type="body"].references-panel.
  assert.match(
    css,
    /collapsible-section:not\(\[open\]\)\s*>\s*\[data-type="body"\]\.references-panel\s*\{\s*padding-block:\s*0;\s*\}/,
  );
  assert.match(
    css,
    /\.references-panel \{ box-sizing: border-box; min-width: 0; padding: 8px 10px 12px 12px; gap: 8px; \}/,
  );
  assert.doesNotMatch(
    css,
    /collapsible-section:not\(\[open\]\)\s+\.references-panel/,
    "descendant panels must not inherit the collapsed override",
  );

  const paths = ["section.ts", "citations.ts", "related.ts", "graphSection.ts"];
  for (const path of paths) {
    const source = fs.readFileSync(root + `src/ui/${path}`, "utf8");
    assert.match(
      source,
      /classList\.add\(["']references-panel["']\)/,
      `${path} must use the scoped panel rule`,
    );
  }
});

test("long graph legend entries may wrap without shrinking the color dot", () => {
  const env = environment();
  const doc = document();
  env.load("src/ui/styles.ts").registerStyles({ document: doc });
  const css = doc.getElementById(`${pkg.config.addonRef}-styles`).textContent;
  const entry = css.match(/\.references-graph-legend-entry\s*\{([^}]+)\}/)?.[1];
  assert.match(entry, /max-width:\s*100%/);
  assert.match(entry, /overflow-wrap:\s*anywhere/);
  assert.doesNotMatch(entry, /white-space:\s*nowrap/);
  assert.match(css, /\.references-graph-legend-dot\s*\{[^}]*flex-shrink:\s*0/);
});

test("Zotero 11 uses one native search clear control and older hosts get the fallback", async () => {
  const env = environment();
  const doc = document();
  const createSearch = env.shared["./controls"].createSearch;
  env.globals.Zotero.platformMajorVersion = 140;
  const older = append(doc.root, "div");
  const input = createSearch(older, "Filter papers");
  const button = older.querySelector(".references-search-clear");
  assert.equal(button.hidden, true);
  input.value = "paper";
  await input.emit("input");
  assert.equal(button.hidden, false);

  env.globals.Zotero.platformMajorVersion = 153;
  const current = append(doc.root, "div");
  assert.equal(createSearch(current, "Filter papers").type, "search");
  assert.equal(current.querySelector(".references-search-clear"), null);
});

function rowsModule(
  env,
  match = async () => undefined,
  isRelated = () => true,
) {
  return env.load("src/ui/rows.ts", {
    ...env.shared,
    "../core/libmatch": { libraryIndex: { match }, isRelated },
    "../core/importer": {},
    "../sources": {},
    "../sources/cnki": {},
    "../sources/abstract": {},
    "./popup": {},
  });
}
const ref = (title, extras = {}) => ({
  title,
  text: title,
  authors: ["Author"],
  identifiers: {},
  ...extras,
});
const tick = () => new Promise((resolve) => setImmediate(resolve));

test("a library match without a relation offers linking instead of import", async () => {
  const env = environment(),
    doc = document();
  const list = append(doc.root, "div", "references-list");
  const rows = rowsModule(
    env,
    async () => ({ id: 2, itemType: "journalArticle" }),
    () => false,
  );
  rows.renderRefRow({ hostItem: host(), list }, [ref("Existing item")], 0);
  await tick();
  const action = list.querySelector(".references-row-action");
  assert.equal(action.dataset.state, "relate");
  assert.equal(action.title, "row-relate-tip");
});

const formatter = () =>
  environment().shared["../core/refExport"].formatReferences;

test("Markdown export preserves bracketed titles as one escaped link label", () => {
  const format = formatter();
  const output = format(
    [
      ref("Study [phase 2]\r\nFollow-up\\results\nFinal", {
        url: "https://example.test/work(a)",
      }),
    ],
    "markdown",
  );
  assert.equal(
    output,
    "1. [Study \\[phase 2\\] Follow-up\\\\results Final](<https://example.test/work(a)>)",
  );
  assert.equal(output.split("\n").length, 1);
});

test("Markdown export rejects script URLs and can use a safe DOI fallback", () => {
  const format = formatter();
  assert.equal(
    format([ref("Unsafe source", { url: "javascript:alert(1)" })], "markdown"),
    "1. Unsafe source",
  );
  assert.equal(
    format(
      [
        ref("Unsafe identifier", {
          identifiers: { CNKI: "javascript:alert(1)" },
        }),
      ],
      "markdown",
    ),
    "1. Unsafe identifier",
  );
  const fallback = format(
    [
      ref("Verified identifier", {
        url: "javascript:alert(1)",
        identifiers: { DOI: "10.1234/safe" },
      }),
    ],
    "markdown",
  );
  assert.equal(
    fallback,
    "1. [Verified identifier](<https://doi.org/10.1234%2Fsafe>)",
  );
  assert.ok(!fallback.includes("javascript:"));
});

test("CSV export neutralizes formula prefixes across fields and quotes embedded text", () => {
  const format = formatter();
  const output = format(
    [
      ref("=SUM(1,2)", {
        authors: ["+Author"],
        year: "-2024",
        primaryVenue: "@venue",
        identifiers: { DOI: "\t10.1234/test" },
        url: "\rhttps://example.test",
        text: 'Plain "quoted", note',
      }),
    ],
    "csv",
  );
  assert.equal(
    output,
    [
      "number,title,authors,year,venue,doi,url,text",
      '1,"\'=SUM(1,2)","\'+Author","\'-2024","\'@venue","\'\t10.1234/test","\'\rhttps://example.test","Plain ""quoted"", note"',
    ].join("\n"),
  );
});

test("new graph center survives an older request completing last", async () => {
  const env = environment(),
    doc = document(),
    body = append(doc.root, "div");
  append(body, "div", "references-graph-container");
  append(body, "span", "references-graph-status");
  const homeButton = append(body, "button", "references-graph-home");
  const pending = [],
    painted = [],
    summaries = [];
  const graph = env.load(
    "src/ui/graphSection.ts",
    {
      ...env.shared,
      "../graph/build": {
        buildGraph: (input, options) =>
          new Promise((resolve) => pending.push({ input, options, resolve })),
      },
      "../graph/view": {
        GraphView: class {
          constructor(container) {
            this.container = container;
          }
          destroy() {}
          setData(data) {
            painted.push(data.id);
          }
        },
      },
      "../core/importer": {},
      "../core/libmatch": {},
      "./rows": {},
    },
    "\nexport { renderGraph, centers };\n",
  );
  const first = graph.renderGraph(body, host(), (value) =>
    summaries.push(value),
  );
  graph.centers.set(body, {
    ids: { DOI: "10.1234/new" },
    key: "new",
    label: "new center",
  });
  const second = graph.renderGraph(body, host(), (value) =>
    summaries.push(value),
  );
  pending[1].resolve({ id: "new", nodes: [{}, {}] });
  await second;
  pending[0].options.onStatus("obsolete progress");
  pending[0].resolve({ id: "old", nodes: [{}] });
  await first;
  assert.deepEqual(painted, ["new"]);
  assert.deepEqual(summaries, ["2"]);
  assert.ok(homeButton.title.includes("new center"));
  assert.equal(
    body.querySelector(".references-graph-status").textContent,
    "2 graph-nodes",
  );
  assert.equal(env.errors.length, 0);
});

test("zero citations remain exhausted and hide Load more on revisit", async () => {
  const env = environment(),
    doc = document(),
    body = append(doc.root, "div");
  let section,
    calls = 0;
  env.globals.Zotero.ItemPaneManager = {
    registerSection: (value) => {
      section = value;
    },
  };
  const module = env.load("src/ui/citations.ts", {
    ...env.shared,
    "../model/citations": env.load("src/model/citations.ts", {
      ...env.shared,
      "../sources": {
        getCitationsByAPI: async () => {
          calls++;
          return { items: [], total: 0, source: "openalex" };
        },
      },
    }),
    "./rows": rowsModule(env),
  });
  module.registerCitationsSection();
  const render = () =>
    section.onAsyncRender({ body, item: host(), setSectionSummary() {} });
  await render();
  await body.querySelector(".references-load-more").emit("click");
  await render();
  const more = body.querySelector(".references-load-more");
  assert.ok(more.hidden || more.style.display === "none");
  assert.ok(
    body
      .querySelector(".references-list")
      .textContent.includes("citations-empty"),
  );
  await more.emit("click");
  assert.equal(calls, 1);
  assert.equal(env.errors.length, 0);
});

test("badge and metadata filters select the same rows for batch import", async () => {
  const env = environment(),
    rows = rowsModule(env),
    doc = document(),
    body = append(doc.root, "div");
  const refs = [
    ref("Alpha", { tags: [{ text: "API" }], retracted: true, year: "2024" }),
    ref("Beta", { year: "2023" }),
  ];
  let imported;
  const section = env.load(
    "src/ui/section.ts",
    {
      ...env.shared,
      "../model/references": {},
      "./rows": rows,
      "./batchImport": {
        runBatchImport: async (_host, targets) => {
          imported = targets;
          return null;
        },
      },
    },
    "\nexport { buildToolbar };\n",
  );
  section.buildToolbar(body, host(), {
    subject: { key: "" },
    refs,
    importing: false,
    views: new Set(),
  });
  const list = append(body, "div", "references-list");
  refs.forEach((_, index) =>
    rows.renderRefRow({ hostItem: host(), list }, refs, index),
  );
  const input = body.querySelector(".references-search input");
  const button = body.querySelector(".references-icon-import").parentElement;
  for (const query of ["API", "retracted-badge", "2024 Author", "Alpha"]) {
    input.value = query;
    await input.emit("input");
    await button.emit("click");
    assert.deepEqual(
      list.querySelectorAll(".references-row").map((row) => row.hidden),
      [false, true],
      query,
    );
    assert.deepEqual(imported, [refs[0]], query);
  }
  assert.equal(env.errors.length, 0);
});

function storageSanitizer(env) {
  // The browser's inert DOM parser is the only simulated dependency here;
  // rows, cleanText and the storage sanitizer run their production code.
  env.globals.ztoolkit.getDOMParser = () => ({
    parseFromString: (html, type) => ({
      body: {
        textContent: new DOMParser({ onError: () => {} }).parseFromString(
          html,
          type,
        ).documentElement.textContent,
      },
    }),
  });
  return env.load(
    "src/core/storage.ts",
    {
      "../utils/window": env.shared["../utils/window"],
      "./text": env.shared["../core/text"],
    },
    "\nexport { sanitizeRef };\n",
  ).sanitizeRef;
}

for (const [name, raw, expected] of [
  [
    "ampersand entities",
    "Alpha &amp; Beta &#38; Gamma",
    "Alpha & Beta & Gamma",
  ],
  [
    "mathematical comparisons and Unicode",
    "P &lt; 0.05; Q &gt; 0.1; &#946; ≤ 2; HR 0.5 (95% CI 0.3–0.8)",
    "P < 0.05; Q > 0.1; β ≤ 2; HR 0.5 (95% CI 0.3–0.8)",
  ],
  ["metadata markup", "<i>ALK</i>-positive &amp; EGFR", "ALK-positive & EGFR"],
]) {
  test(`fresh and cached rows display the same ${name} without rewriting raw data`, async () => {
    const env = environment(),
      doc = document(),
      list = append(doc.root, "div", "references-list"),
      sanitizeRef = storageSanitizer(env),
      rows = rowsModule(env);
    const fresh = ref("Synthetic title", {
      text: raw,
      number: 17,
      page: 4,
      x: 40,
      y: 500,
    });
    const before = JSON.parse(JSON.stringify(fresh));
    const cached = sanitizeRef(fresh);
    const labels = [fresh, cached].map((reference) => {
      rows.renderRefRow({ hostItem: host(), list }, [reference], 0);
      return list.children.at(-1).querySelector(".references-row-label");
    });
    assert.deepEqual(
      labels.map((label) => label.textContent),
      [`[17] ${expected}`, `[17] ${expected}`],
    );
    assert.ok(labels.every((label) => label.childElementCount === 0));
    assert.deepEqual(fresh, before);
    assert.deepEqual(
      [cached.number, cached.page, cached.x, cached.y],
      [17, 4, 40, 500],
    );
    await labels[0].emit("keydown", { key: "Enter" });
    assert.equal(env.copied.at(-1), raw);
  });
}

test("rows without a printed citation show the author with the cleaned title", () => {
  const env = environment(),
    doc = document(),
    list = append(doc.root, "div", "references-list"),
    sanitizeRef = storageSanitizer(env),
    rows = rowsModule(env),
    fresh = ref("<i>Alpha</i> &amp; Beta", { text: undefined });
  for (const reference of [fresh, sanitizeRef(fresh)]) {
    rows.renderRefRow(
      { hostItem: host(), list, numbered: false },
      [reference],
      0,
    );
  }
  assert.deepEqual(
    list
      .querySelectorAll(".references-row-label")
      .map((label) => label.textContent),
    ["Author, Alpha & Beta", "Author, Alpha & Beta"],
  );
});

test("row display never creates active HTML and editing retains exact source entities", async () => {
  const env = environment(),
    doc = document(),
    list = append(doc.root, "div", "references-list"),
    rows = rowsModule(env);
  storageSanitizer(env);
  const raw = "A &amp; B &lt;img src=x onerror=alert(1)&gt;";
  const original = ref("Synthetic", { text: raw });
  rows.renderRefRow({ hostItem: host(), list, editable: true }, [original], 0);
  const label = list.querySelector(".references-row-label");
  assert.equal(label.textContent, "[1] A & B <img src=x onerror=alert(1)>");
  assert.equal(label.childElementCount, 0);
  await label.emit("keydown", { key: "F2" });
  assert.equal(list.querySelector("textarea").value, raw);
  assert.equal(original.text, raw);
});

for (const [name, raw, expected] of [
  [
    "Chinese citation layout and volume/issue/pages",
    "张 三 ， 李 四 ． 中 文 测 试 题 名 ［ J ］ ． 模 型 期 刊 ， 2015 ， 44 ( 2 ) : 419- 427．",
    "张三，李四．中文测试题名[J]．模型期刊，2015，44(2):419-427．",
  ],
  [
    "Unicode Han and explicit publication type codes",
    "中 文 𠀀 𠮷 文 [ J / OL ]，题 名 ［ EB / OL ］",
    "中文𠀀𠮷文[J/OL]，题名[EB/OL]",
  ],
  [
    "English words, prose hyphens, units and statistics",
    "Author. self- protection in New York. 10 mg / kg; 95% CI 0.8 - 1.2; P < 0.05; n = 44 ( 2% )",
    "Author. self- protection in New York. 10 mg / kg; 95% CI 0.8 - 1.2; P < 0.05; n = 44 ( 2% )",
  ],
  [
    "numbers outside a complete bibliographic tail",
    "Observations 2015, 44 ( 2 ) : 419- 427 mg; [ 12 ] [ m ] [ XYZ ]",
    "Observations 2015, 44 ( 2 ) : 419- 427 mg; [ 12 ] [ m ] [ XYZ ]",
  ],
  [
    "SICI DOI punctuation and an English bibliographic tail",
    "Journal. 2020 ; 32 ( 5 - 6 ) : 314- 316. DOI:10.1234/(SICI)1234-1234(20000101)12:1<3::AID-ABC>3.0.CO;2-Z",
    "Journal. 2020;32(5-6):314-316. DOI:10.1234/(SICI)1234-1234(20000101)12:1<3::AID-ABC>3.0.CO;2-Z",
  ],
  [
    "URL Unicode and query punctuation",
    "中 文 https://example.test/中文（路径）?a=1，2&b=alpha-beta#section 中 文",
    "中文 https://example.test/中文（路径）?a=1，2&b=alpha-beta#section 中文",
  ],
  [
    "multiple continuous identifiers",
    "中 文 10.5555/Ａ（中）-1;2 www.example.test/x[J]?q=alpha-beta 中 文",
    "中文 10.5555/Ａ（中）-1;2 www.example.test/x[J]?q=alpha-beta 中文",
  ],
  [
    "English fullwidth sentence and type-mark word boundaries",
    "MANNA A． Compact jammers ［ C ］ / / IEEE Conference",
    "MANNA A. Compact jammers [C]// IEEE Conference",
  ],
  [
    "unknown bracket content",
    "中 文 ［ 中 文 ABC ］ [ m ] [ XYZ ]",
    "中文 ［ 中 文 ABC ］ [ m ] [ XYZ ]",
  ],
  [
    "statistical assignment at a citation-like tail",
    "P = 0.05; HR 0.5 (95% CI 0.3–0.8); 5 mg / kg; n = 2024, 12: 20",
    "P = 0.05; HR 0.5 (95% CI 0.3–0.8); 5 mg / kg; n = 2024, 12: 20",
  ],
  [
    "numeric comparison and variable contexts",
    "P ≈ 2024, 12 ( 2 ) : 20- 40",
    "P ≈ 2024, 12 ( 2 ) : 20- 40",
  ],
  [
    "lettered page ranges and fullwidth issue parentheses",
    "Journal. 2017， 12 （ 4 ） ： S411- S412。",
    "Journal. 2017，12（4）：S411-S412。",
  ],
]) {
  test(`citation display spacing preserves ${name}`, () => {
    const format = environment().shared["./citationText"].formatCitationText;
    assert.equal(format(raw), expected);
    assert.equal(
      format(expected),
      expected,
      "display formatting is idempotent",
    );
  });
}

test("Chinese row spacing leaves raw citation, copy, F2 and identifiers untouched", async () => {
  const env = environment(),
    doc = document(),
    list = append(doc.root, "div", "references-list"),
    rows = rowsModule(env);
  const raw =
    "李 四．中 文 使用方 法［ J ］．示 例 期 刊，2015，44 ( 2 ) : 419- 427．";
  const original = ref("Original", {
    text: raw,
    number: 8,
    page: 4,
    x: 40,
    y: 500,
    identifiers: { DOI: "10.5555/synthetic(1)-2" },
  });
  const snapshot = JSON.parse(JSON.stringify(original));
  rows.renderRefRow({ hostItem: host(), list, editable: true }, [original], 0);
  const label = list.querySelector(".references-row-label");
  assert.equal(
    label.textContent,
    "[8] 李四．中文使用方法[J]．示例期刊，2015，44(2):419-427．",
  );
  await label.emit("keydown", { key: "Enter" });
  assert.equal(env.copied.at(-1), `DOI: ${original.identifiers.DOI}\n${raw}`);
  await label.emit("keydown", { key: "F2" });
  assert.equal(list.querySelector("textarea").value, raw);
  assert.deepEqual(original, snapshot);
});

test("formatted and raw Chinese searches use the same row and batch-import key", async () => {
  const env = environment(),
    doc = document(),
    rows = rowsModule(env);
  const body = append(doc.root, "div", "body");
  const refs = [ref("使用方 法的示 例"), ref("Another study")];
  let imported;
  const section = env.load(
    "src/ui/section.ts",
    {
      ...env.shared,
      "../model/references": {},
      "./rows": rows,
      "./batchImport": {
        runBatchImport: async (_host, targets) => {
          imported = targets;
          return null;
        },
      },
    },
    "\nexport { buildToolbar };\n",
  );
  section.buildToolbar(body, host(), {
    subject: { key: "" },
    refs,
    importing: false,
    views: new Set(),
  });
  const list = append(body, "div", "references-list");
  refs.forEach((_, index) =>
    rows.renderRefRow({ hostItem: host(), list }, refs, index),
  );
  const searchKey = list.children[0].dataset.searchText;
  assert.ok(searchKey.includes(refs[0].text));
  assert.ok(searchKey.includes("使用方法的示例"));
  const input = body.querySelector(".references-search input");
  const button = body.querySelector(".references-icon-import").parentElement;
  for (const query of ["使用方法", "使用方 法"]) {
    input.value = query;
    await input.emit("input");
    await button.emit("click");
    assert.deepEqual(
      list.querySelectorAll(".references-row").map((row) => row.hidden),
      [false, true],
    );
    assert.deepEqual(imported, [refs[0]]);
  }
});

test("editing replaces old identity and relation state while retaining printed position", async () => {
  const env = environment(),
    doc = document(),
    list = append(doc.root, "div", "references-list");
  const refs = [
    ref("Old study", {
      identifiers: { DOI: "10.1234/old" },
      libItemID: 9,
      url: "https://example.test/old",
      oaUrl: "https://example.test/old.pdf",
      retracted: true,
      tags: [{ text: "API" }],
      number: 3,
      page: 5,
      x: 40,
      y: 500,
    }),
  ];
  const rows = rowsModule(env, async (reference) =>
    reference.identifiers.DOI === "10.1234/old"
      ? { id: 9, itemType: "journalArticle" }
      : undefined,
  );
  rows.renderRefRow({ hostItem: host(), list, editable: true }, refs, 0);
  await tick();
  assert.equal(
    list.querySelector(".references-row-action").dataset.state,
    "unlink",
  );
  await list
    .querySelector(".references-row-label")
    .emit("keydown", { key: "F2" });
  const edit = list.querySelector("textarea");
  edit.value =
    "Brown B. New clinical study. Journal. 2025; 1:11–21. doi:10.1234/new";
  await edit.emit("blur");
  await tick();
  assert.equal(refs[0].identifiers.DOI, "10.1234/new");
  for (const field of ["libItemID", "oaUrl", "retracted", "tags"])
    assert.equal(refs[0][field], undefined, field);
  assert.equal(decodeURIComponent(refs[0].url), "https://doi.org/10.1234/new");
  assert.deepEqual(
    [refs[0].number, refs[0].page, refs[0].x, refs[0].y],
    [3, 5, 40, 500],
  );
  assert.equal(list.querySelectorAll(".references-row").length, 1);
  assert.equal(
    list.querySelector(".references-row-action").dataset.state,
    "import",
  );
  await list
    .querySelector(".references-row-label")
    .emit("keydown", { key: "Enter" });
  assert.ok(env.copied.at(-1).includes("10.1234/new"));
  assert.ok(!env.copied.at(-1).includes("10.1234/old"));
  assert.equal(env.errors.length, 0);
});

test("leaving an untouched editor keeps structured metadata without a printed citation", async () => {
  const env = environment(),
    doc = document(),
    list = append(doc.root, "div", "references-list"),
    rows = rowsModule(env);
  const original = ref("Structured record", {
      text: undefined,
      authors: ["Ada Smith", "Bo Li"],
      year: "2021",
      primaryVenue: "Neutral Journal",
      identifiers: { DOI: "10.1234/kept", s2: "abc" },
    }),
    refs = [original];
  let edits = 0;
  rows.renderRefRow(
    { hostItem: host(), list, editable: true, onEdited: () => edits++ },
    refs,
    0,
  );
  const label = list.querySelector(".references-row-label");
  assert.equal(
    label.textContent,
    "[1] Ada Smith et al., 2021, Structured record, Neutral Journal",
  );
  await label.emit("keydown", { key: "F2" });
  await list.querySelector("textarea").emit("blur");
  assert.equal(refs[0], original);
  assert.equal(edits, 0);
});

test("Escape cancels editing without changing reference data", async () => {
  const env = environment(),
    doc = document(),
    list = append(doc.root, "div", "references-list"),
    rows = rowsModule(env);
  const original = ref("Original citation"),
    refs = [original];
  rows.renderRefRow({ hostItem: host(), list, editable: true }, refs, 0);
  await list
    .querySelector(".references-row-label")
    .emit("keydown", { key: "F2" });
  const edit = list.querySelector("textarea");
  edit.value = "Discard this change";
  await edit.emit("keydown", { key: "Escape" });
  await edit.emit("blur");
  assert.equal(refs[0], original);
  assert.equal(list.querySelector("textarea"), null);
});

test("optional Zest badges preserve source labels and custom values", () => {
  const env = environment();
  const badges = env.shared["./journal"].journalBadges;
  assert.deepEqual(badges({}), []);
  env.globals.Zotero.Zest = {
    api: {
      journalBadges: (id, name, issn) => {
        assert.deepEqual([id, name, issn], [7, "Journal", "1234-5679"]);
        return [
          { field: "sci", text: "Q1" },
          { field: "sciif", text: "8.5" },
          { field: "sciif", text: "9", customized: true },
        ];
      },
    },
  };
  assert.deepEqual(
    badges({ libItemID: 7, primaryVenue: "Journal", issn: "1234-5679" }).map(
      (x) => x.text,
    ),
    ["JCR Q1", "IF 8.5", "9"],
  );
  env.globals.Zotero.Zest.api.journalBadges = () => {
    throw Error("unloaded");
  };
  assert.deepEqual(badges({}), []);
});

test("API verification bypasses caches, separates errors and never puts keys in URLs", async () => {
  const env = environment();
  let status = 200,
    reply = { rate_limit: { credits_remaining: 1 } };
  const calls = [];
  env.globals.fetch = async (url, options) => {
    calls.push({ url, options });
    if (!status) throw new TypeError("offline");
    return { status, json: async () => reply };
  };
  const { verifyKey } = env.load("src/modules/apiTest.ts", env.shared);
  const verify = (field = "openAlexApiKey") =>
    verifyKey(field, "fake-secret", { aborted: false });
  assert.equal(await verify(), "passed");
  reply = { rate_limit: { credits_remaining: 0 } };
  assert.equal(await verify(), "limited");
  reply = { paperId: "649def34f8be52c8b66281af98ae884c09aef38b" };
  assert.equal(await verify("s2ApiKey"), "passed");
  assert.equal(await verify(), "unexpected");
  for (const [code, expected] of [
    [401, "invalid"],
    [403, "invalid"],
    [429, "limited"],
    [0, "network"],
    [503, "network"],
  ]) {
    status = code;
    assert.equal(await verify(), expected);
  }
  for (const { url, options } of calls) {
    assert.ok(!url.includes("fake-secret"));
    assert.equal(options.cache, "no-store");
    assert.equal(options.redirect, "error");
  }
});

test("built full preference keys restore invalid values; CNKI password uses the login store", async () => {
  const env = environment(),
    doc = document(),
    panel = append(doc.root, "vbox");
  panel.setAttribute("id", "refs-preferences");
  const password = append(panel, "input");
  password.setAttribute("id", "refs-pref-CNKI-password");
  password.type = "password";
  let stored = "from-login-store";
  const module = env.load("src/modules/preferenceScript.ts", {
    "./apiTest": env.shared["./apiTest"],
    "../utils/prefs": env.prefs,
    "../utils/reviewKey": {},
    "../utils/credentials": {
      getCNKIPassword: () => stored,
      setCNKIPassword: async (value) => {
        stored = value;
        return true;
      },
    },
  });
  await module.registerPrefsScripts(doc.defaultView);
  await module.registerPrefsScripts(doc.defaultView);
  assert.equal(panel.events.get("change").length, 1);
  const input = append(panel, "input");
  input.type = "number";
  input.validity = { valid: false };
  input.value = "999";
  input.reportValidity = () => {
    input.reported = true;
  };
  input.setAttribute(
    "preference",
    `${pkg.config.prefsPrefix}.citationsPageSize`,
  );
  env.prefs.setPref("citationsPageSize", 25);
  const event = await panel.emit("change", { target: input });
  assert.equal(input.value, "25");
  assert.ok(event.stopped);
  assert.ok(input.reported);
  assert.equal(env.prefs.getPref("citationsPageSize"), 25);
  env.prefs.setPref("CNKI.token", "synthetic-token");
  input.type = "text";
  input.validity.valid = true;
  input.value = "changed";
  input.setAttribute("preference", `${pkg.config.prefsPrefix}.CNKI.username`);
  await panel.emit("change", { target: input });
  assert.equal(env.prefs.getPref("CNKI.token"), "");
  // The password is not a declarative pref: it loads from and saves to the
  // login store, signs out the session and clears any legacy plaintext copy.
  assert.equal(password.value, "from-login-store");
  assert.equal(password.getAttribute("preference"), null);
  env.prefs.setPref("CNKI.token", "synthetic-token");
  env.prefs.setPref("CNKI.password", "legacy-plaintext");
  password.value = " changed-secret ";
  await password.emit("change");
  assert.equal(stored, "changed-secret");
  assert.equal(env.prefs.getPref("CNKI.token"), "");
  assert.equal(env.prefs.getPref("CNKI.password"), "");
});

test("details opens from keyboard activation without hover or citation copying", async () => {
  const env = environment(),
    doc = document();
  let focused,
    opened = 0;
  class PopupCard {
    onInit() {
      this.container = doc.createElement("div");
      doc.root.append(this.container);
      opened++;
    }
    update() {}
    clear() {
      this.container?.remove();
    }
    focusFrom(trigger) {
      focused = trigger;
      this.container.focus();
    }
  }
  const rows = env.load("src/ui/rows.ts", {
    ...env.shared,
    "../core/libmatch": {
      libraryIndex: { match: async () => undefined },
      isRelated: () => false,
    },
    "../core/importer": {},
    "../sources": {
      infoCandidates: () => ({ according: "Title", thunks: [] }),
    },
    "../sources/cnki": {},
    "../sources/abstract": {
      cachedAbstract: () => null,
      fetchAbstract: async () => null,
    },
    "./popup": { PopupCard },
  });
  const list = append(doc.root, "div", "references-list");
  const row = rows.renderRefRow(
    { hostItem: host(), list, editable: true },
    [
      {
        title: "A synthetic scientific paper",
        text: "A synthetic scientific paper",
        authors: [],
        identifiers: {},
      },
    ],
    0,
  );
  row.getBoundingClientRect = () => ({
    x: 600,
    y: 100,
    width: 300,
    height: 40,
  });
  const trigger = row.querySelector(".references-row-details");
  const actions = row.querySelector(".references-row-actions");
  const action = row.querySelector(".references-row-action");
  assert.deepEqual(actions.children, [action, trigger]);
  assert.equal(trigger.localName, "button");
  assert.equal(trigger.getAttribute("aria-haspopup"), "dialog");
  assert.equal(opened, 0);
  trigger.focus();
  await trigger.emit("click"); // Native buttons dispatch click for Enter/Space.
  assert.equal(opened, 1);
  assert.equal(focused, trigger);
  assert.equal(doc.activeElement, rows.getCurrentPopup().container);
  await row.emit("mouseup", { target: trigger, button: 0 });
  await row.emit("mouseup", { target: action, button: 0 });
  assert.deepEqual(env.copied, [], "the details action must not copy the row");
  await row
    .querySelector(".references-row-label")
    .emit("keydown", { key: "Enter", altKey: true });
  assert.equal(opened, 2, "the documented keyboard shortcut is equivalent");
  assert.deepEqual(env.copied, []);
});

let failed = 0;
for (const [name, run] of tests) {
  try {
    await run();
    console.log(`PASS ${name}`);
  } catch (error) {
    failed++;
    console.error(`FAIL ${name}: ${error.stack}`);
  }
}
console.log(
  `UI regression: ${tests.length - failed}/${tests.length} checks passed (synthetic DOM; no rendering claim).`,
);
process.exitCode = failed ? 1 : 0;
