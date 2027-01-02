import assert from "node:assert/strict";
import { ASKS, CITING, pane, PAPERS, runPanes, until } from "./lib/pane.mjs";

/**
 * The side pane: who cites a paper, what else is worth reading, what the
 * place says while there is nothing to see, and that nothing of it is left
 * when Refs is switched off.
 */
const titles = (papers) => papers.map(({ title }) => title);
const MOST_CITED = titles(CITING);
const NEWEST = titles([...CITING].sort((a, b) => b.year - a.year));

const papers = [
  ...PAPERS.map((paper) =>
    paper.doi === "10.1000/host" ? { ...paper, cited: CITING.length } : paper,
  ),
  {
    doi: "10.1000/third",
    title: "A third paper that others cite",
    authors: ["Tia Third"],
    year: 2011,
    cited: 5,
    references: ["10.1000/r1"],
    citedBy: CITING.slice(0, 5).map(({ doi }) => doi),
  },
];

/** The pane with the references of the host on screen. */
async function loaded(options) {
  const app = await pane({ papers, ...options });
  await app.side.show(app.host);
  await until(() => app.rows().length === 3 && !app.busy(), "the references");
  return app;
}

const silence = (app) => {
  for (const name of ["crossref", "openalex", "semanticscholar"])
    app.down.add(name);
};

await runPanes([
  [
    "who cites the paper is asked once its list is open, and page by page",
    async () => {
      const app = await loaded();
      assert.equal(app.asks(ASKS.citations), 0);
      app.waiting.hold = (url) => ASKS.citations.test(url);
      app.turn(1);
      assert.deepEqual(app.tabs(), ["参考文献 3", "施引文献 60*", "推荐文献"]);
      assert.deepEqual(app.rows(), []);
      assert.deepEqual(app.blank(), ["正在查询施引文献"]);
      assert.equal(app.section.status.refresh.disabled, true);
      await until(() => app.held.length === 1);
      app.release();
      await until(() => app.rows().length === 25);
      assert.deepEqual(app.rows(), MOST_CITED.slice(0, 25));
      assert.ok(app.list().classList.contains("is-unnumbered"));
      assert.deepEqual(app.foot(), ["已显示 25 / 60", "再显示 25 篇"]);
      const [first] = app.rowsOf();
      app.step();
      await until(() => app.rows().length === 50);
      assert.equal(app.rowsOf()[0], first, "the rows above stay");
      assert.deepEqual(app.foot(), ["已显示 50 / 60", "再显示 10 篇"]);
      app.step();
      await until(() => app.rows().length === 60);
      assert.deepEqual(app.rows(), MOST_CITED);
      assert.deepEqual(app.foot(), ["共 60 篇"]);
      // There and back again: everybody was asked already.
      const before = app.asked.requests.length;
      app.turn(0);
      assert.equal(app.rows().length, 3);
      app.turn(1);
      assert.equal(app.rows().length, 60);
      await app.side.show(app.other);
      await app.side.show(app.host);
      assert.deepEqual(app.rows(), MOST_CITED);
      assert.deepEqual(app.foot(), ["共 60 篇"]);
      await app.settle(400);
      // Only the other paper was new.
      assert.equal(app.asks(/cites:W1&/), 3);
      assert.equal(app.asked.requests.length - before, app.asks(/other|W2/));
    },
  ],
  [
    "the source sorts, narrows and searches all of them",
    async () => {
      const app = await loaded();
      app.turn(1);
      await until(() => app.rows().length === 25);
      app.sort();
      assert.deepEqual(app.menu(), [
        "按被引次数从多到少",
        "按年份从新到旧",
        "-",
        "只看未在文库的",
        "只看已在文库的",
        "只看综述",
      ]);
      app.pick("按年份从新到旧");
      await until(() => app.rows()[0] === NEWEST[0]);
      assert.deepEqual(app.rows(), NEWEST.slice(0, 25));
      app.sort();
      app.pick("只看综述");
      await until(() => app.rows().length === 3);
      assert.deepEqual(app.foot(), ["共 3 篇"]);
      assert.equal(app.tabs()[1], "施引文献 60*", "of how many stays");
      const sort = app.part('[aria-haspopup="menu"]');
      assert.equal(sort.getAttribute("aria-pressed"), "true");
      app.press("/", {}, app.list());
      assert.equal(app.field().placeholder, "在全部 60 篇里搜索");
      const before = app.asks(ASKS.citations);
      for (const words of ["p", "pa", "paper 4"]) app.type(words);
      await until(() => app.rows().length === 1);
      assert.deepEqual(app.rows(), ["Citing paper 40"]);
      assert.equal(app.asks(ASKS.citations), before + 1, "asked once");
      app.type("nothing");
      await until(() => !app.rows().length && app.blank().length === 3);
      assert.deepEqual(app.blank(), [
        "没有匹配的文献",
        "施引文献中没有找到“nothing”。",
        "清除筛选",
      ]);
      app.step();
      await until(() => app.rows().length === 25);
      assert.deepEqual(app.rows(), NEWEST.slice(0, 25), "still newest first");
      assert.equal(app.field().value, "");
      // Another paper comes: the order counts for it, too.
      const third = app.paper({
        title: "A third paper that others cite",
        DOI: "10.1000/third",
      });
      await app.side.show(third);
      await until(() => app.rows().length === 5);
      assert.deepEqual(app.rows(), titles(CITING.slice(0, 5)).reverse());
      assert.deepEqual(app.foot(), ["共 5 篇"]);
      assert.equal(app.tabs()[1], "施引文献 5*");
    },
  ],
  [
    "no answer is not the same as nobody, and can be asked for again",
    async () => {
      const app = await loaded();
      silence(app);
      app.turn(1);
      await until(() => app.blank().length === 3);
      assert.deepEqual(app.blank(), [
        "连接失败，暂时无法查询施引文献",
        "请检查网络后重试。",
        "重试",
      ]);
      app.down.clear();
      app.step();
      await until(() => app.rows().length === 25);
      silence(app);
      app.step();
      await until(() => app.notices().length === 1);
      assert.deepEqual(app.notices(), ["连接失败，其余结果尚未载入重试"]);
      assert.equal(app.rows().length, 25);
      assert.deepEqual(app.foot(), ["已显示 25 / 60", "重试"]);
      app.down.clear();
      app.click(app.part(".refs-notice button"));
      await until(() => app.rows().length === 50);
      assert.deepEqual(app.notices(), []);
    },
  ],
  [
    "a warning that was put away stays away until something else goes wrong",
    async () => {
      const WARNING = ["部分在线来源未响应，先显示已有结果重试"];
      const app = await loaded();
      const fails = async () => {
        silence(app);
        app.section.press("refresh");
        await until(() => app.busy());
        await until(() => app.notices().length === 1 && !app.busy());
        assert.deepEqual(app.notices(), WARNING);
      };
      await fails();
      // Nobody put it away: it waits for the user to come back.
      app.turn(1);
      assert.deepEqual(app.notices(), []);
      app.turn(0);
      assert.deepEqual(app.notices(), WARNING);
      app.click(app.part('.refs-notice [aria-label="关闭"]'));
      assert.deepEqual(app.notices(), []);
      for (const again of [1, 2]) {
        app.sort();
        app.pick("只看未在文库的");
        assert.deepEqual(app.notices(), [], `drawn again, ${again}`);
      }
      app.turn(1);
      app.turn(0);
      assert.deepEqual(app.notices(), [], "another list and back");
      await app.side.show(app.other);
      await app.side.show(app.host);
      assert.deepEqual(app.notices(), [], "another paper and back");
      // The same once more, because the user asked again: that is news.
      await fails();
    },
  ],
  [
    "a zero is only shown where someone counted",
    async () => {
      const app = await loaded();
      app.turn(1);
      await until(() => app.rows().length === 25);
      await app.side.show(app.other);
      await until(() => app.blank().length === 2);
      assert.deepEqual(app.blank(), [
        "未查到施引文献",
        "以 OpenAlex 的收录为准。",
      ]);
      assert.equal(app.tabs()[1], "施引文献 0*");
      assert.deepEqual(app.foot(), []);
      const before = app.asks(ASKS.citations);
      app.turn(0);
      app.turn(1);
      await app.settle(400);
      assert.equal(app.asks(ASKS.citations), before);
      // Nobody could be asked about this one.
      silence(app);
      const third = app.paper({ title: "Third", DOI: "10.1000/third" });
      await app.side.show(third);
      await until(() => app.blank().length === 3);
      assert.deepEqual(app.tabs(), ["参考文献", "施引文献*", "推荐文献"]);
      assert.equal(app.summary(), "");
    },
  ],
  [
    "recommendations are only looked for while they can be seen",
    async () => {
      const app = await loaded();
      app.waiting.hold = (url) => ASKS.related.test(url);
      app.turn(2);
      assert.deepEqual(app.tabs(), ["参考文献 3", "施引文献 60", "推荐文献*"]);
      assert.deepEqual(app.blank(), ["正在获取推荐文献"]);
      await until(() => app.held.length === 2, "both sources");
      // The section is closed before they answer.
      await app.section.toggle(false);
      app.release();
      await app.settle(100);
      assert.deepEqual(app.rows(), []);
      const before = app.asked.requests.length;
      await app.side.show(app.other);
      await app.settle(400);
      assert.equal(app.asked.requests.length, before, "nobody is looking");
      await app.side.show(app.host);
      await app.section.toggle(true);
      await until(() => app.rows().length === 2 && !app.busy());
      assert.deepEqual(app.rows().toSorted(), [
        "Something else worth reading",
        "Something older worth reading",
      ]);
      assert.deepEqual(app.tabs(), ["参考文献 3", "施引文献 60", "推荐文献*"]);
      assert.deepEqual(app.foot(), ["Semantic Scholar + OpenAlex"]);
      app.more();
      assert.ok(app.menu().includes("重新获取推荐文献"));
      assert.ok(!app.menu().includes("从 PDF 当前页向前读取"));
      app.sort();
      assert.equal(app.menu()[0], "默认顺序");
      app.pick("按年份从新到旧");
      assert.equal(app.rows()[0], "Something else worth reading");
    },
  ],
  [
    "recommendations stop when another list is opened, and go on afterwards",
    async () => {
      const app = await loaded();
      app.waiting.hold = (url) => ASKS.related.test(url);
      app.turn(2);
      await until(() => app.held.length === 2);
      app.turn(0);
      app.release();
      await app.settle(100);
      const list = app.related.relatedOf(app.subject.itemSubject(app.host));
      assert.equal(list.refs.length, 0);
      assert.equal(list.loading, false);
      app.turn(2);
      await until(() => app.rows().length === 2 && !app.busy());
      // Another side pane that shows them keeps them coming.
      const reader = app.open();
      app.waiting.hold = (url) => ASKS.related.test(url);
      app.section.press("refresh");
      await until(() => app.held.length > 0);
      await reader.side.show(app.host);
      reader.turn(2);
      app.side.destroy();
      app.release();
      await until(() => !reader.busy());
      assert.equal(reader.rows().length, 2);
    },
  ],
  [
    "a source that does not recommend anything is told from one that is silent",
    async () => {
      const app = await loaded();
      app.down.add("semanticscholar");
      app.turn(2);
      await until(() => app.rows().length === 2 && !app.busy());
      assert.deepEqual(app.foot(), ["Semantic Scholar 未响应", "重试"]);
      app.down.clear();
      const before = app.asks(ASKS.related);
      app.step();
      await until(() => app.asks(ASKS.related) > before && !app.busy());
      assert.deepEqual(app.foot(), ["Semantic Scholar + OpenAlex"]);
      await app.side.show(app.other);
      await until(() => app.blank()[0] === "没有推荐文献");
      assert.deepEqual(app.blank(), ["没有推荐文献"]);
      silence(app);
      const third = app.paper({ title: "Third", DOI: "10.1000/third" });
      await app.side.show(third);
      await until(() => app.blank().length === 3);
      assert.deepEqual(app.blank(), [
        "连接失败，暂时无法获取推荐文献",
        "请检查网络后重试。",
        "重试",
      ]);
    },
  ],
  [
    "what the user linked in Zotero comes before what is recommended",
    async () => {
      const app = await loaded();
      const own = app.paper({ title: "Linked by hand", date: "1999" });
      app.relate(app.host, own);
      app.turn(2);
      await until(() => app.rows().length === 5);
      assert.deepEqual(app.rows().slice(0, 3), [
        "# 已关联",
        "Linked by hand",
        "# 推荐文献",
      ]);
      await until(() =>
        app.rowsOf()[0].querySelector('[data-act="slot"].is-held'),
      );
    },
  ],
  [
    "a paper without an identifier gets one field to fill in",
    async () => {
      const app = await pane({ papers });
      const bare = app.paper({ title: "Nobody knows me" }, { pdf: false });
      await app.side.show(bare);
      await until(() => app.blank().length === 3);
      assert.deepEqual(app.blank(), [
        "暂时无法查询参考文献",
        "请填写 DOI、PMID 或 arXiv 编号，或添加 PDF。",
        "填写 DOI",
      ]);
      app.step();
      assert.equal(app.side.element.scrolledTo, "info");
      assert.equal(app.document.activeElement, app.side.field);
      app.turn(1);
      assert.deepEqual(app.blank(), [
        "这篇文献没有 DOI，无法查询施引文献",
        "填写 DOI、PMID 或 arXiv 编号后即可查询。",
        "填写 DOI",
      ]);
      app.turn(2);
      assert.equal(app.blank()[0], "这篇文献没有 DOI，无法获取推荐文献");
      await app.settle(400);
      assert.equal(app.asked.requests.length, 0);
      // Filled in, every list is loaded as for any other paper.
      app.turn(0);
      bare.fields.DOI = "10.1000/host";
      await app.side.show(app.other);
      await app.side.show(bare);
      await until(() => app.rows().length === 3);
    },
  ],
  [
    "a PDF that is not open is offered to be read, or to be opened",
    async () => {
      const app = await pane({ papers });
      const bare = app.paper({ title: "Nobody knows me" });
      await app.side.show(bare);
      await until(() => app.blank().length === 3);
      assert.deepEqual(app.blank(), [
        "暂时无法查询参考文献",
        "可以直接从 PDF 读取，无需打开。",
        "读取 PDF",
      ]);
      const main = app.part("[data-key=step]");
      assert.ok(main.classList.contains("is-main"));
      // It could not be read that way.
      const list = app.listOf(bare);
      list.needsOpening = true;
      app.lists.tell(list, "status");
      assert.deepEqual(app.blank(), [
        "暂时无法查询参考文献",
        "打开 PDF 后可以从原文读取。",
        "打开 PDF",
      ]);
      app.step();
      await until(() => app.asked.opened.length === 1);
      assert.equal(app.asked.opened[0].id, bare.getAttachments()[0]);
    },
  ],
  [
    "a list nobody has online says so",
    async () => {
      const app = await pane({ papers });
      const lone = app.paper(
        { title: "Something older", DOI: "10.1000/x2" },
        { pdf: false },
      );
      await app.side.show(lone);
      await until(() => app.blank().length === 3);
      assert.deepEqual(app.blank(), [
        "在线来源没有这篇文献的参考文献",
        "添加 PDF 后可以从原文读取。",
        "重试",
      ]);
      silence(app);
      app.step();
      await until(() => app.blank()[0] === "无法连接在线来源");
      assert.deepEqual(app.blank().slice(1), ["请检查网络后重试。", "重试"]);
      // Not asked by itself again, but as soon as the user wants it.
      app.down.clear();
      app.step();
      await until(() => app.blank()[0] === "在线来源没有这篇文献的参考文献");
    },
  ],
  [
    "only papers have the section",
    async () => {
      const app = await pane({ papers });
      const pdf = app.items.get(app.host.getAttachments()[0]);
      await app.side.show(pdf);
      assert.equal(app.section.box.hidden, true);
      await app.side.show(app.host);
      assert.equal(app.section.box.hidden, false);
      await until(() => app.rows().length === 3);
    },
  ],
  [
    "nothing is asked by itself when the user does not want that",
    async () => {
      const app = await pane({
        papers,
        prefs: { "extensions.zotero.refs.autoRefresh": false },
      });
      await app.side.show(app.host);
      await until(() => app.blank().length === 3);
      assert.deepEqual(app.blank(), [
        "尚未读取参考文献",
        "先读取 PDF，再查询在线来源。",
        "立即读取",
      ]);
      await app.settle(400);
      assert.equal(app.asked.requests.length, 0);
    },
  ],
  [
    "nothing is left when Refs is switched off, and it can come back",
    async () => {
      const app = await loaded();
      const reader = app.open();
      await reader.side.show(app.host);
      app.click(app.rowsOf()[0]);
      assert.ok(app.card());
      app.more();
      assert.ok(app.document.getElementById("refs-menu"));
      app.waiting.hold = (url) => ASKS.citations.test(url);
      reader.turn(1);
      await until(() => app.held.length === 1);
      const refs = app.window.Zotero.Refs;
      await app.plugin.default.onShutdown();
      app.release();
      await app.settle(50);
      const left = [...app.document.querySelectorAll("*")].filter((element) =>
        /\brefs-/.test(`${element.className} ${element.id}`),
      );
      assert.deepEqual(
        left.map((element) => element.outerHTML.slice(0, 80)),
        [],
      );
      assert.equal(app.side.sections.length, 0);
      assert.equal(app.observers.size, 0);
      assert.equal(app.menus.size, 0);
      assert.equal(refs?.api, undefined);
      // The next copy finds what the last one has saved.
      const before = app.asks(ASKS.references);
      const next = app.load();
      app.addon.data.alive = true;
      await next.plugin.default.onStartup();
      const again = app.open();
      await again.side.show(app.host);
      await until(() => again.rows().length === 3);
      assert.equal(app.asks(ASKS.references), before);
      assert.equal(again.summary(), "参考文献 3");
      await until(() => again.summary() === "参考文献 3 · 施引文献 60");
      await next.plugin.default.onShutdown();
    },
  ],
]);
