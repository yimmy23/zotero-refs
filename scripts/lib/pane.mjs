import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { net } from "./net.mjs";
import { runAll, screen, text } from "./screen.mjs";

/** The side pane of Refs with everything behind it, for pane tests. */

const MODULES = {
  arcs: "model/arcs",
  chart: "model/chart",
  format: "utils/format",
  lists: "model/list",
  model: "model/references",
  plugin: "hooks",
  links: "model/links",
  related: "model/related",
  starMap: "model/starMap",
  storage: "core/storage",
  subject: "core/subject",
  trail: "ui/trail",
  trailPage: "ui/trailPage",
  years: "model/years",
};

const series = (count, make) =>
  Array.from({ length: count }, (_, at) => make(at + 1));

/** Sixty papers that cite the host, the most cited one first. */
export const CITING = series(60, (at) => ({
  doi: `10.1000/c${at}`,
  title: `Citing paper ${at}`,
  authors: [`Cid Citer${at}`],
  year: 2019 + (at % 6),
  venue: "Journal of Citing",
  cited: 300 - at,
  review: at % 20 === 0,
}));

export const PAPERS = [
  {
    doi: "10.1000/host",
    title: "Host paper about lung cancer",
    authors: ["Ann Host"],
    year: 2018,
    cited: 7168,
    references: ["10.1000/r1", "10.1000/r2", "10.1000/r3"],
    citedBy: CITING.map(({ doi }) => doi),
    related: ["10.1000/x1", "10.1000/x2"],
  },
  {
    doi: "10.1000/other",
    title: "Another paper about something else",
    authors: ["Otto Other"],
    year: 2020,
    cited: 0,
    references: ["10.1000/r3", "10.1000/r2"],
    citedBy: [],
  },
  {
    doi: "10.1000/r1",
    title: "First reference about antibodies",
    authors: ["Rita One"],
    year: 2010,
    venue: "Nature",
    cited: 120,
  },
  {
    doi: "10.1000/r2",
    title: "Second reference about survival",
    authors: ["Rolf Two", "Rob Three"],
    year: 2012,
    venue: "Cell",
    cited: 800,
  },
  {
    doi: "10.1000/r3",
    title: "Third reference about <i>survival</i>",
    authors: ["Ria Four"],
    year: 2015,
    venue: "Science",
    cited: 0,
  },
  {
    doi: "10.1000/x1",
    title: "Something else worth reading",
    authors: ["Xi Else"],
    year: 2021,
    cited: 40,
  },
  {
    doi: "10.1000/x2",
    title: "Something older worth reading",
    authors: ["Xu Older"],
    year: 2009,
    cited: 90,
  },
  ...CITING,
];

export const R1 = "First reference about antibodies";
export const R2 = "Second reference about survival";
export const R3 = "Third reference about survival";

/** Wait for something to become true, and say what did not. */
export async function until(is, what = String(is), limit = 4000) {
  const end = Date.now() + limit;
  while (!is()) {
    if (Date.now() > end) throw new Error(`waited in vain for ${what}`);
    await wait(5);
  }
}

/**
 * Zotero with a few papers, sources that know them, Refs started and the side
 * pane open.
 * `down` holds the sources that are silent, and requests that `hold` picks
 * wait in `held` until they are let go.
 */
export async function pane({ prefs, papers = PAPERS, ...options } = {}) {
  const down = new Set();
  const held = [];
  const answer = net(papers, down);
  const waiting = { hold: undefined };
  const app = await screen(MODULES, {
    ...options,
    http: async (url, settings) => {
      if (waiting.hold?.(decodeURIComponent(url)))
        await new Promise((go) => held.push(go));
      return answer(url, settings);
    },
    prefs: { "extensions.zotero.refs.rowHelpSeen": true, ...prefs },
  });
  const { document, asked } = app;
  apps.push(app);
  await app.plugin.default.onStartup();
  const host = app.paper({
    title: PAPERS[0].title,
    DOI: PAPERS[0].doi,
    date: "2018",
  });
  const other = app.paper({
    title: PAPERS[1].title,
    DOI: PAPERS[1].doi,
    date: "2020",
  });
  const open = () => {
    const side = app.sidePane();
    document.body.append(side.element);
    const [section] = side.sections;
    const root = () => section.body.querySelector(".refs-pane");
    const all = (selector) => [...root().querySelectorAll(selector)];
    const part = (selector) => root().querySelector(selector);
    const parts = (element) =>
      element.hidden ? [] : [...element.children].map(text).filter(Boolean);
    const tabs = () => all("[role=tab]");
    return {
      side,
      section,
      root,
      all,
      part,
      /** "参考文献 3*": what each tab says, and which one is open. */
      tabs: () =>
        tabs().map(
          (tab) =>
            [...tab.children].map(text).filter(Boolean).join(" ") +
            (tab.getAttribute("aria-selected") === "true" ? "*" : ""),
        ),
      turn: (at) => app.click(tabs()[at]),
      rowsOf: () => all(".refs-row"),
      /** The titles on screen, and the headings between them as "# …". */
      rows: () =>
        part(".refs-list").hidden
          ? []
          : all(".refs-list-chunk > *").map((row) =>
              row.matches(".refs-row")
                ? text(row.querySelector(".refs-row-title"))
                : `# ${text(row)}`,
            ),
      facts: () => all(".refs-row-facts").map(text),
      numbers: () => all(".refs-row-number").map(text),
      blank: () => parts(part(".refs-blank")),
      foot: () => parts(part(".refs-foot")),
      notices: () => all(".refs-notice").map((notice) => text(notice)),
      step: () => app.click(part("[data-key=step]")),
      busy: () => root().classList.contains("is-busy"),
      summary: () => text(section.summary),
      sort: () => app.click(part('[aria-haspopup="menu"]')),
      more: () => section.press("more"),
      list: () => part(".refs-list"),
      field: () => part(".refs-search input"),
      type(words) {
        const input = part(".refs-search input");
        input.value = words;
        input.dispatchEvent(new app.window.Event("input", { bubbles: true }));
      },
    };
  };
  return {
    ...app,
    Zotero: app.window.Zotero,
    ...open(),
    /** Another tab of Zotero has a side pane of its own. */
    open,
    host,
    other,
    down,
    held,
    waiting,
    /** Let everything go that was held back. */
    release() {
      waiting.hold = undefined;
      for (const go of held.splice(0)) go();
    },
    /** How often the sources were asked for something. */
    asks: (pattern) =>
      asked.requests.filter((url) => pattern.test(decodeURIComponent(url)))
        .length,
    card: () => document.querySelector(".refs-card"),
    ref: (at) => app.model.referencesOf(app.subject.itemSubject(host)).refs[at],
    listOf: (item = host) =>
      app.model.referencesOf(app.subject.itemSubject(item)),
  };
}

const apps = [];

/**
 * Run the tests. What the user does must not run into an error, and Refs
 * keeps those from Zotero: they are in the log.
 */
export const runPanes = (tests) =>
  runAll(
    tests.map(([name, run]) => [
      name,
      async () => {
        apps.length = 0;
        await run();
        for (const { asked } of apps) {
          // Nor does it talk over the user from a window of its own.
          assert.deepEqual(asked.windows, []);
          assert.deepEqual(
            asked.logged.filter(
              (entry) => !Array.isArray(entry) || /failed/.test(entry[0]),
            ),
            [],
          );
        }
      },
    ]),
  );

/** The questions of each list. */
export const ASKS = {
  references: /crossref\.org\/works\//,
  citations: /filter=cites:/,
  related: /recommendations|related_works/,
};
