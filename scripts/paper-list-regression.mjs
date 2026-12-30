import assert from "node:assert/strict";
import { runAll, screen, text } from "./lib/screen.mjs";

/** What a list of papers shows, and how the pointer and the keys move in it. */
const MODULES = {
  arrange: "model/arrange",
  holdings: "model/holdings",
  library: "core/libmatch",
  subject: "core/subject",
  listbox: "ui/listbox",
  row: "ui/paperRow",
  words: "ui/paperText",
  notices: "ui/notices",
};

const ref = (fields = {}) => ({ identifiers: {}, authors: [], ...fields });
const reck = (more = {}) =>
  ref({
    title: "Pembrolizumab versus Chemotherapy for PD-L1–Positive NSCLC",
    authors: ["Martin Reck", "Delvys Rodríguez-Abreu"],
    year: "2016",
    primaryVenue: "N Engl J Med",
    source: "crossref",
    number: 11,
    citationCount: 9120,
    identifiers: { DOI: "10.1056/nejmoa1606774" },
    ...more,
  });

/** A list of papers with the rows of the side pane. */
function papers(app, refs, options = {}) {
  const host = app.paper({ title: "Host", DOI: "10.1/host" });
  const list = {
    subject: app.subject.itemSubject(host),
    refs,
    loading: false,
    views: new Set(),
  };
  const log = [];
  const number = (one) => app.words.numberOf(one, refs.indexOf(one));
  const box = new app.listbox.ListBox(app.document, "参考文献", {
    draw: (one) =>
      app.row.paperRow(app.document, one, {
        number,
        linkable: true,
        editable: true,
        ...options,
      }),
    choose: (by, one) => log.push(["choose", by, refs.indexOf(one)]),
    open: (one) => log.push(["open", refs.indexOf(one)]),
    act: (name, one) => log.push(["act", name, refs.indexOf(one)]),
    menu: (at) => log.push(["menu", "nodeType" in at ? "row" : "pointer"]),
    hover: (one) => log.push(["hover", one && refs.indexOf(one)]),
    key: ({ key }) => key === "F2" && log.push(["key", key]) > 0,
  });
  list.views.add({
    live: () => box.element.isConnected,
    update: () => box.update(),
  });
  app.document.body.append(box.element);
  box.show(refs);
  return {
    host,
    list,
    box,
    take: () => log.splice(0),
    row: (at) => box.viewOf(refs[at]).element,
    chosen: () => box.selection.all().map((one) => refs.indexOf(one)),
  };
}

const many = (count) =>
  Array.from({ length: count }, (_, at) =>
    ref({
      title: `Paper number ${at + 1}`,
      number: at + 1,
      source: "crossref",
    }),
  );

const tests = [
  [
    "sorting and narrowing never touch the list, and unknown goes last",
    async () => {
      const { arrange } = await screen(MODULES);
      const refs = [
        ref({ title: "a", citationCount: 3, year: "2018" }),
        ref({ title: "b", year: "2020", publishDate: "2020-05-02" }),
        ref({ title: "c", citationCount: 40, publishDate: "2020-11" }),
        ref({ title: "d", citationCount: 0 }),
        ref({ title: "e", citationCount: 40, year: "2020" }),
      ];
      const before = [...refs];
      const mentions = new Map([
        [refs[1], 4],
        [refs[3], 1],
      ]);
      const knowledge = {
        held: (one) => [true, false, undefined, false, true][refs.indexOf(one)],
        mentions: (one) => mentions.get(one),
        text: (one) => `${one.title} ${one.year ?? ""} Müller 免疫治疗`,
      };
      const names = (change) =>
        arrange
          .arrange(refs, { ...arrange.PLAIN, ...change }, knowledge)
          .map((one) => one.title)
          .join("");
      assert.equal(names({}), "abcde");
      // 0 citations is an answer, no count is not
      assert.equal(names({ order: "cited" }), "ceadb");
      assert.equal(names({ order: "newest" }), "cbead");
      assert.equal(names({ order: "mentioned" }), "bdace");
      assert.equal(names({ only: "held" }), "ae");
      assert.equal(names({ only: "absent" }), "bd", "not asked yet is neither");
      assert.equal(names({ words: "müller 2020" }), "be");
      assert.equal(names({ words: "免疫，2018" }), "a");
      assert.equal(names({ words: "nothing" }), "");
      assert.deepEqual(refs, before);
    },
  ],
  [
    "a row says who, when, how often cited and where, and no more than is known",
    async () => {
      const app = await screen(MODULES);
      const refs = [
        reck(),
        ref({ text: "[12] Smith J. Some printed line. 2009.", number: 12 }),
        reck({ citationCount: undefined, year: undefined, number: undefined }),
        reck({ citationCount: 0, primaryVenue: undefined, retracted: true }),
      ];
      const { row, box } = papers(app, refs);
      const facts = (at) =>
        [...row(at).querySelectorAll(".refs-row-facts > span")].map(text);
      assert.equal(text(row(0).querySelector(".refs-row-number")), "11");
      assert.equal(
        text(row(0).querySelector(".refs-row-title")),
        "Pembrolizumab versus Chemotherapy for PD-L1–Positive NSCLC",
      );
      assert.deepEqual(facts(0), ["Reck 2016", "被引 9,120", "N Engl J Med"]);
      // The printed citation stands in for a title nobody recognised.
      assert.ok(row(1).classList.contains("is-printed"));
      assert.match(
        text(row(1).querySelector(".refs-row-title")),
        /^Smith J\. Some printed line\. 2009\.?$/,
      );
      assert.deepEqual(facts(1), ["没认出题名，先照原文显示"]);
      assert.deepEqual(facts(2), ["Reck", "N Engl J Med"]);
      assert.equal(text(row(2).querySelector(".refs-row-number")), "3");
      assert.deepEqual(facts(3), ["已撤稿", "Reck 2016", "被引 0"]);
      assert.match(
        row(3).getAttribute("aria-label"),
        /^11\. Pembrolizumab.*已撤稿\. Reck 2016\. 被引 0$/,
      );
      // Found out later: only the rows with news are drawn again.
      const [title, other] = [0, 2].map((at) => row(at).firstElementChild);
      refs[2].citationCount = 9120;
      box.update();
      assert.equal(row(0).firstElementChild, title);
      assert.notEqual(row(2).firstElementChild, other);
      assert.deepEqual(facts(2), ["Reck", "被引 9,120", "N Engl J Med"]);
    },
  ],
  [
    "numbers are only shown where they are the printed ones",
    async () => {
      const app = await screen(MODULES);
      const { numberOf } = app.words;
      assert.equal(numberOf(reck({ number: 7 }), 0), "7");
      assert.equal(numberOf(reck({ number: undefined }), 4), "5");
      assert.equal(numberOf(reck({ source: "openalex" }), 0), "");
      assert.equal(numberOf(reck({ source: "semanticscholar" }), 0), "");
      // read from the PDF and only described by OpenAlex
      assert.equal(numberOf(reck({ source: "openalex", page: 8 }), 0), "11");
      assert.equal(numberOf(reck({ tags: [{ text: "API" }] }), 0), "");
      // A number is a way into the PDF once its place there is known.
      const { row, take } = papers(app, [reck(), reck({ page: 8, y: 300 })]);
      assert.equal(row(0).querySelector("[data-act=number]"), null);
      const number = row(1).querySelector("[data-act=number]");
      assert.equal(number.title, "在 PDF 里看第 11 条");
      app.click(number.firstElementChild);
      assert.deepEqual(take(), [["act", "number", 1]]);
    },
  ],
  [
    "the end of a row says whether the paper is in the library",
    async () => {
      const app = await screen(MODULES);
      const kinds = [];
      const slot = (element) =>
        element.querySelector(".refs-row-slot").className.match(/is-(\w+)/)[1];
      const refs = [
        reck(),
        reck({ identifiers: { DOI: "10.1/linked" } }),
        reck({ identifiers: { DOI: "10.1/there" } }),
      ];
      const { row, list, host, box, take } = papers(app, refs);
      const linked = app.paper({ title: "Linked", DOI: "10.1/linked" });
      const there = app.paper({ title: "There", DOI: "10.1/there" });
      app.relate(host, linked);
      // Before the library was asked nothing is claimed, and nothing offered.
      kinds.push(refs.map((_, at) => slot(row(at))));
      await app.holdings.takeStock(list);
      kinds.push(refs.map((_, at) => slot(row(at))));
      assert.deepEqual(kinds, [
        ["unknown", "unknown", "unknown"],
        ["add", "held", "link"],
      ]);
      const tip = (at) => row(at).querySelector(".refs-row-slot").title;
      assert.deepEqual([0, 1, 2].map(tip), [
        "加入文库并关联",
        "已在文库",
        "和本文关联",
      ]);
      app.click(row(0).querySelector("[data-act=slot] *"));
      assert.deepEqual(take(), [["act", "slot", 0]]);
      const finish = app.holdings.beginWork(list, refs[0]);
      assert.equal(slot(row(0)), "working");
      assert.equal(row(0).querySelector("[data-act=slot]"), null);
      await finish();
      assert.equal(slot(row(0)), "add");
      // Zest tells how far the user got with it.
      app.window.Zotero.Zest = {
        api: {
          readStatus: (item) => (item === linked ? "In Progress" : ""),
          readingProgress: () => 40,
        },
      };
      box.update();
      assert.equal(tip(1), "已在文库 · 在读");
      const mark = row(1).querySelector(".refs-status");
      assert.ok(mark.classList.contains("is-reading"));
      assert.equal(mark.style.getPropertyValue("--refs-share"), "40%");
      // The library went on: linked elsewhere, moved to the trash.
      app.relate(host, there);
      linked.deleted = true;
      app.library.libraryIndex.invalidate();
      app.holdings.libraryChanged();
      await app.settle(420);
      assert.deepEqual(
        [0, 1, 2].map((at) => slot(row(at))),
        ["add", "add", "held"],
      );
    },
  ],
  [
    "without a library item or without write access less is offered",
    async () => {
      const app = await screen(MODULES);
      const { slotOf } = app.row;
      const refs = [reck(), reck({ identifiers: { DOI: "10.1/there" } })];
      app.paper({ title: "There", DOI: "10.1/there" });
      const { list } = papers(app, refs);
      await app.holdings.takeStock(list);
      const kinds = (linkable, editable) =>
        refs.map((one) => slotOf(one, { linkable, editable }).kind);
      assert.deepEqual(kinds(true, true), ["add", "link"]);
      assert.deepEqual(kinds(false, true), ["add", "held"]);
      assert.deepEqual(kinds(true, false), ["unknown", "held"]);
      assert.equal(
        slotOf(refs[0], { linkable: false, editable: true }).tip,
        "加入文库",
      );
    },
  ],
  [
    "one click chooses, two open, and other keys choose more",
    async () => {
      const app = await screen(MODULES);
      const { row, box, take, chosen } = papers(app, many(6));
      app.click(row(1).querySelector(".refs-row-title"));
      assert.deepEqual(take(), [["choose", "pointer", 1]]);
      assert.deepEqual(chosen(), [1]);
      assert.equal(row(1).getAttribute("aria-selected"), "true");
      assert.equal(
        box.element.getAttribute("aria-activedescendant"),
        row(1).id,
      );
      // the browser reports a double click as two clicks and a dblclick
      app.click(row(1), { detail: 2 });
      app.click(row(1), { type: "dblclick", detail: 2 });
      assert.deepEqual(take(), [["open", 1]]);
      app.click(row(3), { metaKey: true });
      assert.deepEqual(chosen(), [1, 3]);
      app.click(row(1), { metaKey: true });
      assert.deepEqual(chosen(), [3]);
      app.click(row(5), { shiftKey: true });
      assert.deepEqual(chosen(), [1, 2, 3, 4, 5]);
      take();
      // On a Mac a click with Ctrl is a right click: the menu, not a choice.
      app.click(row(0), { ctrlKey: true });
      assert.deepEqual(take(), []);
      app.click(row(2), { type: "contextmenu", button: 2 });
      assert.deepEqual(take(), [["menu", "pointer"]]);
      assert.deepEqual(chosen(), [1, 2, 3, 4, 5], "the menu is for all chosen");
      app.click(row(0), { type: "contextmenu", button: 2 });
      assert.deepEqual(take(), [
        ["choose", "pointer", 0],
        ["menu", "pointer"],
      ]);
      // Small buttons do their own thing.
      app.click(row(4).querySelector("[data-act=copy] *"));
      app.click(row(4).querySelector("[data-act=copy]"), { type: "dblclick" });
      assert.deepEqual(take(), [["act", "copy", 4]]);
      assert.deepEqual(chosen(), [0]);
    },
  ],
  [
    "everything can be done with the keyboard",
    async () => {
      const app = await screen(MODULES);
      const { row, box, take, chosen } = papers(app, many(30));
      // The ring around the row is for those who use the keys.
      const ring = () => box.element.classList.contains("is-keyed");
      app.click(row(0), { type: "mousedown" });
      assert.equal(app.document.activeElement, box.element);
      assert.equal(ring(), false);
      app.press("x");
      assert.ok(ring());
      box.element.blur();
      box.element.focus();
      assert.ok(ring());
      assert.ok(row(0).classList.contains("is-active"));
      assert.deepEqual(chosen(), [], "the focus alone chooses nothing");
      const press = (key, init) => app.press(key, init).defaultPrevented;
      assert.ok(press("ArrowDown"));
      assert.deepEqual(take(), [["choose", "keyboard", 1]]);
      assert.equal(app.window.scrolledTo, row(1));
      press("PageDown");
      press("ArrowUp");
      assert.deepEqual(chosen(), [10]);
      press("ArrowDown", { shiftKey: true });
      press("ArrowDown", { shiftKey: true });
      assert.deepEqual(chosen(), [10, 11, 12]);
      press("End");
      assert.deepEqual(chosen(), [29]);
      press("ArrowDown");
      assert.deepEqual(chosen(), [29]);
      press("Home");
      take();
      press("Enter");
      press("F2");
      press("F10", { shiftKey: true });
      press("ContextMenu");
      assert.deepEqual(take(), [
        ["open", 0],
        ["key", "F2"],
        ["menu", "row"],
        ["menu", "row"],
      ]);
      press("a", { metaKey: true });
      assert.equal(chosen().length, 30);
      // What means nothing here stays Zotero's: ⌘F, and letters.
      assert.equal(press("f", { metaKey: true }), false);
      assert.equal(press("x"), false);
      assert.equal(press("ArrowDown", { metaKey: true }), false);
      assert.equal(press("ArrowDown", { isComposing: true }), false);
    },
  ],
  [
    "a list that is sorted, narrowed or longer keeps its rows",
    async () => {
      const app = await screen(MODULES);
      const refs = many(8);
      const { box, chosen, take, list } = papers(app, refs);
      const element = (at) => box.viewOf(refs[at]).element;
      const first = refs.map((_, at) => element(at));
      box.select(refs[2], refs[4]);
      assert.equal(app.window.scrolledTo, first[2]);
      let moved = 0;
      new app.window.MutationObserver((records) => {
        moved += records.reduce((sum, one) => sum + one.addedNodes.length, 0);
      }).observe(box.element, { childList: true });
      assert.equal(box.show([...refs].reverse()), true);
      assert.deepEqual(
        [...box.element.children],
        [...first].reverse(),
        "the same elements in another order",
      );
      assert.deepEqual(chosen(), [4, 2], "in the order they are shown in");
      await app.settle();
      moved = 0;
      // One row is gone, one is new: nothing else moves.
      const fresh = ref({ title: "New one" });
      box.show(refs);
      await app.settle();
      moved = 0;
      box.show([...refs.slice(0, 6), fresh, refs[7]]);
      await app.settle();
      assert.equal(moved, 1);
      assert.equal(box.element.children.length, 8);
      assert.deepEqual(chosen(), [2, 4]);
      // A chosen row that is gone is reported, so its card can go, too.
      assert.equal(box.show([refs[0], refs[4]]), false);
      assert.deepEqual(box.selection.all(), [refs[4]]);
      assert.equal(box.viewOf(refs[2]), undefined);
      take();
      assert.equal(list.refs.length, 8);
    },
  ],
  [
    "headings stand before their rows and are not rows themselves",
    async () => {
      const app = await screen(MODULES);
      const refs = many(4);
      const { box, take } = papers(app, refs);
      const head = app.document.createElement("div");
      head.className = "refs-group";
      head.textContent = "PDF 里没读到，网上查到 2 条";
      box.show(refs, new Map([[refs[2], head]]));
      assert.equal(box.element.children[2], head);
      take();
      app.click(head);
      app.click(head, { type: "contextmenu" });
      assert.deepEqual(take(), []);
      box.show(refs);
      assert.equal(head.isConnected, false);
    },
  ],
  [
    "a long list is there at once and complete soon after",
    async () => {
      const app = await screen(MODULES);
      const refs = many(400);
      const { box } = papers(app, []);
      box.show(refs);
      assert.equal(box.element.children.length, 60);
      // Jumping far ahead doesn't wait for the slices.
      box.select(refs[350]);
      assert.equal(box.element.children.length, 400);
      box.show(refs.slice(0, 200));
      assert.equal(box.element.children.length, 200);
      const { box: other } = papers(app, []);
      other.show(many(150));
      await app.settle(60);
      assert.equal(other.element.children.length, 150);
      const { box: gone } = papers(app, []);
      gone.show(many(150));
      gone.dispose();
      await app.settle(60);
      assert.equal(gone.element.children.length, 60);
    },
  ],
  [
    "a citation is corrected where it stands",
    async () => {
      const app = await screen(MODULES);
      const { row, box, take } = papers(app, many(2));
      const { editRow, flashCopied } = app.row;
      const answers = [];
      const open = (value = "Smith J.  A title. 2009") => {
        editRow(row(0), value, (changed) => answers.push(changed));
        return row(0).querySelector("textarea");
      };
      let field = open();
      assert.equal(app.document.activeElement, field);
      assert.equal(field.value, "Smith J.  A title. 2009");
      // Keys and clicks in the field are the field's.
      for (const key of ["ArrowDown", "a", "F2"]) app.press(key, {}, field);
      app.click(field);
      app.click(field, { type: "dblclick" });
      assert.deepEqual(take(), []);
      box.update();
      assert.ok(field.isConnected, "news about the paper don't close it");
      // Enter that ends an input method's word doesn't end the edit.
      app.press("Enter", { isComposing: true }, field);
      app.press("Enter", { shiftKey: true }, field);
      assert.deepEqual(answers, []);
      app.press("Enter", {}, field);
      assert.deepEqual(answers.splice(0), [undefined], "nothing was changed");
      assert.equal(row(0).querySelector("textarea"), null);
      field = open();
      field.value = "Smith J. A better\n title. 2009";
      app.press("Enter", {}, field);
      assert.deepEqual(answers.splice(0), ["Smith J. A better title. 2009"]);
      field = open();
      field.value = "x";
      app.press("Escape", {}, field);
      field = open();
      field.value = "  ";
      app.press("Enter", {}, field);
      assert.deepEqual(answers.splice(0), [undefined, undefined]);
      field = open();
      field.value = "Left the field";
      box.element.focus();
      assert.deepEqual(answers.splice(0), ["Left the field"]);
      // Copying is confirmed on the button itself.
      flashCopied(row(1));
      assert.ok(row(1).classList.contains("is-copied"));
      assert.ok(row(1).querySelector("[data-act=copy] .refs-icon-check"));
      await app.settle(1500);
      assert.equal(row(1).classList.contains("is-copied"), false);
      assert.ok(row(1).querySelector("[data-act=copy] .refs-icon-copy"));
    },
  ],
  [
    "the pointer is reported once for each row it reaches",
    async () => {
      const app = await screen(MODULES);
      const refs = many(3);
      const { row, box, take } = papers(app, refs);
      const over = (element) => app.click(element, { type: "mouseover" });
      over(row(0));
      over(row(0).querySelector(".refs-row-title"));
      over(row(2));
      app.click(box.element, { type: "mouseleave", bubbles: false });
      over(row(1));
      box.show([refs[0]]);
      assert.deepEqual(take(), [
        ["hover", 0],
        ["hover", 2],
        ["hover", undefined],
        ["hover", 1],
        ["hover", undefined],
      ]);
    },
  ],
  [
    "a notice says one thing, can be answered, and goes when it has been read",
    async () => {
      const app = await screen(MODULES);
      const { document } = app;
      const below = document.createElement("div");
      const stack = new app.notices.NoticeStack(document, below);
      const { element } = stack;
      assert.equal(stack.inSight(), false);
      document.body.append(element, below);
      assert.equal(stack.inSight(), true);
      const lines = () => [...element.children].map(text);
      let ran = "";
      const task = (done, action) => ({
        kind: "busy",
        text: `正在加入文库 ${done} / 36`,
        progress: done / 36,
        action,
      });
      stack.show("task", task(0, { label: "停止", run: () => (ran += "a") }));
      const drawn = element.firstElementChild;
      stack.show("task", task(18, { label: "停止", run: () => (ran += "b") }));
      assert.equal(element.firstElementChild, drawn, "it only counts on");
      assert.deepEqual(lines(), ["正在加入文库 18 / 36停止"]);
      assert.equal(
        drawn
          .querySelector(".refs-notice-bar")
          .style.getPropertyValue("--refs-done"),
        "50%",
      );
      app.click(drawn.querySelector("button"));
      assert.equal(ran, "b", "always the latest step");
      stack.show("other", { kind: "error", text: "连不上", closable: true });
      assert.equal(element.children[1].getAttribute("role"), "alert");
      stack.show("task", {
        kind: "done",
        text: "加入了 36 篇",
        closable: true,
      });
      assert.deepEqual(lines(), ["加入了 36 篇", "连不上"], "in its own place");
      app.click(element.children[1].querySelector("button"));
      assert.deepEqual(lines(), ["加入了 36 篇"]);
      stack.clear();
      assert.deepEqual(lines(), []);
    },
  ],
];

await runAll(tests);
