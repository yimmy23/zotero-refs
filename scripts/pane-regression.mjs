import assert from "node:assert/strict";
import { ASKS, pane, R1, R2, R3, runPanes, until } from "./lib/pane.mjs";
import { text } from "./lib/screen.mjs";

/** The side pane: its lists of references, and going from paper to paper. */
const LOADED = [R1, R2, R3];

/** The pane with the references of the host on screen. */
async function loaded(options) {
  const app = await pane(options);
  await app.side.show(app.host);
  await until(() => app.rows().length === 3 && !app.busy(), "the references");
  return app;
}

/** What a list would be after a PDF was read: two printed, one only online. */
const saved = (app, about) => {
  const entry = (at, title, fields) => ({
    title,
    text: `Author ${at}. ${title}. 2015.`,
    authors: [`Author ${at}`],
    year: "2015",
    identifiers: { DOI: `10.1000/r${at}` },
    source: "crossref",
    ...fields,
  });
  return app.storage.refStorage.set(app.host, "FUSED", [
    entry(1, "Printed first", { number: 1, page: 9, x: 1, y: 2 }),
    entry(2, "Printed second", { number: 2, page: 9, x: 1, y: 3, ...about }),
    entry(3, "Only online", { onlineOnly: true }),
  ]);
};

await runPanes([
  [
    "one section shows what a paper cites, and says how much while it is closed",
    async () => {
      const app = await pane();
      assert.equal(app.side.sections.length, 1);
      await app.side.show(app.host);
      assert.deepEqual(app.tabs(), ["参考文献*", "施引文献", "推荐文献"]);
      assert.equal(app.summary(), "");
      await until(() => app.rows().length === 3);
      await until(() => /7,168/.test(app.summary()));
      assert.equal(app.summary(), "参考文献 3 · 施引文献 7,168");
      assert.deepEqual(app.tabs(), [
        "参考文献 3*",
        "施引文献 7,168",
        "推荐文献",
      ]);
      assert.deepEqual(app.facts(), [
        "One 2010 · 被引 120 · Nature",
        "Two 2012 · 被引 800 · Cell",
        "Four 2015 · 被引 0 · Science",
      ]);
      assert.deepEqual(app.foot(), ["Crossref + OpenAlex · 今天"]);
      assert.deepEqual(app.notices(), []);
    },
  ],
  [
    "a title is text, whatever it contains",
    async () => {
      const app = await loaded();
      assert.equal(app.rows()[2], R3);
      app.ref(1).title = "Survival <img src=x> in <b>cells</b>";
      await app.side.show(app.other);
      await app.side.show(app.host);
      assert.equal(app.rows()[1], "Survival in cells");
      app.click(app.rowsOf()[1]);
      assert.match(text(app.card()), /Survival in cells/);
      assert.equal(app.document.querySelectorAll("img, .refs-row b").length, 0);
    },
  ],
  [
    "nobody is asked for a paper that was only passed by",
    async () => {
      const app = await pane();
      await app.side.show(app.host);
      await app.settle(80);
      await app.side.show(app.other);
      await until(() => app.rows().length === 2);
      assert.equal(app.asks(/works\/10\.1000\/host/), 0);
      assert.equal(app.asks(ASKS.references), 1);
      assert.equal(app.asks(ASKS.citations) + app.asks(ASKS.related), 0);
    },
  ],
  [
    "nothing of one paper is left when the next one comes, except how it is sorted",
    async () => {
      const app = await loaded();
      app.sort();
      app.pick("按被引次数从多到少");
      assert.deepEqual(app.rows(), [R2, R1, R3]);
      app.sort();
      app.pick("只看未在文库的");
      app.press("/", {}, app.list());
      app.type("survival");
      assert.deepEqual(app.rows(), [R2, R3]);
      app.click(app.rowsOf()[0]);
      assert.ok(app.card());
      app.section.press("more");
      app.pick("使用方法");
      assert.equal(app.notices().length, 1);
      const shown = app.side.show(app.other);
      // At once, before anything of the next one is known.
      assert.equal(app.summary(), "");
      assert.deepEqual(app.rows(), []);
      assert.equal(app.card(), null);
      assert.deepEqual(app.notices(), []);
      assert.equal(app.part(".refs-search").hidden, true);
      await shown;
      await until(() => app.rows().length === 2);
      assert.deepEqual(app.rows(), [R2, R3], "the most cited one first");
      assert.equal(app.field().value, "");
      app.sort();
      assert.match(app.menu().join("|"), /按被引次数从多到少/);
      const checked = [
        ...app.document.querySelectorAll("#refs-menu [checked]"),
      ];
      assert.deepEqual(
        checked.map((line) => line.getAttribute("label")),
        ["按被引次数从多到少"],
      );
    },
  ],
  [
    "the side pane of a reader is where it was when its tab comes back",
    async () => {
      const app = await loaded();
      const details = app.section.body.closest("item-details");
      const scroller = app.section.body.closest(".zotero-view-item");
      details.tabID = "tab-reader";
      // As Zotero does it: back to this place, which is the top unless told.
      const drawn = [];
      const draw = (event, type, [id]) => {
        if (id !== details.tabID) return;
        drawn.push(details._lastScrollTop);
        scroller.scrollTop = details._lastScrollTop;
        details._lastScrollTop = 0;
      };
      app.Notifier.registerObserver({ notify: draw }, ["tab"], "pane", 50);
      details._lastScrollTop = 0;
      scroller.scrollTop = 1271;
      app.Notifier.trigger("select", "tab", ["zotero-pane"]);
      assert.equal(details._lastScrollTop, 0, "another tab is none of ours");
      app.Notifier.trigger("select", "tab", ["tab-reader"]);
      app.Notifier.trigger("select", "tab", ["tab-reader"]);
      assert.deepEqual(drawn, [1271, 1271]);
      delete details._lastScrollTop;
      app.Notifier.trigger("select", "tab", ["tab-reader"]);
      assert.deepEqual(drawn, [1271, 1271, undefined], "nothing is made up");
    },
  ],
  [
    "a list keeps its height while its tab is behind another one",
    async () => {
      const app = await pane();
      const watched = new Map();
      app.window.ResizeObserver = class {
        constructor(run) {
          this.run = run;
        }
        observe(element) {
          watched.set(element, this.run);
        }
        disconnect() {}
      };
      await app.side.show(app.host);
      const view = app.section.body.closest(".zotero-view-item");
      const list = app.section.body.querySelector(".refs-pane");
      const heights = [700, 9, 0, 400].map((clientHeight) => {
        Object.defineProperty(view, "clientHeight", {
          configurable: true,
          value: clientHeight,
        });
        watched.get(view)();
        return list.style.getPropertyValue("--refs-room");
      });
      assert.deepEqual(heights, ["700px", "700px", "700px", "400px"]);
    },
  ],
  [
    "going back shows the list at once and asks nobody again",
    async () => {
      const app = await loaded();
      await app.side.show(app.other);
      await until(() => app.rows().length === 2);
      const before = app.asked.requests.length;
      await app.side.show(app.host);
      assert.deepEqual(app.rows(), LOADED);
      assert.equal(app.summary(), "参考文献 3 · 施引文献 7,168");
      await app.settle(400);
      assert.equal(app.asked.requests.length, before);
    },
  ],
  [
    "a section that was closed on the way shows the paper that is selected",
    async () => {
      const app = await loaded();
      await app.section.toggle(false);
      await app.side.show(app.other);
      assert.equal(app.summary(), "");
      await app.side.show(app.host);
      await app.section.toggle(true);
      assert.deepEqual(app.rows(), LOADED);
      assert.equal(app.summary(), "参考文献 3 · 施引文献 7,168");
      app.click(app.rowsOf()[0]);
      assert.ok(app.card(), "its rows can be used");
    },
  ],
  [
    "closing the section doesn't scroll the side pane",
    async () => {
      const app = await loaded();
      const { body, box } = app.section;
      const details = body.closest("item-details");
      const scroller = box.parentElement.parentElement;
      details._minScrollHeight = 0;
      for (const [name, value] of [
        ["scrollTop", 1500],
        ["clientHeight", 700],
      ])
        Object.defineProperty(scroller, name, { value });
      box.setAttribute("open", "");
      await app.section.toggle(true);
      assert.equal(details._minScrollHeight, 0);
      box.removeAttribute("open");
      await app.section.toggle(false);
      assert.equal(details._minScrollHeight, 2200);
    },
  ],
  [
    "a list that comes late moves nothing below its section, in any of them",
    async () => {
      const app = await pane();
      const watched = new Map();
      // Before the side pane is made, as in Zotero.
      app.window.ResizeObserver = class {
        constructor(run) {
          this.run = run;
        }
        observe(element) {
          watched.set(element, this.run);
        }
        disconnect() {}
      };
      const { side } = app.open();
      assert.ok(side.sections.length);
      for (const { paneID, box } of side.sections) {
        const holder = box.parentElement;
        const scroller = holder.parentElement;
        let height = 100;
        let scrolled = 0;
        Object.defineProperty(scroller, "clientHeight", { value: 700 });
        scroller.getBoundingClientRect = () => ({ top: 0, bottom: 700 });
        scroller.scrollBy = ({ top }) => (scrolled += top);
        // It begins above what is in view, and ends there, too.
        holder.getBoundingClientRect = () => ({
          top: -500,
          bottom: height - 500,
          height,
        });
        assert.ok(watched.has(holder), `${paneID} is watched`);
        watched.get(holder)();
        height = 900;
        watched.get(holder)();
        assert.equal(scrolled, 800, paneID);
      }
    },
  ],
  [
    "the same paper once more changes nothing",
    async () => {
      const app = await loaded();
      app.click(app.rowsOf()[1]);
      const rows = app.rowsOf();
      const card = app.card();
      app.list().focus();
      await app.side.show(app.host);
      assert.deepEqual(app.rowsOf(), rows);
      assert.equal(app.card(), card);
      assert.equal(rows[1].getAttribute("aria-selected"), "true");
      assert.equal(app.document.activeElement, app.list());
    },
  ],
  [
    "a refresh goes on although Zotero draws the section anew",
    async () => {
      const app = await loaded();
      app.waiting.hold = (url) => ASKS.references.test(url);
      app.section.press("refresh");
      await until(() => app.held.length === 1);
      assert.equal(app.busy(), true);
      assert.equal(app.section.status.refresh.disabled, true);
      assert.deepEqual(app.rows(), LOADED, "the old list stays until then");
      const root = app.root();
      app.section.body.replaceChildren();
      app.host.fields.volume = "3";
      await app.section.toggle(false);
      await app.section.toggle(true);
      // Zotero draws again when the item was changed.
      await app.side.show(app.other);
      await app.side.show(app.host);
      assert.equal(app.root(), root);
      app.held[0]();
      app.waiting.hold = undefined;
      await until(() => !app.busy());
      assert.deepEqual(app.rows(), LOADED);
      assert.equal(app.section.status.refresh.disabled, false);
    },
  ],
  [
    "a failed refresh keeps the list, says so once and can be tried again",
    async () => {
      const app = await loaded();
      for (const name of ["crossref", "openalex", "semanticscholar"])
        app.down.add(name);
      app.section.press("refresh");
      await until(() => !app.busy() && app.notices().length === 1);
      assert.deepEqual(app.notices(), [
        "部分在线来源未响应，先显示已有结果重试",
      ]);
      assert.deepEqual(app.rows(), LOADED);
      assert.equal(app.tabs()[0], "参考文献 3*");
      // Put away, it does not come back until something else happened.
      app.click([...app.all(".refs-notice button")].at(-1));
      assert.deepEqual(app.notices(), []);
      app.turn(1);
      app.turn(0);
      await app.settle();
      app.down.clear();
      app.section.press("refresh");
      await until(() => app.busy());
      await until(() => !app.busy());
      assert.deepEqual(app.notices(), []);
      assert.deepEqual(app.rows(), LOADED);
    },
  ],
  [
    "the list can be sorted and narrowed, and says how much of it is shown",
    async () => {
      const app = await loaded();
      app.sort();
      assert.deepEqual(app.menu(), [
        "原文顺序",
        "按被引次数从多到少",
        "按年份从新到旧",
        "-",
        "只看未在文库的",
        "只看已在文库的",
      ]);
      const button = app.part('[aria-haspopup="menu"]');
      assert.equal(button.getAttribute("aria-pressed"), "false");
      app.pick("按年份从新到旧");
      assert.deepEqual(app.rows(), [R3, R2, R1]);
      assert.equal(button.getAttribute("aria-pressed"), "true");
      app.sort();
      app.pick("原文顺序");
      assert.equal(button.getAttribute("aria-pressed"), "false");
      app.press("/", {}, app.list());
      assert.equal(app.document.activeElement, app.field());
      assert.equal(app.field().placeholder, "在 3 条里搜索");
      app.type("reference survival");
      assert.deepEqual(app.rows(), [R2, R3], "every word has to be there");
      assert.deepEqual(app.foot(), ["显示 2 / 3", "全部显示"]);
      app.type("nothing like it");
      assert.deepEqual(app.blank(), [
        "没有匹配的文献",
        "3 条中没有找到“nothing like it”。",
        "清除筛选",
      ]);
      assert.deepEqual(app.foot(), []);
      app.step();
      assert.deepEqual(app.rows(), LOADED);
      assert.equal(app.field().value, "");
      app.type("cell");
      assert.deepEqual(app.rows(), [R2], "the journal counts as well");
      app.press("Escape", {}, app.field());
      assert.equal(app.field().value, "");
      app.press("Escape", {}, app.field());
      assert.equal(app.part(".refs-search").hidden, true);
      assert.equal(app.document.activeElement, app.list());
      assert.deepEqual(app.rows(), LOADED);
    },
  ],
  [
    "a paper that is added keeps its row while only missing ones are shown",
    async () => {
      const app = await loaded();
      app.sort();
      app.pick("只看未在文库的");
      const rows = app.rowsOf();
      app.click(rows[0].querySelector("[data-act=slot]"));
      await until(() => rows[0].querySelector(".is-held, .is-link"));
      assert.deepEqual(app.rows(), LOADED);
      assert.deepEqual(app.rowsOf(), rows, "no row was drawn anew");
      app.sort();
      app.pick("只看已在文库的");
      assert.deepEqual(app.rows(), [R1]);
      // Gone from the library, it can be added again.
      const [added] = app.host.relatedItems;
      const item = app.Zotero.Items.getByLibraryAndKey(1, added);
      app.sort();
      app.pick("只看已在文库的");
      await app.Zotero.Items.trashTx(item.id);
      await until(() => app.rowsOf()[0].querySelector(".is-add"));
      assert.deepEqual(app.rowsOf(), rows);
    },
  ],
  [
    "what only the web has comes last, under a heading and without a number",
    async () => {
      const app = await pane();
      await saved(app);
      await app.side.show(app.host);
      await until(() => app.rows().length);
      assert.deepEqual(app.rows(), [
        "Printed first",
        "Printed second",
        "# PDF 中未识别，在线来源另有 1 条",
        "Only online",
      ]);
      assert.deepEqual(app.numbers(), ["1", "2", ""]);
      assert.equal(app.foot()[0], "PDF + Crossref · 今天");
      app.sort();
      assert.equal(app.menu()[0], "原文顺序");
      app.pick("按年份从新到旧");
      assert.ok(!app.rows().some((row) => row.startsWith("#")));
      // Everyone else has the printed numbers, too.
      app.more();
      app.pick("纯文本", app.pick("复制整份列表"));
      assert.match(app.asked.copied[0], /^\[1\] .*\n\[2\] .*\n.*Only online/);
      assert.deepEqual(app.notices(), ["已复制 3 条"]);
    },
  ],
  [
    "everything for the whole list is in one menu",
    async () => {
      const app = await loaded();
      app.more();
      assert.deepEqual(app.menu(), [
        "全部加入文库（3 篇）…",
        "复制整份列表",
        "-",
        "重新读取 PDF 和在线来源",
        "从 PDF 当前页向前读取",
        "-",
        "紧凑列表",
        "使用方法",
        "设置…",
      ]);
      const popup = app.document.getElementById("refs-menu");
      app.pick("设置…");
      assert.deepEqual(app.asked.settings, ["refs-settings"]);
      app.more();
      assert.equal(app.document.getElementById("refs-menu"), popup);
      app.pick("使用方法");
      assert.match(app.notices()[0], /^单击查看详情，双击打开/);
      // Of a part of the list only that part is copied.
      app.press("/", {}, app.list());
      app.type("survival");
      app.more();
      assert.ok(app.menu().includes("复制显示的 2 条"));
      app.pick("CSV", app.pick("复制显示的 2 条"));
      assert.equal(app.asked.copied[0].trim().split("\n").length, 3);
      const before = app.asks(ASKS.references);
      app.more();
      app.pick("重新读取 PDF 和在线来源");
      await until(() => app.asks(ASKS.references) > before);
      await until(() => !app.busy());
    },
  ],
  [
    "what is shown is what is added, after a question",
    async () => {
      const app = await loaded();
      app.press("/", {}, app.list());
      app.type("survival");
      app.more();
      app.pick("全部加入文库（2 篇）…");
      await until(() => app.asked.questions.length === 1);
      await until(() => app.host.relatedItems.length === 2);
      await until(() => /已加入 2 篇/.test(app.notices().join()));
      assert.deepEqual(app.rows(), [R2, R3]);
      app.more();
      const [line] = app.document.getElementById("refs-menu").children;
      assert.equal(line.getAttribute("disabled"), "true", "nothing is left");
    },
  ],
  [
    "pointer and keys do with a row what they do everywhere",
    async () => {
      const app = await loaded();
      const [first, second] = app.rowsOf();
      app.click(first);
      assert.match(text(app.card()), /First reference/);
      app.click(first);
      assert.equal(app.card(), null);
      app.click(second, { type: "contextmenu" });
      assert.equal(app.card(), null);
      assert.equal(second.getAttribute("aria-selected"), "true");
      assert.ok(app.menu().length > 5);
      app.click(second, { type: "dblclick", detail: 2 });
      await until(() => app.asked.urls.length === 1);
      assert.match(app.asked.urls[0], /10\.1000%2Fr2/);
      app.list().focus();
      app.press(" ");
      assert.match(text(app.card()), /Second reference/);
      app.press("ArrowDown");
      await until(() => /Third reference/.test(text(app.card())));
      app.press("Escape");
      assert.equal(app.card(), null);
      app.press("Enter");
      await until(() => app.asked.urls.length === 2);
      app.press("c", { metaKey: true });
      assert.match(app.asked.copied[0], /10\.1000\/r3/);
      app.press("a", { metaKey: true });
      app.press("c", { metaKey: true });
      assert.equal(app.asked.copied[1].trim().split("\n").length, 3);
    },
  ],
  [
    "a correction stands in the place of what was read, and is saved",
    async () => {
      const app = await loaded();
      const [first] = app.rowsOf();
      app.click(first);
      app.press("F2", {}, app.list());
      const field = first.querySelector("textarea");
      assert.ok(field);
      assert.equal(app.card(), null, "the card does not cover it");
      field.value = "Else S. A corrected title. Nature. 2001;1:2-3.";
      app.press("Enter", {}, field);
      assert.equal(app.rows()[0], "A corrected title");
      assert.deepEqual(app.rows().slice(1), [R2, R3]);
      assert.equal(app.ref(0).identifiers.DOI, undefined, "another paper now");
      assert.equal(app.document.activeElement, app.list());
      const kept = await app.storage.refStorage.get(app.host, "FUSED");
      assert.equal(kept[0].title, "A corrected title");
      // Leaving the field with Escape leaves everything as it was.
      app.press("F2", {}, app.list());
      const again = app.root().querySelector("textarea");
      again.value = "Not this.";
      app.press("Escape", {}, again);
      assert.equal(app.rows()[0], "A corrected title");
    },
  ],
  [
    "a corrected entry keeps its place in the PDF and nothing of the old paper",
    async () => {
      const app = await pane();
      await saved(app, {
        libItemID: 9,
        url: "https://example.test/old",
        oaUrl: "https://example.test/old.pdf",
        citationCount: 12,
        retracted: true,
      });
      await app.side.show(app.host);
      await until(() => app.rows().length);
      const edit = (text) => {
        app.click(app.rowsOf()[1]);
        app.press("F2", {}, app.list());
        const field = app.root().querySelector("textarea");
        if (text) field.value = text;
        app.press("Enter", {}, field);
      };
      // Left as it is, it stays the paper it was.
      const before = app.ref(1);
      edit();
      assert.equal(app.ref(1), before);
      edit(
        "Brown B. New clinical study. Journal. 2025;1:11-21. doi:10.1234/new",
      );
      const { number, page, x, y, identifiers, url, ...rest } = app.ref(1);
      assert.deepEqual(
        { number, page, x, y },
        { number: 2, page: 9, x: 1, y: 3 },
      );
      assert.deepEqual({ ...identifiers }, { DOI: "10.1234/new" });
      assert.match(decodeURIComponent(url), /doi\.org\/10\.1234\/new/);
      for (const field of ["libItemID", "oaUrl", "citationCount", "retracted"])
        assert.equal(rest[field], undefined, field);
      assert.equal(app.rowsOf().length, 3);
      app.press("c", { metaKey: true }, app.list());
      assert.match(app.asked.copied[0], /^DOI: 10\.1234\/new\nBrown B\./);
    },
  ],
  [
    "Chinese that a PDF prints with gaps is tidied on screen and nowhere else",
    async () => {
      const app = await pane();
      const raw =
        "李 四．中 文 使用方 法［ J ］．示 例 期 刊，2015，44 ( 2 ) : 419- 427．";
      const tidy = "李四．中文使用方法[J]．示例期刊，2015，44(2):419-427．";
      const entry = {
        authors: [],
        identifiers: {},
        source: "pdf",
        x: 40,
        y: 500,
      };
      await app.storage.refStorage.set(app.host, "FUSED", [
        { ...entry, text: raw, number: 1, page: 4 },
        { ...entry, text: "Another study. Journal. 2016.", number: 2, page: 4 },
      ]);
      await app.side.show(app.host);
      await until(() => app.rows().length);
      assert.equal(app.rows()[0], tidy);
      app.click(app.rowsOf()[0]);
      app.press("c", { metaKey: true }, app.list());
      assert.equal(app.asked.copied[0], raw);
      app.press("F2", {}, app.list());
      const field = app.root().querySelector("textarea");
      assert.equal(field.value, raw);
      app.press("Escape", {}, field);
      // It is found by what is printed and by what is on screen.
      app.press("/", {}, app.list());
      for (const words of ["使用方法", "使用方 法"]) {
        app.type(words);
        assert.deepEqual(app.rows(), [tidy], words);
      }
      const clear = app.part(".refs-search button");
      assert.equal(clear.hidden, false);
      app.click(clear);
      assert.equal(clear.hidden, true);
      assert.equal(app.rows().length, 2);
      assert.equal(app.document.activeElement, app.field());
    },
  ],
  [
    "a library that can only be read offers nothing that would change it",
    async () => {
      const app = await pane();
      app.library.editable = false;
      await app.side.show(app.host);
      await until(() => app.rows().length === 3 && !app.busy());
      assert.equal(app.root().querySelector(".is-add"), null);
      app.more();
      assert.ok(!app.menu().some((line) => line.startsWith("全部加入")));
      app.click(app.rowsOf()[0], { type: "contextmenu" });
      assert.ok(!app.menu().some((line) => /加入|关联/.test(line)));
    },
  ],
  [
    "how to use the rows is said once, when there are some",
    async () => {
      const seen = "extensions.zotero.refs.rowHelpSeen";
      const app = await pane({ prefs: { [seen]: false } });
      await app.side.show(app.host);
      assert.deepEqual(app.notices(), []);
      // The pointer is on the list, which a notice moves down.
      const scroller = app.part(".refs-scroller");
      scroller.matches = (selector) => selector === ":hover";
      scroller.getBoundingClientRect = () => ({
        top: app.notices().length * 45,
      });
      await until(() => app.notices().length === 1);
      assert.match(app.notices()[0], /^单击查看详情/);
      assert.equal(scroller.scrollTop, 0, "the first row is still in sight");
      assert.equal(app.Zotero.Prefs.get(seen, true), true);
      app.click(app.part(".refs-notice button"));
      await app.side.show(app.other);
      await until(() => app.rows().length === 2);
      assert.deepEqual(app.notices(), []);
    },
  ],
  [
    "two side panes show the same list, and one that goes leaves the other alone",
    async () => {
      const app = await pane();
      const reader = app.open();
      app.waiting.hold = (url) => ASKS.references.test(url);
      await app.side.show(app.host);
      await reader.side.show(app.host);
      await until(() => app.held.length === 1);
      reader.side.destroy();
      app.held[0]();
      await until(() => app.rows().length === 3);
      assert.equal(app.asks(ASKS.references), 1);
      // Each has its own order, search and card.
      const second = app.open();
      await second.side.show(app.host);
      app.sort();
      app.pick("按年份从新到旧");
      assert.deepEqual(app.rows(), [R3, R2, R1]);
      assert.deepEqual(second.rows(), LOADED);
      assert.equal(app.listOf().views.size, 2);
      second.side.destroy();
      app.side.destroy();
      assert.equal(app.listOf().views.size, 0);
    },
  ],
]);
