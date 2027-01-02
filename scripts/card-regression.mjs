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
  translations: "ui/translation",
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
  {
    doi: "10.1/english",
    title: "Outcome of the trial with the drug",
    authors: ["Ada Smith"],
    year: 2020,
    venue: "Journal",
    abstract: "The drug and the placebo were compared with care.",
  },
];

const OWN = {
  doi: "10.1/borghaei",
  title: "Nivolumab versus docetaxel",
  authors: ["Hossein Borghaei", "Luis Paz-Ares", "Julie Brahmer"],
  corresponding: "Hossein Borghaei",
  year: 2015,
  venue: "New England Journal of Medicine",
};
PAPERS.push(OWN);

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

/** Microsoft's translator: what it was sent, and what it answers. */
function microsoft(window) {
  const service = {
    asked: [],
    /** undefined: it can't be reached */
    answer: undefined,
  };
  const lasting = window.Components.utils.getGlobalForObject();
  lasting.XMLHttpRequest = class {
    open() {}
    setRequestHeader() {}
    abort() {}
    async send(body) {
      const texts = JSON.parse(body);
      service.asked.push(texts);
      await service.wait;
      if (!service.answer) return this.onerror();
      this.status = 200;
      this.response = texts.map((text) => ({
        translations: [{ text: service.answer(text) }],
      }));
      this.onload();
    }
  };
  return service;
}

/** A list of plain rows with a card beside it. */
async function stage(refs, { prefs, place: more, ...options } = {}) {
  const app = await screen(MODULES, {
    http: net(PAPERS),
    ...options,
    prefs: {
      "extensions.zotero.refs.popupDelay": REST,
      "extensions.zotero.refs.popupRemoveDelay": AWAY,
      // Its own tests switch it on.
      "extensions.zotero.refs.translateTitles": false,
      ...prefs,
    },
  });
  const { document, window } = app;
  app.microsoft = microsoft(window);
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

const said = (app, name) => text(app.part(name));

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
      const stops = [...shown().querySelectorAll("button")].filter(
        (one) => !one.hidden,
      );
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
      assert.deepEqual(said("byline"), ["Martin Reck"]);
      assert.deepEqual(said("venue"), ["2016"]);
      assert.equal(part("facts").hidden, true, "nothing is made up");
      assert.equal(text(part("text")), "摘要正在查询摘要…");
      await settle(60);
      assert.deepEqual(said("byline"), [
        "一作Martin Reck",
        "通讯Julie Brahmer",
      ]);
      assert.deepEqual(said("venue"), [
        "New England Journal of Medicine",
        "2016",
      ]);
      assert.deepEqual(part("byline").title.split("\n"), [
        PAPERS[0].authors.join(", "),
        "通讯作者 Julie Brahmer",
      ]);
      assert.deepEqual(said("facts"), ["医学1区", "IF 78.5", "被引 8,917"]);
      assert.equal(
        part("facts").querySelector(".refs-figures > span").title,
        "被引次数，来自 OpenAlex\n参考文献数，来自 OpenAlex: 1",
      );
      assert.equal(text(part("reason")), "OpenAlex 推荐第 2 位");
      assert.deepEqual(buttons("links"), ["论文页面", "谷歌学术"]);
      assert.deepEqual(buttons("actions"), [
        "加入文库",
        "查看它的引文脉络",
        "在 PDF 中定位第 1 条",
      ]);
      assert.equal(ref.citationCount, 8917, "the row can show it, too");
    },
  ],
  [
    "who did the work and answers for it, too, is named once",
    async () => {
      const ref = listed(OWN.doi);
      const app = await stage([ref]);
      await app.open(ref);
      assert.deepEqual(app.said("byline"), ["一作 · 通讯Hossein Borghaei"]);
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
      assert.equal(
        app.part("section").querySelector("b").title,
        "来自 OpenAlex",
      );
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
    "an abstract can be translated and turned back, and the choice stays",
    async () => {
      const ref = listed("10.1/reck");
      const app = await stage([ref]);
      const { click, button, card, settle, open } = app;
      const asked = [];
      app.translator(async (source, options) => {
        asked.push(source);
        assert.equal(options.pluginID, "refs@zotero-refs.app");
        return {
          status: "success",
          result: "**背景**：需要。方法：试验。结果：P<0.001。结论：随访。",
        };
      });
      await open(ref);
      assert.deepEqual(asked, [], "opening a card translates no abstract");
      click(button("翻译"));
      assert.ok(button("停止"));
      await settle();
      assert.deepEqual(asked, [
        "Background: Need.\n\nMethods: Trial.\n\nResults: P<0.001; literal <script> stays text.\n\nConclusions: Follow-up.",
      ]);
      assert.deepEqual(
        paragraphs(app).map(([heading]) => heading),
        ["背景", "方法", "结果", "结论"],
      );
      assert.match(said(app, "section"), /Translate for Zotero/);
      click(button("复制"));
      assert.match(app.asked.copied.at(-1), /背景/, "what is read is copied");
      click(button("原文"));
      assert.equal(paragraphs(app)[0][0], "Background");
      click(button("翻译"));
      assert.equal(paragraphs(app)[0][0], "背景");
      card.close();
      await open(ref);
      assert.equal(paragraphs(app)[0][0], "背景");
      assert.equal(asked.length, 1);
      click(button("重译"));
      await settle();
      assert.equal(asked.length, 2);
    },
  ],
  [
    "a title is translated below the original when the card rests, with the next ones",
    async () => {
      const refs = [
        listed("10.1/reck"),
        listed("10.1/gandhi"),
        listed(undefined, { title: "中文标题不用翻译" }),
      ];
      const app = await stage(refs, {
        prefs: { "extensions.zotero.refs.translateTitles": true },
      });
      const { microsoft, open, settle, part, card, click } = app;
      microsoft.answer = (text) => `译 ${text.length}`;
      card.toggle(refs[0]);
      assert.equal(text(part("translation")), "正在翻译题名…");
      await settle(40);
      assert.deepEqual(microsoft.asked, [], "someone may only pass by");
      await settle(300);
      assert.equal(text(part("title")), PAPERS[0].title, "never replaced");
      assert.equal(text(part("translation")), `译 ${PAPERS[0].title.length}`);
      assert.equal(part("translation").title, "译文来自微软翻译");
      assert.deepEqual(microsoft.asked.flat().sort(), [
        PAPERS[1].title,
        PAPERS[0].title,
      ]);
      const { length } = microsoft.asked;
      // The next one is there already.
      card.close();
      card.toggle(refs[1]);
      assert.equal(text(part("translation")), `译 ${PAPERS[1].title.length}`);
      // A command click puts it away and back, a plain one selects.
      click(part("title"));
      assert.equal(part("translation").hidden, false);
      click(part("title"), { metaKey: true });
      assert.equal(part("translation").hidden, true);
      card.close();
      card.toggle(refs[1]);
      assert.equal(part("translation").hidden, true, "it stays so");
      click(part("title"), { metaKey: true });
      assert.equal(part("translation").hidden, false);
      card.close();
      await open(refs[2]);
      await settle(300);
      assert.equal(part("translation").hidden, true);
      assert.equal(microsoft.asked.length, length, "nobody was asked again");
    },
  ],
  [
    "a title that nobody translated can be asked for, and no title is asked for by passing",
    async () => {
      const refs = [listed("10.1/reck"), listed("10.1/gandhi")];
      const app = await stage(refs, {
        prefs: { "extensions.zotero.refs.translateTitles": true },
      });
      const { microsoft, card, settle, part, click, button } = app;
      card.toggle(refs[0]);
      await settle(100);
      card.close();
      await settle(300);
      assert.deepEqual(microsoft.asked, []);
      card.toggle(refs[0]);
      await settle(300);
      assert.match(text(part("translation")), /^翻译失败/);
      microsoft.answer = () => "译文";
      click(button("重译"));
      await settle();
      assert.equal(text(part("translation")), "译文");
    },
  ],
  [
    "a service that can cost money translates a title only for who asks it",
    async () => {
      const ref = listed("10.1/reck");
      const app = await stage([ref], {
        prefs: { "extensions.zotero.refs.translateTitles": true },
      });
      const { open, settle, part, click, button } = app;
      let asked = 0;
      app.translator(async () => {
        asked++;
        return { status: "success", result: "付费的译文" };
      });
      await open(ref);
      await settle(300);
      assert.match(text(part("translation")), /^翻译失败/);
      assert.equal(asked, 0);
      click(button("用 Translate for Zotero 翻译"));
      await settle();
      assert.equal(text(part("translation")), "付费的译文");
      assert.equal(asked, 1);
    },
  ],
  [
    "a printed citation is translated only for who asks, and a title kept in Extra is used",
    async () => {
      const nameless = listed(undefined, {
        text: "[3] Smith A. An unknown trial of the drug. 2015.",
        title: undefined,
      });
      const ref = listed("10.1/reck");
      const app = await stage([nameless, ref], {
        prefs: { "extensions.zotero.refs.translateTitles": true },
      });
      const { microsoft, open, settle, part, card, click, holdings } = app;
      microsoft.answer = () => "译文";
      await open(nameless);
      await settle(1000);
      assert.deepEqual(microsoft.asked, []);
      click(part("title"), { metaKey: true });
      await settle();
      assert.equal(text(part("translation")), "译文");
      card.close();
      const { length } = microsoft.asked;
      const own = app.paper({
        title: ref.title,
        DOI: "10.1/reck",
        extra: "Rating: 4\ntitleTranslation: 库里的译名\nRemark: x",
      });
      app.Notifier.trigger("add", "item", [own.id]);
      await holdings.takeStock(app.list);
      await open(ref);
      await settle(300);
      assert.equal(text(part("translation")), "库里的译名");
      assert.equal(microsoft.asked.length, length);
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
      assert.ok(button("停止"));
      assert.match(said(app, "progress"), /^等待 Translate for Zotero 回应/);
      finish({
        status: "success",
        result: "背景：需要。方法：试验。结果：完整。结论：随访。",
      });
      await settle();
      assert.equal(paragraphs(app)[0][0], "背景");
      assert.equal(calls, 1);
    },
  ],
  [
    "what a service writes is seen as it comes, in the same card",
    async () => {
      const ref = listed("10.1/reck");
      const app = await stage([ref]);
      const { click, button, settle, open, part } = app;
      let task;
      app.translator(() => {});
      Object.assign(app.window.Zotero.PDFTranslate, {
        data: {
          translate: {
            services: {
              getAllServices: () => [{ id: "gpt" }],
              getServiceNameByID: () => "DeepSeek",
              runTranslationTask: (given) => {
                task = given;
                return new Promise((resolve) => (task.end = resolve));
              },
            },
          },
        },
      });
      await open(ref);
      click(button("翻译"));
      assert.match(said(app, "progress"), /^等待 DeepSeek 回应，0 秒/);
      await settle();
      assert.equal(paragraphs(app)[0][0], "Background", "still to be read");
      task.result = "背景：需要。";
      await settle(200);
      assert.deepEqual(paragraphs(app), [["背景", "背景 需要。"]]);
      const counted = part("progress").firstChild;
      const first = app.part("prose").firstChild;
      task.result = "背景：需要。\n\n方法：";
      await settle(200);
      assert.match(said(app, "progress"), /^DeepSeek 正在翻译，已译 11 字/);
      assert.equal(app.part("prose").firstChild, first);
      // A button that is made anew each second misses clicks.
      assert.equal(part("progress").firstChild, counted);
      click(button("停止"));
      assert.equal(paragraphs(app)[0][0], "Background");
      assert.equal(said(app, "progress"), "已停止翻译。");
      task.end();
    },
  ],
  [
    "who reads the language of the paper is offered no translation",
    async () => {
      const ref = listed("10.1/english");
      const app = await stage([ref]);
      app.window.Zotero.locale = "en-US";
      await app.open(ref);
      assert.deepEqual(app.buttons("section"), ["复制"]);
      assert.equal(app.part("title").title, "");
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
      finish({ status: "success", result: "译文不该出现在别的摘要里。" });
      await settle();
      assert.deepEqual(paragraphs(app), [
        [undefined, "Different source abstract."],
      ]);
      assert.ok(button("翻译"));
    },
  ],
  [
    "when the chosen service fails Microsoft stands in, and when it fails too that is said",
    async () => {
      const ref = listed("10.1/reck");
      const app = await stage([ref]);
      const { click, button, settle, open, microsoft, card } = app;
      app.translator(async () => {
        throw new Error("a key that nobody may see");
      });
      await open(ref);
      click(button("翻译"));
      await settle();
      assert.match(said(app, "progress"), /^翻译失败/);
      assert.equal(paragraphs(app)[0][0], "Background");
      assert.ok(button("翻译"), "it can be tried again");
      microsoft.answer = () => "背景：微软的译文。";
      click(button("翻译"));
      await settle();
      assert.equal(paragraphs(app)[0][0], "背景");
      assert.match(said(app, "progress"), /已改用微软翻译/);
      card.close();
      // The user doesn't want it here.
      const off = await stage([ref], {
        prefs: {
          "extensions.zotero.refs.ctrlClickTranslate": false,
          "extensions.zotero.refs.translateTitles": true,
        },
      });
      off.microsoft.answer = () => "Never";
      await off.open(ref);
      await off.settle(300);
      assert.deepEqual(off.buttons("section"), ["复制"]);
      assert.equal(off.part("title").title, "");
      assert.equal(off.part("translation").hidden, true);
      assert.deepEqual(off.microsoft.asked, []);
    },
  ],
  [
    "a long abstract shows whole lines, as many as there is room for, and the rest on a click",
    async () => {
      const ref = listed("10.1/reck");
      const app = await stage([ref]);
      const { window, button, click, part, card, open } = app;
      // 20 lines of 20 pixels, and 300 pixels of everything else.
      window.Range.prototype.getClientRects = function () {
        const [first] = app.part("prose").querySelectorAll("strong");
        if (!first.contains(this.startContainer)) return [];
        return Array.from({ length: 20 }, (_, at) => ({
          bottom: at * 20 + 17,
          height: 14,
        }));
      };
      Object.defineProperty(window.HTMLElement.prototype, "offsetHeight", {
        configurable: true,
        get: () => 300,
      });
      window.innerHeight = 516;
      await open(ref);
      const high = () => parseFloat(part("prose").style.maxHeight);
      // (500 - 300) / 20
      assert.ok(Math.abs(high() - 199.1) < 0.01, `${high()}`);
      click(button("展开，还有 10 行"));
      assert.equal(part("prose").style.maxHeight, "");
      assert.ok(button("收起"));
      card.close();
      await open(ref);
      assert.ok(button("收起"), "as it was chosen last");
      click(button("收起"));
      click(part("prose").firstChild);
      assert.ok(button("收起"), "the text itself opens it, too");
      click(button("收起"));
      window.innerHeight = 300;
      window.dispatchEvent(new window.Event("resize"));
      assert.ok(button("展开，还有 13 行"), "seven at the least");
      window.innerHeight = 900;
      window.dispatchEvent(new window.Event("resize"));
      assert.equal(part("more").hidden, false);
      Object.defineProperty(window.HTMLElement.prototype, "offsetHeight", {
        configurable: true,
        get: () => 200,
      });
      window.dispatchEvent(new window.Event("resize"));
      assert.equal(part("more").hidden, true, "all of it is there");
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
