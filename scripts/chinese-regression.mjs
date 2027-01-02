import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { URL } from "node:url";
import { runAll, screen } from "./lib/screen.mjs";

/**
 * Chinese papers, most of which have no DOI: who is asked about them, and
 * which of several papers with one title is the cited one. The papers are
 * made up; the result page has the form of CNKI's. No network.
 */
const MODULES = {
  actions: "ui/actions",
  importer: "core/importer",
  info: "model/paperInfo",
  library: "core/libmatch",
  registry: "sources/index",
  saved: "model/answers",
  printed: "core/text",
};

const TITLE = "教育公平视角下的高等教育资源配置研究";
/** Cited as it stands in a Chinese list: half of it is numbers and marks. */
const SHORT =
  "[12] 张三, 李四. 教育公平研究[J]. 教育研究, 2015, 36(12): 101-108.";

const cited = (more = {}) => ({
  title: TITLE,
  text: `张三, 李四. ${TITLE}[J]. 教育研究, 2015.`,
  authors: ["张三", "李四"],
  year: "2015",
  identifiers: {},
  ...more,
});

/** The cited paper between two others with the same title. */
const NAMESAKES = [
  { authors: "王五", venue: "甲刊", year: 2014, cited: "9" },
  { authors: "张三;李四", venue: "教育研究", year: 2015, cited: "3" },
  { authors: "张三", venue: "乙刊", year: 2021, cited: "5" },
];

const resultPage = (papers) =>
  `<table class="result-table-list"><tbody>${papers
    .map(
      ({ title = TITLE, authors, venue = "", year, cited = "" }, at) =>
        `<tr><td class="name"><a class="fz14" href="/paper?v=${at}">${title}</a></td>
         <td class="author">${authors}</td><td class="source">${venue}</td>
         <td class="date">${year}-06-01</td><td class="quote">${cited}</td>
         <td class="operat"><a data-dbname="CJFD" data-filename="PAPER${at}"></a></td></tr>`,
    )
    .join("")}</tbody></table>`;

/**
 * The web. `cnki`: the papers on its result page, or the status with which it
 * refuses; without either it answers with a captcha, as it likes to. `rest`:
 * all other addresses, which know nothing unless a test says so.
 */
function web({ cnki, rest } = {}) {
  const calls = [];
  const http = async (address, settings = {}) => {
    const url = new URL(address);
    calls.push({ host: url.hostname, address, settings });
    if (!url.hostname.endsWith(".cnki.net"))
      return (await rest?.(url)) ?? { status: 404 };
    if (typeof cnki === "number") return { status: cnki };
    const answer = /brief/i.test(url.pathname) && cnki && resultPage(cnki);
    return { status: 200, response: answer || "<title>captcha</title>" };
  };
  const hosts = () => [...new Set(calls.map(({ host }) => host))];
  const asked = (host) => calls.filter((call) => call.host === host);
  return Object.assign(http, { calls, hosts, asked });
}

async function open({ prefs, ...options } = {}) {
  const http = web(options);
  const app = await screen(MODULES, { http, prefs });
  app.library.libraryIndex.register();
  return { ...app, http };
}

/** What is in another window has other prototypes. */
const plain = (value) => JSON.parse(JSON.stringify(value ?? null));

/** What each of those who can be asked says about a paper. */
async function answers({ registry }, ref) {
  const all = [];
  for (const ask of registry.infoCandidates(ref).thunks) all.push(await ask());
  return plain(all.filter(Boolean));
}

/** What its card shows once everybody has answered. */
async function look(app, ref = cited()) {
  const leave = app.info.watchPaper(ref, () => {});
  for (let turn = 0; turn < 500; turn++) {
    await wait(10);
    if (!app.info.infoOf(ref).asking) break;
  }
  leave();
  return app.info.infoOf(ref);
}

const authorsOf = (found) => found.map(({ authors }) => authors.join(" "));

/** Adds a paper to the library; what is new there is the answer. */
async function add(app, ref) {
  const host = app.paper({ title: "Host" }, { pdf: false });
  const before = app.items.size;
  await app.importer.importReference(host, ref);
  return [...app.items.values()].slice(before);
}

const openPage = async (app, ref) => {
  const notices = { show() {}, hide() {}, inSight: () => true };
  await app.actions.openPage({ notices, current: () => true }, ref);
  return app.asked.urls;
};

const CNKI = ["kns.cnki.net", "chn.oversea.cnki.net"];

const tests = [
  [
    "an entry that is mostly numbers is looked up as the Chinese paper it is",
    async () => {
      const app = await open();
      const ref = app.printed.refTextToInfo(SHORT);
      assert.equal(ref.title, "教育公平研究");
      await answers(app, ref);
      assert.deepEqual(app.http.hosts(), CNKI);
    },
  ],
  [
    "such an entry is not added to the library unless somebody knows it",
    async () => {
      const app = await open({ cnki: 403 });
      const ref = app.printed.refTextToInfo(SHORT);
      assert.deepEqual(await add(app, ref), []);
      // Each of them once: another try brings the captcha closer.
      assert.deepEqual(
        app.http.calls.map(({ host }) => host),
        CNKI,
      );
    },
  ],
  [
    "of several papers with one title the card shows the cited one",
    async () => {
      const app = await open({ cnki: NAMESAKES });
      const [info] = await answers(app, cited());
      assert.deepEqual(info.authors, ["张三", "李四"]);
      assert.equal(info.year, "2015");
      assert.equal(info.citationCount, 3);
    },
  ],
  [
    "of several papers with one title the cited one gets into the library",
    async () => {
      const app = await open({ cnki: NAMESAKES });
      const [item] = await add(app, cited());
      assert.deepEqual(
        plain(item.creators).map(({ lastName }) => lastName),
        ["张三", "李四"],
      );
      assert.equal(item.fields.url, "https://kns.cnki.net/paper?v=1");
    },
  ],
  [
    "of several papers with one title the page of the cited one opens",
    async () => {
      const app = await open({ cnki: NAMESAKES });
      assert.deepEqual(await openPage(app, cited()), [
        "https://kns.cnki.net/paper?v=1",
      ]);
    },
  ],
  [
    "the reference list is that of the paper in view, not of a namesake",
    async () => {
      const [other, ...rest] = NAMESAKES;
      const app = await open({
        cnki: [{ ...other, year: 2015 }, ...rest],
        prefs: {
          "extensions.zotero.refs.CNKI.username": "someone",
          "extensions.zotero.refs.CNKI.password": "synthetic",
        },
      });
      await app.registry.getReferencesByAPI({
        identifiers: {},
        title: TITLE,
        year: "2015",
        // As Zotero has a name that is kept in two parts.
        authors: () => ["三 张"],
      });
      const lists = app.http.asked("x.cnki.net");
      assert.deepEqual(
        lists.map(({ address }) =>
          new URL(address).searchParams.get("filename"),
        ),
        ["PAPER1"],
      );
    },
  ],
  [
    "a namesake by others is not the cited paper",
    async () => {
      const others = [
        { authors: "王五", year: 2015 },
        { authors: "", year: 2015 },
        { authors: "张三", year: 2018 },
        { authors: "张三", year: 2015, title: `${TITLE}综述` },
      ];
      const app = await open({ cnki: others });
      assert.deepEqual(await answers(app, cited()), []);
      assert.deepEqual(await add(app, cited()), []);
      assert.deepEqual(await openPage(app, cited()), []);
    },
  ],
  [
    "a namesake that an earlier version saved as the cited paper is forgotten",
    async () => {
      const save = (app, authors, year, abstract) =>
        app.saved.keepAnswers(cited(), [
          {
            ...cited({ authors, year, text: undefined }),
            ...{ source: "cnki", abstract, citationCount: 9 },
          },
        ]);
      const app = await open({ cnki: NAMESAKES });
      await save(app, ["王五"], "2014", "另一篇的摘要。");
      const { info } = await look(app);
      assert.deepEqual(plain(info.authors), ["张三", "李四"]);
      assert.equal(info.citationCount, 3);
      assert.equal(info.abstract, undefined);

      const right = await open({ cnki: NAMESAKES });
      await save(right, ["张三", "李四"], "2015", "这一篇的摘要。");
      assert.equal((await look(right)).info.abstract, "这一篇的摘要。");
      assert.equal(right.http.calls.length, 0, "and the right one is kept");
    },
  ],
  [
    "the year of a printed issue may be one off, and the nearest one wins",
    async () => {
      const cnki = [
        { authors: "张三", year: 2016, venue: "later" },
        { authors: "张三", year: 2015, venue: "same" },
      ];
      const venueFor = async (papers, ref) =>
        (await answers(await open({ cnki: papers }), ref))[0]?.primaryVenue;
      assert.equal(await venueFor(cnki, cited()), "same");
      assert.equal(await venueFor(cnki.slice(0, 1), cited()), "later");
      assert.equal(await venueFor(cnki, cited({ year: undefined })), "later");
      // Some lists put the family name last.
      assert.equal(await venueFor(cnki, cited({ authors: ["三 张"] })), "same");
    },
  ],
  [
    "without a Chinese name the year has to single a paper out",
    async () => {
      for (const authors of [[], ["Zhang San"]]) {
        const ref = cited({ authors });
        const one = await answers(await open({ cnki: NAMESAKES }), ref);
        assert.deepEqual(authorsOf(one), ["张三 李四"]);
        const two = [...NAMESAKES, { authors: "赵六", year: 2015 }];
        assert.deepEqual(await answers(await open({ cnki: two }), ref), []);
        const undated = { ...ref, year: undefined };
        const app = await open({ cnki: NAMESAKES });
        assert.deepEqual(await answers(app, undated), []);
        // No answer could fit, so nobody is asked.
        assert.deepEqual(app.http.hosts(), []);
      }
    },
  ],
  [
    "a DOI that Crossref guessed for a Chinese entry is not believed",
    async () => {
      const guess = { DOI: "10.1000/guess", "doi-asserted-by": "crossref" };
      const reference = [
        { key: "1", unstructured: SHORT, ...guess },
        { key: "2", "article-title": "教育公平研究", author: "张三", ...guess },
        { key: "3", unstructured: `${SHORT} DOI: 10.1000/printed`, ...guess },
        {
          key: "4",
          unstructured: SHORT,
          ...guess,
          "doi-asserted-by": "publisher",
        },
        { key: "5", "article-title": "Equity in education", ...guess },
        // Nobody can tell its parts apart.
        { key: "6", unstructured: "[1] 国务院. 教育意见[Z]. 2015.", ...guess },
      ];
      const app = await open({
        rest: () => ({
          status: 200,
          response: { message: { DOI: "10.1000/host", reference } },
        }),
      });
      const { crossref } = app.registry.sources;
      const refs = await crossref.getReferences({ DOI: "10.1000/host" });
      assert.deepEqual(
        plain(refs).map(({ identifiers, url }) => [identifiers.DOI, url]),
        [
          [undefined, undefined],
          [undefined, undefined],
          ["10.1000/printed", "https://doi.org/10.1000%2Fprinted"],
          ["10.1000/guess", "https://doi.org/10.1000%2Fguess"],
          ["10.1000/guess", "https://doi.org/10.1000%2Fguess"],
          [undefined, undefined],
        ],
      );
    },
  ],
  [
    "a Chinese paper is found by its title if nobody knows its DOI",
    async () => {
      const app = await open({ cnki: NAMESAKES });
      const ref = cited({ identifiers: { DOI: "10.13000/j.cnki.unknown" } });
      assert.deepEqual(authorsOf(await answers(app, ref)), ["张三 李四"]);
      const hosts = app.http.hosts();
      assert.equal(hosts[0], "api.openalex.org");
      assert.equal(hosts.at(-1), CNKI[0]);
      // The card keeps what CNKI says, though that names no DOI.
      const { info } = await look(await open({ cnki: NAMESAKES }), ref);
      assert.equal(info.citationCount, 3);
      assert.equal(info.identifiers.DOI, ref.identifiers.DOI);
      // Nobody searches there for the others.
      const other = { ...ref, title: "Equity in education", text: undefined };
      const english = await open();
      await answers(english, other);
      assert.ok(!english.http.hosts().some((host) => /cn/.test(host)));
    },
  ],
];

await runAll(tests);
