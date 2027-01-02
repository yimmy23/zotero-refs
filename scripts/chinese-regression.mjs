import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { URL, URLSearchParams } from "node:url";
import { runAll, screen } from "./lib/screen.mjs";

/**
 * Chinese papers, most of which have no DOI: who is asked about them, and
 * which of several papers with one title is the cited one. The papers are
 * made up; their records have the form of CNKI and NCPSSD. No network.
 */
const MODULES = {
  abstract: "ui/abstractView",
  actions: "ui/actions",
  importer: "core/importer",
  info: "model/paperInfo",
  keys: "core/workKeys",
  library: "core/libmatch",
  limits: "kit/limits",
  popup: "core/popupMetadata",
  references: "model/references",
  registry: "sources/index",
  saved: "model/answers",
  printed: "core/text",
  subject: "core/subject",
  words: "ui/paperText",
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
      (
        { title = TITLE, authors, venue = "", year, cited = "", db = "CJFD" },
        at,
      ) =>
        `<tr><td class="name"><a class="fz14" href="/paper?v=${at}">${title}</a></td>
         <td class="author">${authors}</td><td class="source">${venue}</td>
         <td class="date">${year}-06-01</td><td class="quote">${cited}</td>
         <td class="operat"><a data-dbname="${db}" data-filename="PAPER${at}"></a></td></tr>`,
    )
    .join("")}</tbody></table>`;

const ABSTRACT =
  "本文以2003—2013年的省级数据为样本，讨论了教育公平与高等教育资源配置的关系（P<0.05）。";

/** One record of NCPSSD with what Refs reads and some of the rest. */
const record = (more = {}) => ({
  id: "JYYJ2015012012",
  title: TITLE,
  ik_title: `<font color='red'><b>${TITLE}</b></font>`,
  creator: "张三[1,2];李四[2]",
  creator_auto: ["张三[1,2];李四[2]", "ZHANG San;LI Si"],
  cbw_name: "某某大学学报：教育科学版",
  issn: "1000-0000",
  years: "2015",
  vol: "036",
  num: "12",
  beginpage: "101",
  endpage: "108",
  remark: ABSTRACT,
  type: "中文期刊文章",
  tab_name: "journalArticle",
  doi: "10.13000/j.cnki.made.up",
  pdfurl: null,
  ...more,
});

const PAGE =
  "https://www.ncpssd.cn/Literature/articleinfo?id=JYYJ2015012012&type=journalArticle&typename=%E4%B8%AD%E6%96%87%E6%9C%9F%E5%88%8A%E6%96%87%E7%AB%A0";

const found = (...rows) => ({
  result: true,
  code: 200,
  succee: true,
  data: { total: rows.length, pages: 1, currentPage: 0, rows },
});

/**
 * The web. `cnki`: the papers on its result page, or the status with which it
 * refuses, or a function that says so for a host; without either it answers
 * with a captcha, as it likes to. `verify`: that page in another form, or the
 * whole answer. `ncpssd`:
 * its whole answer. `rest`: all other addresses, which know nothing unless a
 * test says so.
 */
function web({
  cnki: known,
  ncpssd = found(),
  abstract,
  rest,
  verify = "<title>captcha</title>",
} = {}) {
  const calls = [];
  const http = async (address, settings = {}) => {
    const url = new URL(address);
    calls.push({ host: url.hostname, address, settings });
    if (url.hostname === "www.ncpssd.cn")
      return typeof ncpssd === "function"
        ? ncpssd()
        : { status: 200, response: ncpssd };
    if (!url.hostname.endsWith(".cnki.net"))
      return (await rest?.(url)) ?? { status: 404 };
    const cnki = typeof known === "function" ? known(url.hostname) : known;
    if (typeof cnki === "number") return { status: cnki };
    const answer = !/brief/i.test(url.pathname)
      ? abstract && `<div id="ChDivSummary">${abstract}</div>`
      : cnki && resultPage(cnki);
    if (!answer && settings.responseType === "document")
      return { status: 200, response: { title: "captcha" } };
    if (!answer && typeof verify === "object") return verify;
    return { status: 200, response: answer || verify };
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
const NCPSSD = "www.ncpssd.cn";

const tests = [
  [
    "an entry that is mostly numbers is looked up as the Chinese paper it is",
    async () => {
      const app = await open();
      const ref = app.printed.refTextToInfo(SHORT);
      assert.equal(ref.title, "教育公平研究");
      await answers(app, ref);
      assert.deepEqual(app.http.hosts(), [...CNKI, NCPSSD]);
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
        [...CNKI, NCPSSD],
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
      const ncpssd = found(
        ...others.map(({ authors: creator, year: years, title = TITLE }) =>
          record({ creator, years: `${years}`, title }),
        ),
      );
      const app = await open({ cnki: others, ncpssd });
      assert.deepEqual(await answers(app, cited()), []);
      assert.equal(app.http.asked(NCPSSD).length, 1);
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
      // Nothing says which of two other years the citation means.
      const undated = cited({ year: undefined });
      assert.equal(await venueFor(cnki, undated), undefined);
      const between = [2018, 2020].map((year) => ({ authors: "张三", year }));
      const cited2019 = cited({ year: "2019" });
      const none = await answers(await open({ cnki: between }), cited2019);
      assert.deepEqual(none, []);
      // One paper, or one that is listed twice.
      assert.equal(await venueFor(cnki.slice(0, 1), undated), "later");
      const twice = [cnki[0], cnki[0]];
      assert.equal(await venueFor(twice, undated), "later");
      assert.equal(await venueFor(twice, cited()), "later");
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
      const app = await open({ cnki: NAMESAKES, ncpssd: found(record()) });
      const ref = cited({ identifiers: { DOI: "10.13000/j.cnki.unknown" } });
      assert.deepEqual(authorsOf(await answers(app, ref)), [
        "张三 李四",
        "张三 李四",
      ]);
      const hosts = app.http.hosts();
      assert.equal(hosts[0], "api.openalex.org");
      assert.deepEqual(hosts.slice(-2), [CNKI[0], NCPSSD]);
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
  [
    "NCPSSD is asked once, in its own words and as nobody in particular",
    async () => {
      const app = await open({ ncpssd: () => ({ status: 503 }) });
      const title = `“双减”与"教育\\公平"的关系研究（2020年）`;
      await answers(app, cited({ title }));
      const calls = app.http.asked(NCPSSD);
      assert.equal(calls.length, 1, "and not again when it is out of order");
      const [{ address, settings }] = calls;
      assert.equal(address, "https://www.ncpssd.cn/searchHandler/search");
      assert.deepEqual(Object.fromEntries(new URLSearchParams(settings.body)), {
        search: `(IKTE="“双减”与 教育 公平 的关系研究（2020年）")`,
        pageNum: "1",
        pageSize: "10",
        sType: "0",
      });
      assert.equal(settings.credentials, undefined);
      assert.deepEqual(Object.keys(settings.headers), ["Content-Type"]);
      const { atOnce, every } = app.limits.limitOf(address);
      assert.deepEqual([atOnce, every], [1, 1000]);
    },
  ],
  [
    "a record of NCPSSD becomes a paper with everything it says",
    async () => {
      const read = async (more) =>
        (
          await answers(await open({ ncpssd: found(record(more)) }), cited())
        )[0];
      assert.deepEqual(await read(), {
        source: "ncpssd",
        type: "journalArticle",
        // One of ten was never registered, and nobody else knows the others.
        identifiers: {},
        url: PAGE,
        title: TITLE,
        authors: ["张三", "李四"],
        primaryVenue: "某某大学学报(教育科学版)",
        issn: "1000-0000",
        year: "2015",
        volume: "36",
        issue: "12",
        pages: "101-108",
        abstract: ABSTRACT,
      });
      const bare = await read({
        creator: "张三 李四",
        cbw_name: "课程．教材．教法",
        issn: null,
        vol: "000",
        num: "Z2",
        endpage: null,
        remark: null,
      });
      assert.deepEqual(bare.authors, ["张三", "李四"]);
      assert.equal(bare.primaryVenue, "课程·教材·教法");
      assert.deepEqual(
        [bare.volume, bare.issue, bare.pages, bare.abstract, bare.issn],
        [undefined, "Z2", "101", undefined, undefined],
      );
      const short = await read({
        creator: "张三[1];John Smith[2]",
        beginpage: "29",
        endpage: "29",
      });
      assert.deepEqual(short.authors, ["张三", "John Smith"]);
      assert.equal(short.pages, "29");
      // One of its records has "杨 静 杨静" for one person.
      const spaced = await read({ creator: "张 三 张三 李小四" });
      assert.deepEqual(spaced.authors, ["张三", "李小四"]);
      assert.deepEqual((await read({ creator: "张 三;李 四" })).authors, [
        "张三",
        "李四",
      ]);
    },
  ],
  [
    "whatever else NCPSSD sends is no paper and no error",
    async () => {
      for (const ncpssd of [
        null,
        {},
        [],
        "<html>维护中</html>",
        { code: 500, data: null },
        { data: { rows: {} } },
        found(null, 7, "x", {}, { title: TITLE }),
        found(record({ type: "学位论文" })),
        found(record({ id: "1&type=x#" })),
        found(record({ id: undefined })),
        found(record({ title: { text: TITLE } })),
      ]) {
        const app = await open({ ncpssd });
        assert.deepEqual(await answers(app, cited()), []);
        assert.equal(app.http.asked(NCPSSD).length, 1);
      }
    },
  ],
  [
    "the card asks NCPSSD for what CNKI left out, and says so",
    async () => {
      const cnki = NAMESAKES.slice(1, 2);
      const card = async (options) => {
        const app = await open({ ncpssd: found(record()), ...options });
        const { info, abstractSource } = await look(app);
        return {
          info: plain(info),
          from: abstractSource && app.words.sourceName(abstractSource),
          asked: app.http.asked(NCPSSD).length,
        };
      };
      // A captcha in place of the page that has the abstract.
      const both = await card({ cnki });
      assert.equal(both.info.abstract, ABSTRACT);
      assert.equal(both.from, "国家哲学社会科学文献中心");
      assert.equal(both.asked, 1);
      assert.equal(both.info.citationCount, 3);
      assert.equal(both.info.primaryVenue, "教育研究");
      assert.equal(both.info.url, "https://kns.cnki.net/paper?v=0");

      const alone = await card({});
      assert.equal(alone.info.abstract, ABSTRACT);
      assert.equal(alone.info.url, PAGE);

      const enough = await card({ cnki, abstract: "摘要来自知网。" });
      assert.equal(enough.info.abstract, "摘要来自知网。");
      assert.equal(enough.asked, 0);

      // Many papers have no number there, and NCPSSD has none of anybody.
      const uncounted = { ...cnki[0], cited: "" };
      const described = { cnki: [uncounted], abstract: "摘要来自知网。" };
      const uncited = await card(described);
      assert.equal(uncited.info.citationCount, undefined);
      assert.equal(uncited.asked, 0);

      // Its Chinese record comes before what others made of it.
      const { popup } = await open();
      const info = (source, authors) => ({
        kind: "remote",
        info: { ...cited({ authors }), source, abstract: source },
      });
      const merged = popup.mergePopupMetadata(cited({ authors: [] }), [
        info("openalex", ["Zhang San"]),
        info("ncpssd", ["张三"]),
      ]);
      assert.equal(merged.abstractSource, "ncpssd");
      assert.deepEqual(plain(merged.info.authors), ["张三"]);
    },
  ],
  [
    "the library gets volume, issue and pages where CNKI can't be read",
    async () => {
      const app = await open({ cnki: NAMESAKES, ncpssd: found(record()) });
      const [item, ...more] = await add(app, cited());
      assert.deepEqual(more, []);
      assert.deepEqual(plain(item.fields), {
        title: TITLE,
        date: "2015",
        publicationTitle: "某某大学学报(教育科学版)",
        volume: "36",
        issue: "12",
        pages: "101-108",
        abstractNote: ABSTRACT,
        url: PAGE,
      });
      assert.deepEqual(
        plain(item.creators).map(({ lastName }) => lastName),
        ["张三", "李四"],
      );
    },
  ],
  [
    "a whole list is added without NCPSSD, which forbids reading in bulk",
    async () => {
      const added = async (...refs) => {
        const app = await open({ ncpssd: found(record()) });
        const host = app.paper({ title: "Host" }, { pdf: false });
        const target = { libraryID: 1, host };
        const { added } = await app.importer.importPapers(target, refs);
        return [added.length, app.http.asked(NCPSSD).length];
      };
      assert.deepEqual(await added(cited()), [1, 1]);
      const other = cited({ title: `${TITLE}综述` });
      assert.deepEqual(await added(cited(), other), [0, 0]);

      const app = await open({ ncpssd: found(record()) });
      const host = app.paper({ title: "Host" }, { pdf: false });
      await app.importer.importAll(host, [cited()], undefined, () => {});
      assert.equal(app.http.asked(NCPSSD).length, 0);
    },
  ],
  [
    "the page at NCPSSD opens if CNKI has none",
    async () => {
      const app = await open({ ncpssd: found(record()) });
      assert.deepEqual(await openPage(app, cited()), [PAGE]);
    },
  ],
  [
    "a Japanese reference is not taken for a Chinese one",
    async () => {
      const title = "薄壁空洞で発見され気胸を合併した肺癌の1例";
      const unstructured = `市村秀夫, 遠藤勝幸. ${title}. 日呼外会誌. 1999; 13: 195-200.`;
      const DOI = "10.1000/japanese";
      const reference = [
        { key: "1", unstructured, DOI, "doi-asserted-by": "crossref" },
      ];
      const app = await open({
        rest: () => ({
          status: 200,
          response: { message: { DOI: "10.1000/host", reference } },
        }),
      });
      const [ref] = await app.registry.sources.crossref.getReferences({
        DOI: "10.1000/host",
      });
      assert.equal(ref.identifiers.DOI, DOI);

      // Without a DOI it is added as any other foreign paper is.
      const other = await open();
      const printed = { title, text: unstructured, authors: ["市村秀夫"] };
      const plainly = { ...printed, year: "1999", identifiers: {} };
      await answers(other, plainly);
      assert.equal((await add(other, plainly)).length, 1);
      assert.ok(!other.http.hosts().some((host) => /cnki|ncpssd/.test(host)));

      // What depends on how much a character says or takes up stays.
      const { collapseText } = other.printed;
      assert.equal(collapseText(title), `${title.slice(0, 15)}…`);
      const short = { title: "肺癌の症例", authors: ["市村秀夫"], year: 1999 };
      assert.equal(other.keys.keysOf(short).length, 1);
    },
  ],
  [
    "an entry that prints another kind of document isn't sought among journals",
    async () => {
      const asked = async (mark) => {
        const app = await open({ cnki: [], ncpssd: found(record()) });
        const text = `张三. ${TITLE}${mark}. 北京: 某某出版社, 2015.`;
        await answers(app, cited({ text }));
        await openPage(app, cited({ text }));
        await add(app, cited({ text }));
        return app.http.asked(NCPSSD).length;
      };
      for (const kind of "M D N C S P R A G Z EB/OL DB/OL CP/DK M/OL".split(
        " ",
      ))
        assert.equal(await asked(`[${kind}]`), 0, kind);
      for (const mark of [
        "［M］",
        "【D】",
        "[ EB / OL ]",
        "［Ｍ］",
        "[M]//文集[C]",
      ])
        assert.equal(await asked(mark), 0, mark);
      for (const mark of ["[J]", "［J］", "[J/OL]", "", "[CT]影像", "[2]"])
        assert.equal(await asked(mark), 1, mark);
    },
  ],
  [
    "a paper of another kind in CNKI is not the cited book or thesis",
    async () => {
      const look = async (kind, db) => {
        const text = `张三. ${TITLE}${kind}. 北京, 2015.`;
        const app = await open({ cnki: [{ authors: "张三", year: 2015, db }] });
        const [info] = await answers(app, cited({ text }));
        const added = await add(app, cited({ text }));
        assert.equal(added.length, info ? 1 : 0);
        return info?.type;
      };
      for (const kind of ["[M]", "[D]", "[N]", "[R]", "[EB/OL]"])
        assert.equal(await look(kind, "CJFDLAST2015"), undefined, kind);
      assert.equal(await look("[J]", "CJFDLAST2015"), "journalArticle");
      assert.equal(await look("[J]", "CAPJLAST"), "journalArticle");
      assert.equal(await look("[J]", "CMFD2015"), undefined);
      assert.equal(await look("[D]", "CMFD2015"), "thesis");
      assert.equal(await look("[D]", "CDFDLAST2015"), "thesis");
      assert.equal(await look("[C]", "CPFD2015"), "conferencePaper");
      assert.equal(await look("[N]", "CCNDLAST2015"), "newspaperArticle");
      // Who doesn't say what it is isn't contradicted.
      assert.equal(await look("", "CMFD2015"), "thesis");
      assert.equal(await look("[M]", "WXYZ"), "journalArticle");
      assert.equal(await look("[M]", ""), "journalArticle");
    },
  ],
  [
    "a title is the same whether a colon or a dash stands before its subtitle",
    async () => {
      const [main, sub] = ["教育公平研究", "以某省为例"];
      const forms = ["：", ":", "——", "–", "-", "—", " —— ", "--"].map(
        (mark) => main + mark + sub,
      );
      const { titlesMatch } = (await open()).printed;
      for (const title of forms) {
        const app = await open({
          cnki: [{ authors: "张三", year: 2015, title: forms[0] }],
        });
        assert.equal((await answers(app, cited({ title }))).length, 1, title);
      }
      assert.ok(titlesMatch("ChatGPT——AI时代的教育", "ChatGPT：AI时代的教育"));
      // In these a hyphen or a minus says something.
      for (const [one, other] of [
        ["Non-small cell", "Nonsmall cell"],
        ["A trial -- results", "A trial: results"],
        ["A trial—results", "A trial: results"],
        ["CD4-的研究进展", "CD4的研究进展"],
        ["2003-2013年的教育", "20032013年的教育"],
        ["HER2-乳腺癌的治疗", "HER2+乳腺癌的治疗"],
      ])
        assert.ok(!titlesMatch(one, other), one);
      assert.ok(titlesMatch("2003——2013年的教育", "2003—2013年的教育"));
    },
  ],
  [
    "the name under which an answer is kept is the one it had before",
    async () => {
      const { keysOf } = (await open()).keys;
      for (const [title, name] of [
        ["教育公平研究——以某省为例", "教育公平研究以某省为例"],
        ["教育公平研究：以某省为例", "教育公平研究以某省为例"],
        ["2003—2013年的教育公平-研究", "20032013年的教育公平研究"],
        [
          "Non-small cell lung cancer -- a trial",
          "nonsmallcelllungcanceratrial",
        ],
      ])
        assert.deepEqual(
          plain(keysOf({ title, authors: ["张三"], year: 2015 })),
          [`title:2015:张三:${name}`],
        );
    },
  ],
  [
    "a short title without a Chinese author belongs to nobody",
    async () => {
      const ask = async (title, more) => {
        const ref = cited({ title, text: undefined, authors: [], ...more });
        const paper = { authors: "王五", year: 2015, title };
        const app = await open({ cnki: [paper] });
        const all = await answers(app, ref);
        return [all.length, app.http.calls.length > 0];
      };
      assert.deepEqual(await ask("十一个字的教育公平研究"), [0, false]);
      // Marks are no characters of a title.
      assert.deepEqual(await ask("“十一个字”的教育公平研究"), [0, false]);
      assert.deepEqual(await ask("十二个字长的教育公平研究"), [1, true]);
      const named = { authors: ["王五"] };
      assert.deepEqual(await ask("教育公平", named), [1, true]);
    },
  ],
  [
    "a captcha of CNKI is no answer, and CNKI is left alone for a while",
    async () => {
      for (const verify of [
        "<title>captcha</title>",
        "<html><head><title>\n安全验证</title></head></html>",
        '<script>location.href="/verify/home?captchaType=blockPuzzle"</script>',
        // what chn.oversea.cnki.net said on 2027-01-02
        {
          status: 403,
          response: JSON.stringify({
            code: -403,
            message:
              "https://oversea.cnki.net/verify/home?captchaType=blockPuzzle&ident=0",
          }),
        },
      ]) {
        let solved = false;
        const app = await open({
          cnki: () => (solved ? NAMESAKES : undefined),
          verify,
        });
        const count = () => app.http.calls.length;
        assert.deepEqual(await answers(app, cited()), []);
        assert.deepEqual(app.http.hosts(), [...CNKI, NCPSSD]);
        const before = count();
        const other = cited({ title: `${TITLE}综述` });
        assert.deepEqual(await answers(app, other), []);
        assert.equal(count(), before + 1, "only NCPSSD");

        // Later it is asked again, for the same paper as well.
        solved = true;
        const { now } = app.window.Date;
        app.window.Date.now = () => now() + 9 * 60_000;
        assert.deepEqual(await answers(app, cited()), []);
        app.window.Date.now = () => now() + 11 * 60_000;
        assert.equal((await answers(app, cited())).length, 1);
      }
    },
  ],
  [
    "nothing found in CNKI is no captcha",
    async () => {
      const verify = '<div class="no-content"><p>抱歉，暂无数据。</p></div>';
      const app = await open({ verify });
      await answers(app, cited());
      await answers(app, cited({ title: `${TITLE}综述` }));
      assert.equal(app.http.asked(CNKI[0]).length, 2);
    },
  ],
  [
    "where only one site of CNKI wants a captcha the other one is asked",
    async () => {
      const cnki = (host) => (host === CNKI[0] ? undefined : NAMESAKES);
      const app = await open({ cnki });
      assert.equal((await answers(app, cited())).length, 1);
      const more = cited({ title: `${TITLE}综述` });
      await answers(app, more);
      assert.equal(app.http.asked(CNKI[0]).length, 1);
    },
  ],
  [
    "of many papers only the first one runs into the captcha of CNKI",
    async () => {
      const refs = ["甲", "乙", "丙"].map((mark) =>
        cited({ title: `${TITLE}${mark}` }),
      );
      const app = await open();
      const host = app.paper({ title: "Host" }, { pdf: false });
      const target = { libraryID: 1, host };
      const { failed } = await app.importer.importPapers(target, refs);
      assert.equal(failed.length, 3);
      assert.deepEqual(app.http.hosts(), CNKI.slice(0, 1));
      assert.equal(app.http.calls.length, 1);
      const again = await open();
      const item = again.paper({ title: "Host" }, { pdf: false });
      await again.importer.importAll(item, refs, undefined, () => {});
      assert.equal(again.http.calls.length, 1);
    },
  ],
  [
    "the pages of CNKI are left alone, too, once one of many wants a captcha",
    async () => {
      const refs = ["甲", "乙", "丙"].map((mark) =>
        cited({ title: `${TITLE}${mark}` }),
      );
      const cnki = refs.map(({ title }) => ({
        ...{ title, authors: "张三", year: 2015 },
      }));
      const app = await open({ cnki });
      const host = app.paper({ title: "Host" }, { pdf: false });
      const target = { libraryID: 1, host };
      const { added } = await app.importer.importPapers(target, refs);
      assert.equal(added.length, 3);
      const pages = app.http.calls.filter(({ address }) =>
        address.includes("/paper?v="),
      );
      assert.equal(pages.length, 1);
    },
  ],
  [
    "who adds a paper hears of the captcha, and can try once more",
    async () => {
      let solved = false;
      const app = await open({ cnki: () => (solved ? NAMESAKES : undefined) });
      const shown = [];
      const notices = {
        show: (key, notice) => shown.push(notice),
        hide() {},
        inSight: () => true,
      };
      const host = app.paper({ title: "Host" }, { pdf: false });
      const list = {
        subject: app.subject.itemSubject(host),
        refs: [cited()],
        views: new Set(),
      };
      const place = { list, notices, current: () => true, point() {} };
      await app.actions.addPapers(place, list.refs);
      const last = () => shown.at(-1);
      assert.match(last().text, /知网要求验证/);
      const before = app.http.asked(CNKI[0]).length;
      await app.actions.addPapers(place, list.refs);
      assert.equal(app.http.asked(CNKI[0]).length, before, "not by itself");
      const retry = async () => {
        const count = shown.length;
        last().action.run();
        for (let turn = 0; turn < 200 && shown.length === count; turn++)
          await wait(10);
      };
      assert.equal(last().action.label, "重试");
      await retry();
      assert.match(last().text, /知网要求验证/);
      const asked = CNKI.map((host) => app.http.asked(host).length);
      assert.deepEqual(asked, [before + 1, 1], "one request");
      solved = true;
      await retry();
      assert.equal(last().kind, "done");

      await app.actions.addPapers(place, [cited({ title: "Equity" })]);
      assert.doesNotMatch(last().text, /知网/);
    },
  ],
  [
    "an empty list of references says that CNKI wants a captcha",
    async () => {
      const account = {
        "extensions.zotero.refs.CNKI.username": "someone",
        "extensions.zotero.refs.CNKI.password": "synthetic",
      };
      for (const [prefs, absence, asked] of [
        [account, "unverified", 2],
        [{}, "unknown", 0],
      ]) {
        const app = await open({ prefs });
        const fields = { title: TITLE, date: "2015" };
        const item = app.paper(fields, { pdf: false, authors: ["张三"] });
        const list = app.references.referencesOf(app.subject.itemSubject(item));
        const load = { useCache: false, fromCurrentPage: false };
        await app.references.loadReferences(list, load);
        assert.equal(list.absence, absence);
        assert.equal(app.http.calls.length, asked);
      }
    },
  ],
  [
    "a page or a card that CNKI's captcha keeps empty says so",
    async () => {
      const app = await open();
      const shown = [];
      const notices = {
        show: (key, { text }) => shown.push(text),
        hide() {},
        inSight: () => true,
      };
      await app.actions.openPage({ notices, current: () => true }, cited());
      assert.match(shown.at(-1), /未找到.+知网要求验证/);
      assert.equal((await look(app)).unverified, true);
      const known = await open({ cnki: NAMESAKES });
      assert.equal((await look(known)).unverified, false);

      const view = new app.abstract.AbstractView(app.document, () => {});
      const reason = "知网要求验证";
      view.use({ abstract: "", asking: false, reason });
      assert.equal(view.element.hidden, false);
      assert.equal(view.element.textContent.trim(), reason);
      view.use({ abstract: "", asking: false });
      assert.equal(view.element.hidden, true);
    },
  ],
  [
    "a paper that was created never counts as failed",
    async () => {
      const ref = cited({ identifiers: { DOI: "10.1000/printed" } });
      const app = await open({ ncpssd: found(record()) });
      const host = app.paper({ title: "Host" }, { pdf: false });
      const target = { libraryID: 1, host };
      // Another plugin completes what is new before Refs looks again.
      const { Items } = app.window.Zotero;
      const { get } = Items;
      Items.get = (id) => {
        const item = get(id);
        if (item && item !== host) item.fields.DOI = "10.1000/other";
        return item;
      };
      const before = app.items.size;
      const result = await app.importer.importPapers(target, [ref]);
      assert.equal(app.items.size, before + 1);
      assert.equal(result.failed.length, 0);
      assert.equal(result.added.length, 1);
    },
  ],
  [
    "an author in two fields is the same as in one",
    async () => {
      const title = "教育公平研究";
      const at = async (creators, authors = ["张三"]) => {
        const app = await open({
          cnki: [{ authors: "张三", year: 2015, title }],
        });
        const own = app.paper({ title, date: "2015" }, { pdf: false });
        own.creators = creators.map((creator) => ({
          ...{ creatorType: "author", ...creator },
        }));
        const ref = cited({ title, authors });
        return (await app.library.libraryIndex.match(ref, 1)) === own;
      };
      assert.ok(await at([{ lastName: "张三", fieldMode: 1 }]));
      assert.ok(await at([{ name: "张三" }]));
      assert.ok(await at([{ lastName: "张", firstName: "三" }]));
      assert.ok(await at([{ lastName: "张", firstName: "三" }], ["三 张"]));
      assert.ok(!(await at([{ lastName: "张", firstName: "四" }])));
      assert.ok(
        await at([{ lastName: "Smith", firstName: "Ann" }], ["Smith A"]),
      );
      assert.ok(
        !(await at([{ lastName: "Thims", firstName: "A" }], ["Smith A"])),
      );
    },
  ],
  [
    "both sites of CNKI are asked for one thing at a time",
    async () => {
      const { limits } = await open();
      for (const host of CNKI)
        assert.equal(limits.limitOf(`https://${host}/x`).atOnce, 1);
    },
  ],
];

await runAll(tests);
