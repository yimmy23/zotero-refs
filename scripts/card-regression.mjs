import assert from "node:assert/strict";
import { net } from "./lib/net.mjs";
import { runAll, screen, text } from "./lib/screen.mjs";

/** The card of a paper: when it is there, what it says and what it does. */
const MODULES = {
  actions: "ui/actions",
  cards: "ui/card",
  holdings: "model/holdings",
  library: "core/libmatch",
  notices: "ui/notices",
  subject: "core/subject",
  translations: "core/popupTranslation",
};

/** Resting on a row, leaving it, crossing others, passing with a key. */
const REST = 15;
const AWAY = 30;
const CROSSING = 170;
const PASSING = 140;

const ABSTRACT =
  "Background: Need. Methods: Trial. Results: P<0.001; literal <script> stays text. Conclusions: Follow-up.";

const PAPERS = [
  {
    doi: "10.1/reck",
    title: "Pembrolizumab versus chemotherapy",
    authors: [
      "Martin Reck",
      "Delvys Rodríguez-Abreu",
      "Andrew Robinson",
      "Rina Hui",
      "Julie Brahmer",
    ],
    corresponding: "Julie Brahmer",
    year: 2016,
    venue: "New England Journal of Medicine",
    cited: 8917,
    references: ["10.1/gandhi"],
    abstract: ABSTRACT,
  },
  {
    doi: "10.1/gandhi",
    title: "Pembrolizumab plus chemotherapy",
    authors: ["Leena Gandhi"],
    year: 2018,
    venue: "New England Journal of Medicine",
    cited: 7168,
  },
  {
    doi: "10.1/withdrawn",
    title: "A withdrawn trial",
    authors: ["Ada Smith"],
    year: 2019,
    venue: "Journal",
    cited: 12,
    retracted: true,
  },
];

const listed = (doi, fields = {}) => {
  const { title, authors, year } =
    PAPERS.find((paper) => paper.doi === doi) ?? {};
  return {
    title,
    authors: authors?.slice(0, 1) ?? [],
    year: year && String(year),
    source: "crossref",
    identifiers: doi ? { DOI: doi } : {},
    ...fields,
  };
};

/** A list of plain rows with a card beside it. */
async function stage(refs, { prefs, place: more, ...options } = {}) {
  const app = await screen(MODULES, {
    http: net(PAPERS),
    ...options,
    prefs: {
      "extensions.zotero.refs.popupDelay": REST,
      "extensions.zotero.refs.popupRemoveDelay": AWAY,
      ...prefs,
    },
  });
  const { document, window } = app;
  app.library.libraryIndex.register();
  const host = app.paper({ title: "Host paper", DOI: "10.1/host" });
  const make = (name) => {
    const element = document.createElement("div");
    element.className = name;
    element.tabIndex = -1;
    return element;
  };
  /** One list with its own card, as each side pane has. */
  const pane = () => {
    const element = make("pane");
    const rows = new Map(refs.map((ref) => [ref, make("row")]));
    element.append(...rows.values());
    const notices = new app.notices.NoticeStack(document, element);
    document.body.append(element);
    const list = {
      subject: app.subject.itemSubject(host),
      refs,
      loading: false,
      views: new Set(),
    };
    const place = {
      list,
      element,
      notices,
      current: () => true,
      point() {},
      copied: (copied) => app.flashed.push(...copied),
      number: (ref) => String(refs.indexOf(ref) + 1),
      ...more,
    };
    const shown = { place };
    const card = new app.cards.Card(document, {
      element,
      place: () => shown.place,
      rowOf: (ref) => rows.get(ref),
      back: () => element.focus(),
    });
    list.views.add({ live: () => true, update: () => card.update() });
    return { element, rows, list, place, shown, card };
  };
  app.flashed = [];
  const main = pane();
  await app.holdings.takeStock(main.list);
  const shown = () => document.querySelector(".refs-card");
  const part = (name) => shown().querySelector(`.refs-details-${name}`);
  return Object.assign(app, main, {
    host,
    pane,
    shown,
    part,
    /** What a part of the card says, its pieces one by one. */
    said: (name) => [...part(name).children].map(text),
    button: (label) => {
      const found = [...shown().querySelectorAll("button")].find(
        (one) => (text(one) || one.getAttribute("aria-label")) === label,
      );
      assert.ok(found, `a button ${label}`);
      return found;
    },
    buttons: (name) =>
      [...part(name).querySelectorAll("button")].map(
        (one) => text(one) || one.getAttribute("aria-label"),
      ),
    move: (element, type) =>
      element.dispatchEvent(new window.MouseEvent(type, { bubbles: false })),
    /** The card with everything that can be found out about the paper. */
    async open(ref) {
      main.card.toggle(ref);
      await app.settle(60);
    },
    translator(translate) {
      window.Zotero.PDFTranslate = translate && { api: { translate } };
    },
  });
}

const paragraphs = (app) =>
  [...app.part("text").querySelectorAll("p")].map((paragraph) => [
    paragraph.querySelector("strong")?.textContent,
    text(paragraph),
  ]);

const tests = [
  [
    "the card comes when the pointer rests on a row and goes when it has left",
    async () => {
      const refs = [listed("10.1/reck"), listed("10.1/gandhi")];
      const app = await stage(refs);
      const { card, settle, shown, part, move } = app;
      card.hover(refs[0]);
      card.hover();
      await settle(REST * 2);
      assert.equal(shown(), null, "only crossed");
      card.hover(refs[0]);
      assert.equal(shown(), null);
      await settle(REST * 2);
      assert.equal(text(part("title")), PAPERS[0].title);
      // On the way to the card, and in it.
      card.hover();
      move(shown(), "mouseenter");
      await settle(AWAY * 2);
      assert.ok(shown());
      // Another row takes a little longer: it may only be crossed.
      card.hover(refs[1]);
      await settle(AWAY);
      assert.equal(text(part("title")), PAPERS[0].title);
      await settle(CROSSING);
      assert.equal(text(part("title")), PAPERS[1].title);
      move(shown(), "mouseleave");
      await settle(AWAY * 2);
      assert.equal(shown(), null);
    },
  ],
  [
    "a click keeps the card, the arrow keys take it along, and it can be put away",
    async () => {
      const refs = [listed("10.1/reck"), listed("10.1/gandhi")];
      const app = await stage(refs);
      const { card, settle, shown, part, press, element, click, document } =
        app;
      element.focus();
      card.toggle(refs[0]);
      card.hover(refs[1]);
      card.hover();
      await settle(CROSSING);
      assert.equal(text(part("title")), PAPERS[0].title, "it stays");
      card.follow(refs[1]);
      assert.equal(text(part("title")), PAPERS[0].title, "a key may repeat");
      await settle(PASSING);
      assert.equal(text(part("title")), PAPERS[1].title);
      card.toggle(refs[1]);
      assert.equal(shown(), null, "a second click puts it away");
      card.follow(refs[0]);
      await settle(PASSING);
      assert.equal(shown(), null, "without a card the keys only move");

      // Its own list doesn't put it away, everything else in the window does.
      card.toggle(refs[0]);
      click(element, { type: "mousedown" });
      click(shown(), { type: "mousedown" });
      assert.ok(shown());
      click(document.body, { type: "mousedown" });
      assert.equal(shown(), null);

      card.toggle(refs[0]);
      assert.equal(card.enter(), true);
      assert.ok(shown().contains(document.activeElement));
      press("Escape");
      assert.equal(shown(), null);
      assert.equal(document.activeElement, element, "back to the list");
      document.activeElement.blur();
      assert.equal(card.close(), false);
      assert.equal(document.activeElement, document.body);
      // Pressing the mouse in a card that only hovers keeps it.
      card.hover(refs[0]);
      await settle(REST * 2);
      assert.equal(card.enter(), false, "a passing card takes no keys");
      click(shown(), { type: "mousedown" });
      card.hover();
      await settle(AWAY * 2);
      assert.ok(shown());
    },
  ],
  [
    "Tab goes through the card and out of it again at both ends",
    async () => {
      const refs = [listed("10.1/reck")];
      const app = await stage(refs);
      const { card, press, element, shown, document } = app;
      await app.open(refs[0]);
      const stops = [...shown().querySelectorAll("button")];
      card.enter();
      assert.equal(document.activeElement, stops[0]);
      for (const stop of stops.slice(1)) {
        assert.equal(press("Tab").defaultPrevented, true);
        assert.equal(document.activeElement, stop);
      }
      press("Tab");
      assert.equal(document.activeElement, element);
      card.enter();
      press("Tab", { shiftKey: true });
      assert.equal(document.activeElement, element);
    },
  ],
  [
    "hovering can be switched off, and there is one card in a window",
    async () => {
      const refs = [listed("10.1/reck"), listed("10.1/gandhi")];
      const app = await stage(refs, {
        prefs: { "extensions.zotero.refs.showPopup": false },
      });
      const { card, settle, shown, document } = app;
      card.hover(refs[0]);
      await settle(REST * 2);
      assert.equal(shown(), null);
      card.toggle(refs[0]);
      assert.ok(shown(), "a click still shows it");
      const other = app.pane();
      other.card.toggle(refs[1]);
      assert.equal(document.querySelectorAll(".refs-card").length, 1);
      assert.equal(text(app.part("title")), PAPERS[1].title);
      app.card.toggle(refs[0]);
      assert.equal(document.querySelectorAll(".refs-card").length, 1);
      assert.equal(text(app.part("title")), PAPERS[0].title);
    },
  ],
  [
    "without a row or a list there is no card",
    async () => {
      const refs = [listed("10.1/reck"), listed("10.1/gandhi")];
      const app = await stage(refs);
      const { card, settle, shown } = app;
      card.hover(refs[0]);
      app.rows.get(refs[0]).remove();
      await settle(REST * 2);
      assert.equal(shown(), null);
      card.toggle(refs[1]);
      assert.ok(shown());
      app.shown.place = undefined;
      card.toggle(refs[0]);
      assert.equal(shown(), null);
    },
  ],
  [
    "the card stays beside the list and inside the window, also when that changes",
    async () => {
      const refs = [listed("10.1/reck")];
      const app = await stage(refs);
      const { card, shown, window, element, rows } = app;
      const at = (left, top, width, height) => () => ({
        left,
        top,
        width,
        height,
        right: left + width,
        bottom: top + height,
      });
      let height = 300;
      Object.defineProperty(window.HTMLElement.prototype, "offsetHeight", {
        configurable: true,
        get: () => height,
      });
      const size = (width, high) =>
        Object.assign(window, { innerWidth: width, innerHeight: high });
      const where = () => {
        const { left, top, bottom, width, maxHeight } = shown().style;
        return { left, top, bottom, width, maxHeight };
      };
      const row = rows.get(refs[0]);

      size(1400, 900);
      element.getBoundingClientRect = at(1000, 100, 380, 700);
      row.getBoundingClientRect = at(1000, 200, 380, 50);
      card.toggle(refs[0]);
      assert.deepEqual(where(), {
        left: "612px",
        top: "200px",
        bottom: "auto",
        width: "380px",
        maxHeight: "640px",
      });
      // It has grown: it moves up as far as it has to, and stays there.
      height = 800;
      card.update();
      assert.equal(where().top, "92px");
      height = 300;
      card.update();
      assert.equal(where().top, "92px", "nothing jumps while someone reads");

      // The window became smaller.
      size(1200, 500);
      element.getBoundingClientRect = at(860, 20, 320, 460);
      window.dispatchEvent(new window.Event("resize"));
      assert.equal(where().left, "472px");
      assert.equal(where().maxHeight, "484px");

      // A list on the left has the card on its right.
      element.getBoundingClientRect = at(0, 0, 320, 460);
      window.dispatchEvent(new window.Event("resize"));
      assert.equal(where().left, "328px");

      // No room on either side: above or below the row.
      size(400, 800);
      element.getBoundingClientRect = at(0, 0, 400, 800);
      card.close();
      row.getBoundingClientRect = at(0, 100, 400, 50);
      card.toggle(refs[0]);
      assert.deepEqual(where(), {
        left: "12px",
        top: "154px",
        bottom: "auto",
        width: "380px",
        maxHeight: "634px",
      });
      card.close();
      row.getBoundingClientRect = at(0, 600, 400, 50);
      card.toggle(refs[0]);
      assert.deepEqual(
        [where().top, where().bottom, where().maxHeight],
        ["auto", "204px", "584px"],
      );

      // Once it is gone nothing listens any more.
      const old = shown();
      card.close();
      const { left } = old.style;
      size(1400, 900);
      window.dispatchEvent(new window.Event("resize"));
      assert.equal(old.style.left, left);
    },
  ],
  [
    "everything that is known has its place, and grows while the card is open",
    async () => {
      const ref = listed("10.1/reck", { page: 10, x: 50, y: 300 });
      const app = await stage([ref], {
        place: {
          reason: () => "OpenAlex 推荐第 2 位",
          follow() {},
        },
      });
      const { said, part, card, settle, buttons } = app;
      app.window.Zotero.Zest = {
        api: {
          journalBadges: (id, name) =>
            name.startsWith("New England")
              ? [
                  { text: "医学1区", title: "中科院分区" },
                  { text: "78.5", field: "sciif" },
                ]
              : [],
        },
      };
      card.toggle(ref);
      assert.equal(text(part("title")), PAPERS[0].title);
      assert.deepEqual(said("byline"), ["Reck · 2016"]);
      assert.equal(part("facts").hidden, true, "nothing is made up");
      assert.deepEqual(said("text"), ["摘要正在查摘要…"]);
      await settle(60);
      assert.deepEqual(said("byline"), [
        "Reck, Rodríguez-Abreu, Robinson 等 · 2016 · New England Journal of Medicine",
        "通讯作者 Julie Brahmer",
      ]);
      assert.deepEqual(said("facts"), [
        "医学1区",
        "IF 78.5",
        "8,917被引",
        "1参考文献",
      ]);
      assert.equal(
        part("facts").querySelector(".refs-figure").title,
        "被引次数，来自 OpenAlex",
      );
      assert.equal(text(part("reason")), "OpenAlex 推荐第 2 位");
      assert.deepEqual(buttons("links"), ["论文页面", "谷歌学术"]);
      assert.deepEqual(buttons("actions"), [
        "加入文库",
        "看它的引文",
        "第 11 页",
      ]);
      assert.equal(ref.citationCount, 8917, "the row can show it, too");
    },
  ],
  [
    "an abstract keeps its sections, and nothing in it is markup",
    async () => {
      const ref = listed("10.1/reck");
      const app = await stage([ref]);
      await app.open(ref);
      assert.deepEqual(paragraphs(app), [
        ["Background", "Background Need."],
        ["Methods", "Methods Trial."],
        ["Results", "Results P<0.001; literal <script> stays text."],
        ["Conclusions", "Conclusions Follow-up."],
      ]);
      assert.equal(app.shown().querySelector("script"), null);
      app.click(app.button("复制"));
      assert.deepEqual(app.asked.copied, [
        "Background: Need.\n\nMethods: Trial.\n\nResults: P<0.001; literal <script> stays text.\n\nConclusions: Follow-up.",
      ]);
      assert.match(text(app.part("text")), /^摘要来自 Semantic Scholar/);
    },
  ],
  [
    "without an abstract the printed citation is there, without the gaps of the PDF",
    async () => {
      const raw =
        "[3] 李 四．中 文 使用方 法［ J ］．示 例 期 刊，2015，44 ( 2 ) : 419- 427．";
      const tidy = "李四．中文使用方法[J]．示例期刊，2015，44(2):419-427．";
      const ref = listed(undefined, {
        title: "中文使用方法",
        authors: ["李四"],
        year: "2015",
        text: raw,
      });
      const nameless = { ...ref, title: raw };
      const app = await stage([ref, nameless]);
      await app.open(ref);
      assert.match(text(app.part("text")), /^原始引文/);
      assert.deepEqual(paragraphs(app), [[undefined, tidy]]);
      app.click(app.button("复制"));
      assert.deepEqual(app.asked.copied, [tidy]);
      assert.equal(ref.text, raw, "what was read stays as it is");
      // No title was found: the citation stands in its place, and only there.
      app.card.close();
      await app.open(nameless);
      assert.equal(text(app.part("title")), tidy);
      assert.ok(app.part("title").classList.contains("is-printed"));
      // PubMed takes its questions one after another.
      await app.settle(800);
      assert.equal(app.part("text").hidden, true);
    },
  ],
  [
    "a retracted paper says so in the card and asks before it is added",
    async () => {
      const ref = listed("10.1/withdrawn", { source: "crossref" });
      const app = await stage([ref]);
      await app.open(ref);
      assert.equal(app.said("facts")[0], "已撤稿");
      app.answers.push(false);
      app.click(app.button("加入文库"));
      await app.settle();
      assert.equal(app.asked.questions[0].title, "已撤稿");
      assert.equal(app.holdings.holdingOf(ref).item, undefined);
    },
  ],
  [
    "the first button is the step that is next for the paper",
    async () => {
      const refs = [listed("10.1/reck"), listed("10.1/gandhi")];
      const app = await stage(refs);
      const { buttons, click, button, settle, asked, open, list, card } = app;
      await open(refs[0]);
      assert.deepEqual(buttons("actions"), ["加入文库"]);
      click(button("加入文库"));
      await settle(60);
      const item = app.holdings.holdingOf(refs[0]).item;
      assert.ok(item);
      assert.deepEqual(buttons("actions"), ["打开 PDF"], "added and linked");
      click(button("打开 PDF"));
      await settle();
      assert.deepEqual(asked.opened, [{ id: item.getAttachments()[0] }]);
      assert.ok(app.shown(), "the card stays for the next step");

      // In the library, but not linked to this paper and without a PDF.
      card.close();
      const own = app.paper(
        { title: refs[1].title, DOI: "10.1/gandhi" },
        { pdf: false },
      );
      app.Notifier.trigger("add", "item", [own.id]);
      await app.holdings.takeStock(list);
      await open(refs[1]);
      assert.deepEqual(buttons("actions"), ["在文库中显示", "关联"]);
      click(button("关联"));
      await settle(60);
      assert.deepEqual(buttons("actions"), ["在文库中显示"]);

      // Nothing can be added to a library that is read-only.
      card.close();
      const other = listed("10.1/withdrawn");
      const readonly = await stage([other]);
      readonly.window.Zotero.Libraries.get(1).editable = false;
      await readonly.open(other);
      assert.deepEqual(readonly.buttons("actions"), ["打开网页"]);
      readonly.click(readonly.button("打开网页"));
      await readonly.settle();
      assert.deepEqual(readonly.asked.urls, [
        "https://doi.org/10.1%2Fwithdrawn",
      ]);
    },
  ],
  [
    "title and abstract can be translated and turned back, and the choice stays",
    async () => {
      const ref = listed("10.1/reck");
      const app = await stage([ref]);
      const { click, button, card, settle, open, part } = app;
      const asked = [];
      app.translator(async (source, options) => {
        asked.push(source);
        assert.equal(options.pluginID, "refs@zotero-refs.app");
        return source.startsWith("Background")
          ? "背景：需要。方法：试验。结果：P<0.001。结论：随访。"
          : "帕博利珠单抗对比化疗";
      });
      await open(ref);
      assert.deepEqual(asked, [], "opening a card translates nothing");
      click(button("翻译"));
      assert.equal(button("翻译中…").disabled, true);
      await settle();
      assert.deepEqual(asked, [
        "Background: Need.\n\nMethods: Trial.\n\nResults: P<0.001; literal <script> stays text.\n\nConclusions: Follow-up.",
      ]);
      assert.deepEqual(
        paragraphs(app).map(([heading]) => heading),
        ["背景", "方法", "结果", "结论"],
      );
      click(button("复制"));
      assert.match(app.asked.copied.at(-1), /^背景/, "what is read is copied");
      click(button("原文"));
      assert.equal(paragraphs(app)[0][0], "Background");
      click(button("翻译"));
      assert.equal(paragraphs(app)[0][0], "背景");

      // A command click on the title translates it, a plain one selects.
      click(part("title"));
      assert.equal(asked.length, 1);
      click(part("title"), { metaKey: true });
      await settle();
      assert.equal(text(part("title")), "帕博利珠单抗对比化疗");
      assert.equal(asked.length, 2);

      // Another card for the same paper shows what was chosen, unasked.
      card.close();
      await open({ ...ref, identifiers: { ...ref.identifiers } });
      assert.equal(app.shown(), null, "a paper of another list has no row");
      await open(ref);
      assert.equal(text(part("title")), "帕博利珠单抗对比化疗");
      assert.equal(paragraphs(app)[0][0], "背景");
      click(part("title"), { metaKey: true });
      card.close();
      await open(ref);
      assert.equal(text(part("title")), PAPERS[0].title);
      assert.equal(asked.length, 2);
    },
  ],
  [
    "a translation under way survives the card and is not asked for twice",
    async () => {
      const ref = listed("10.1/reck");
      const app = await stage([ref]);
      const { click, button, card, settle, open } = app;
      let calls = 0;
      let finish;
      app.translator(() => {
        calls++;
        return new Promise((resolve) => (finish = resolve));
      });
      await open(ref);
      click(button("翻译"));
      await settle();
      card.close();
      await open(ref);
      assert.equal(button("翻译中…").disabled, true);
      finish("背景：需要。方法：试验。结果：完整。结论：随访。");
      await settle();
      assert.equal(paragraphs(app)[0][0], "背景");
      assert.equal(calls, 1);
    },
  ],
  [
    "a late translation never lands in another text",
    async () => {
      const ref = listed("10.1/reck");
      const app = await stage([ref]);
      const { click, button, settle, open, holdings, list } = app;
      let finish;
      app.translator(() => new Promise((resolve) => (finish = resolve)));
      await open(ref);
      click(button("翻译"));
      await settle();
      // The paper is in the library now, with an abstract of its own.
      const own = app.paper({
        title: ref.title,
        DOI: "10.1/reck",
        abstractNote: "Different source abstract.",
      });
      app.Notifier.trigger("add", "item", [own.id]);
      await holdings.takeStock(list);
      assert.deepEqual(paragraphs(app), [
        [undefined, "Different source abstract."],
      ]);
      finish("Old translation must not replace a different abstract.");
      await settle();
      assert.deepEqual(paragraphs(app), [
        [undefined, "Different source abstract."],
      ]);
      assert.equal(button("翻译").disabled, false);
    },
  ],
  [
    "translating is only offered where it works, and failing is said once",
    async () => {
      const ref = listed("10.1/reck");
      const app = await stage([ref]);
      const { click, button, buttons, settle, open, card, part } = app;
      await open(ref);
      assert.deepEqual(buttons("text"), ["复制"]);
      assert.equal(part("title").title, "");
      card.close();
      app.translator(async () => {
        throw new Error("no quota");
      });
      await open(ref);
      assert.equal(part("title").title, "⌘ + 单击翻译标题");
      click(button("翻译"));
      await settle();
      assert.match(text(part("text")), /没有翻译成功/);
      assert.equal(paragraphs(app)[0][0], "Background");
      assert.equal(button("翻译").disabled, false, "it can be tried again");
      // The plugin goes away while it works.
      let finish;
      app.translator(() => new Promise((resolve) => (finish = resolve)));
      card.close();
      await open(ref);
      click(button("翻译"));
      await settle();
      app.translator(undefined);
      finish("Stale provider text.");
      await settle();
      assert.equal(paragraphs(app)[0][0], "Background");
      assert.deepEqual(buttons("text"), ["复制"]);
      // The user doesn't want it here.
      const off = await stage([ref], {
        prefs: { "extensions.zotero.refs.ctrlClickTranslate": false },
      });
      off.translator(async () => "Never");
      await off.open(ref);
      assert.deepEqual(off.buttons("text"), ["复制"]);
    },
  ],
  [
    "selected words are copied, else the citation of the paper",
    async () => {
      const ref = listed("10.1/reck", {
        text: "[1] Reck M, et al. Pembrolizumab versus chemotherapy. 2016.",
      });
      const app = await stage([ref]);
      const { part, press, click, menu, pick, asked, window, shown, button } =
        app;
      await app.open(ref);
      const selection = window.getSelection();
      const words = part("title").firstChild;
      selection.setBaseAndExtent(words, 0, words, "Pembrolizumab".length);
      press("c", { metaKey: true }, shown());
      assert.deepEqual(asked.copied, ["Pembrolizumab"]);
      click(part("title"), { type: "contextmenu" });
      assert.deepEqual(menu().slice(0, 3), [
        "复制选中的文字",
        "-",
        "加入文库并关联",
      ]);
      pick("复制选中的文字");
      assert.equal(asked.copied.length, 2);
      assert.equal(asked.copied[1], "Pembrolizumab");
      selection.removeAllRanges();
      press("c", { metaKey: true }, shown());
      const citation =
        "DOI: 10.1/reck\nReck M, et al. Pembrolizumab versus chemotherapy. 2016.";
      assert.equal(asked.copied[2], citation);
      click(button("复制引文"));
      assert.equal(asked.copied[3], citation);
      assert.deepEqual(app.flashed, [ref, ref], "the row says it as well");
      click(part("title"), { type: "contextmenu" });
      assert.equal(menu()[0], "加入文库并关联");
    },
  ],
  [
    "news does not take the focus from what someone is about to press",
    async () => {
      const ref = listed("10.1/reck");
      const app = await stage([ref]);
      const { card, button, document, settle } = app;
      card.toggle(ref);
      button("论文页面").focus();
      await settle(60);
      assert.equal(document.activeElement, button("论文页面"));
      assert.match(text(app.part("text")), /^摘要/);
      const before = app.part("text").querySelector("p");
      card.update();
      assert.equal(app.part("text").querySelector("p"), before);
    },
  ],
];

await runAll(tests);
