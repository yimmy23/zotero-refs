import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { runAll, screen, text } from "./lib/screen.mjs";

/** What can be done with papers of a list, and how it is reported. */
const MODULES = {
  actions: "ui/actions",
  holdings: "model/holdings",
  importer: "core/importer",
  library: "core/libmatch",
  listbox: "ui/listbox",
  menus: "ui/menu",
  notices: "ui/notices",
  row: "ui/paperRow",
  subject: "core/subject",
  words: "ui/paperText",
};

const COLLECTIONS = [
  [1, "免疫治疗"],
  [2, "肺癌"],
  [3, "小细胞", 2],
];

const paper = (number, more = {}) => ({
  title: `Trial number ${number}`,
  authors: [`Author${number} Test`],
  year: String(2000 + number),
  number,
  source: "crossref",
  text: `[${number}] Test A. Trial number ${number}. ${2000 + number}.`,
  identifiers: { DOI: `10.1000/trial.${number}` },
  ...more,
});

const PLACE = {};

/** A paper's list on screen, with everything its actions need. */
async function stage(refs, { host = {}, ...options } = {}) {
  const app = await screen(MODULES, { collections: COLLECTIONS, ...options });
  app.library.libraryIndex.register();
  const item =
    host && app.paper({ title: "Host paper", DOI: "10.1/host" }, { ...host });
  const list = {
    subject: item
      ? app.subject.itemSubject(item)
      : app.subject.refSubject(paper(99), 1),
    refs,
    loading: false,
    views: new Set(),
  };
  let here = true;
  let place;
  const box = new app.listbox.ListBox(app.document, "参考文献", {
    draw: (ref) =>
      app.row.paperRow(app.document, ref, {
        number: (one) => app.words.numberOf(one, refs.indexOf(one)),
        linkable: !!item,
        editable: true,
      }),
    open() {},
    act() {},
    menu() {},
  });
  const notices = new app.notices.NoticeStack(app.document, box.element);
  app.document.body.append(notices.element, box.element);
  list.views.add({
    live: () => box.element.isConnected,
    update: () => box.show([...refs]),
  });
  box.show(refs);
  place = {
    ...PLACE,
    list,
    element: box.element,
    notices,
    current: () => here,
    point: (wanted) => box.select(...wanted),
    copied: (wanted) =>
      wanted.forEach((ref) => app.row.flashCopied(box.viewOf(ref).element)),
    number: (ref) => app.words.numberOf(ref, refs.indexOf(ref)),
    ...options.place,
  };
  await app.holdings.takeStock(list);
  return {
    ...app,
    host: item,
    list,
    box,
    place,
    leave: () => (here = false),
    /** The notices, each with its buttons in brackets. */
    said: () =>
      [...notices.element.children].map((notice) =>
        [
          text(notice.querySelector(".refs-notice-text")),
          ...[...notice.querySelectorAll("button")].map(
            (button) =>
              `[${text(button) || button.getAttribute("aria-label")}]`,
          ),
        ].join(" "),
      ),
    press: (label) => {
      const button = [...notices.element.querySelectorAll("button")].find(
        (one) => (text(one) || one.getAttribute("aria-label")) === label,
      );
      assert.ok(button, `a button ${label}`);
      app.click(button);
    },
    slots: () =>
      refs.map(
        (ref) =>
          box
            .viewOf(ref)
            .element.querySelector(".refs-row-slot")
            .className.match(/is-(\w+)/)[1],
      ),
    created: () =>
      [...app.items.values()].filter(
        ({ fields }) => /trial/i.test(fields.DOI ?? "") && !fields.old,
      ),
  };
}

/** Wait until something is so, however many steps that takes. */
async function until(test) {
  for (let turn = 0; turn < 400; turn++) {
    if (test()) return;
    await wait(5);
  }
  assert.fail(`never: ${test}`);
}

const tests = [
  [
    "one click adds a paper, files and links it, and one click takes it back",
    async () => {
      const app = await stage([paper(1), paper(2)], {
        host: { collections: [1] },
      });
      const { actions, place, list, host } = app;
      await actions.nextStep(place, list.refs[0]);
      const [item] = app.created();
      assert.deepEqual(item.collections, [1]);
      assert.ok(app.library.isRelated(host, item));
      assert.deepEqual(app.said(), ["已加入 Test 2001 并关联 [撤销]"]);
      assert.deepEqual(app.slots(), ["held", "add"]);
      assert.equal(app.asked.questions.length, 0);
      app.press("撤销");
      await until(() => item.deleted && !app.said().length);
      assert.equal(app.library.isRelated(host, item), false);
      await until(() => app.slots()[0] === "add");
    },
  ],
  [
    "a paper the library already has is only linked",
    async () => {
      const app = await stage([paper(1)]);
      const { actions, place, list, host } = app;
      const known = app.paper(
        { title: "Trial number 1", DOI: "10.1000/trial.1", old: true },
        { collections: [2] },
      );
      app.Notifier.trigger("add", "item", [known.id]);
      await app.holdings.takeStock(list);
      assert.deepEqual(app.slots(), ["link"]);
      await actions.nextStep(place, list.refs[0]);
      assert.equal(app.created().length, 0);
      assert.deepEqual(app.said(), ["已关联 Test 2001 [撤销]"]);
      assert.deepEqual(known.collections, [2], "it stays where it was filed");
      // There is nothing left to add: now the button shows it.
      await actions.nextStep(place, list.refs[0]);
      assert.deepEqual(app.asked.selected, [known.id]);
      app.press("撤销");
      await until(() => !app.library.isRelated(host, known));
      assert.equal(known.deleted, false);
      // Choosing a collection files it as well, and undo takes it out again.
      await until(() => !app.said().length);
      await actions.addPapers(place, list.refs, { collections: [1, 2] });
      assert.deepEqual(known.collections, [2, 1]);
      assert.deepEqual(app.said(), ["已加入 Test 2001 并关联 [撤销]"]);
      app.press("撤销");
      await until(() => known.collections.length === 1);
      assert.deepEqual(known.collections, [2]);
    },
  ],
  [
    "many papers: asked first, counted, and stopped between two papers",
    async () => {
      const refs = Array.from({ length: 8 }, (_, at) => paper(at + 1));
      refs[3].retracted = true;
      const app = await stage(refs, { host: { collections: [1] } });
      const { actions, place, list } = app;
      app.answers.push(false);
      await actions.addPapers(place, refs);
      assert.equal(app.created().length, 0);
      const [question] = app.asked.questions;
      assert.equal(question.title, "把 8 篇加入文库？");
      assert.equal(question.yes, "加入 8 篇");
      assert.deepEqual(question.text.split("\n"), [
        "会放进“免疫治疗”，并与本文关联。",
        "PDF 按 Zotero 的设置下载。可以中途停止，已加入的会保留。",
        "其中 1 篇已撤稿。",
      ]);
      const waiting = [];
      app.online.translate = (ids) =>
        new Promise((done) =>
          waiting.push(() => done(app.paper({ title: ids.DOI, ...ids }))),
        );
      const batch = actions.addPapers(place, refs);
      await until(() => waiting.length === 1);
      assert.deepEqual(app.said(), ["正在加入文库 0 / 8 [停止]"]);
      assert.deepEqual(app.slots().slice(0, 2), ["working", "add"]);
      assert.equal(actions.isAdding(list), true);
      // A second batch for the same list would only get in the way.
      await actions.addPapers(place, refs.slice(4));
      assert.equal(app.asked.questions.length, 2);
      waiting.shift()();
      await until(() => waiting.length === 1);
      assert.deepEqual(app.said(), ["正在加入文库 1 / 8 [停止]"]);
      await until(() => app.slots().slice(0, 2).join() === "held,working");
      app.press("停止");
      assert.deepEqual(app.said(), ["正在停止，完成当前这一篇后结束"]);
      waiting.shift()();
      await batch;
      assert.deepEqual(app.said(), [
        "已停止，已加入 2 篇，剩余 6 篇 [撤销] [关闭]",
      ]);
      assert.equal(app.created().length, 2);
      assert.equal(actions.isAdding(list), false);
      assert.deepEqual(
        app.slots(),
        ["held", "held"].concat(Array(6).fill("add")),
      );
      // The retracted one was named in the question, so it isn't asked again.
      app.online.translate = async (ids) =>
        app.paper({ title: ids.DOI, ...ids });
      await actions.addPapers(place, actions.looseOf(place, refs));
      assert.equal(app.asked.questions.length, 3);
      assert.deepEqual(app.slots(), Array(8).fill("held"));
      assert.equal(app.said().at(-1), "已加入 6 篇并关联 [撤销] [关闭]");
    },
  ],
  [
    "what could not be added is named and can be tried again",
    async () => {
      const bare = (number) =>
        paper(number, { authors: [], year: undefined, title: undefined });
      const refs = [paper(1), bare(2), bare(3)];
      const app = await stage(refs);
      const { actions, place } = app;
      let fail = true;
      app.online.translate = async (ids) =>
        ids.DOI.endsWith("1") || !fail
          ? app.paper({ title: ids.DOI, ...ids })
          : null;
      await actions.addPapers(place, [refs[1]]);
      assert.equal(app.said().length, 1);
      assert.match(
        app.said()[0],
        /^未能加入 Test A\. Trial.* \[重试\] \[关闭\]$/,
      );
      fail = false;
      app.press("重试");
      await until(() => app.slots()[1] === "held");
      assert.match(app.said()[0], /^已加入 .* 并关联 \[撤销\]$/);
      fail = true;
      place.notices.clear();
      // Several at once: what worked stays, and the others can be looked at.
      const more = [bare(4), bare(5), bare(6)];
      refs.push(...more);
      app.box.show([...refs]);
      await app.holdings.takeStock(app.list);
      await actions.addPapers(place, more);
      assert.deepEqual(app.said(), ["3 篇均未能加入 [查看这 3 篇] [关闭]"]);
      app.press("查看这 3 篇");
      assert.deepEqual(app.box.selection.all(), more);
      place.notices.clear();
      app.online.translate = async (ids) =>
        /[56]$/.test(ids.DOI) ? null : app.paper({ title: "x", ...ids });
      await actions.addPapers(place, more);
      assert.deepEqual(app.said(), [
        "已加入 1 篇，2 篇失败 [查看这 2 篇] [关闭]",
      ]);
    },
  ],
  [
    "a retracted paper is only added after a warning",
    async () => {
      const app = await stage([paper(1, { retracted: true })]);
      const { actions, place, list } = app;
      app.answers.push(false);
      await actions.nextStep(place, list.refs[0]);
      assert.equal(app.created().length, 0);
      assert.deepEqual(app.asked.questions, [
        {
          kind: "confirm",
          title: "已撤稿",
          text: "这篇文献已撤稿，仍要加入文库吗？",
          yes: undefined,
        },
      ]);
      await actions.nextStep(place, list.refs[0]);
      assert.equal(app.created().length, 1);
      assert.equal(app.asked.questions.length, 2, "asked once per try");
    },
  ],
  [
    "a link can be taken away and put back, and the paper stays",
    async () => {
      const refs = [paper(1), paper(2), paper(3)];
      const app = await stage(refs);
      const { actions, place, host } = app;
      await actions.addPapers(place, refs.slice(0, 2));
      place.notices.clear();
      await actions.unlinkPapers(place, refs);
      assert.deepEqual(app.slots(), ["link", "link", "add"]);
      assert.deepEqual(app.said(), ["已取消 2 篇的关联 [撤销]"]);
      assert.ok(app.created().every(({ deleted }) => !deleted));
      app.press("撤销");
      await until(() => app.slots().join() === "held,held,add");
      assert.ok(
        app.created().every((item) => app.library.isRelated(host, item)),
      );
    },
  ],
  [
    "someone who has moved on is told which paper it was about",
    async () => {
      const app = await stage([paper(1)]);
      const { actions, place, list } = app;
      app.leave();
      await actions.addPapers(place, list.refs);
      assert.deepEqual(app.said(), [
        "《Host paper》：已加入 Test 2001 并关联 [撤销]",
      ]);
      assert.equal(app.asked.windows.length, 0);
      // Nobody can see the list: say it in a window of its own.
      place.notices.element.remove();
      await actions.unlinkPapers(place, list.refs);
      assert.equal(
        app.asked.windows[0].lines[0].text,
        "《Host paper》：已取消与 Test 2001 的关联",
      );
    },
  ],
  [
    "nothing more is linked to an item that has become another paper",
    async () => {
      const refs = [paper(1), paper(2), paper(3)];
      const app = await stage(refs);
      const { actions, place, host } = app;
      app.online.translate = async (ids) => {
        if (ids.DOI.endsWith("2")) host.fields.DOI = "10.1/another";
        return app.paper({ title: "x", ...ids });
      };
      await actions.addPapers(place, refs);
      const [first, second] = app.created();
      assert.equal(app.created().length, 2, "the third one was not tried");
      assert.ok(app.library.isRelated(host, first));
      assert.equal(app.library.isRelated(host, second), false);
      // An action that starts now would be about the wrong paper as well.
      await actions.addPapers(place, [refs[2]]);
      await actions.unlinkPapers(place, [refs[0]]);
      assert.equal(app.created().length, 2);
      assert.ok(app.library.isRelated(host, first));
    },
  ],
  [
    "an edit that leaves it the same paper stops nothing",
    async () => {
      const refs = [paper(1), paper(2)];
      const app = await stage(refs);
      const { actions, place, host } = app;
      let saved = 0;
      const { saveTx } = host;
      host.saveTx = () => {
        saved++;
        return saveTx();
      };
      app.online.translate = async (ids) => {
        host.fields.abstractNote = `edited for ${ids.DOI}`;
        app.Notifier.trigger("modify", "item", [host.id]);
        return app.paper({ title: "x", ...ids });
      };
      await actions.addPapers(place, refs);
      const added = app.created();
      assert.equal(added.length, 2);
      for (const item of added)
        assert.ok(app.library.isRelated(host, item), item.fields.DOI);
      assert.deepEqual(app.slots(), ["held", "held"]);
      assert.ok(saved <= 2, "it was saved once for each paper");
    },
  ],
  [
    "nothing goes on after Refs was switched off",
    async () => {
      const refs = [paper(1), paper(2), paper(3)];
      const app = await stage(refs);
      const { actions, place, host } = app;
      app.online.translate = async (ids) => {
        app.addon.data.alive = false;
        return app.paper({ title: "x", ...ids });
      };
      const requests = app.asked.requests.length;
      await actions.addPapers(place, refs);
      assert.equal(app.created().length, 1, "the next one was not tried");
      assert.deepEqual(host.relatedItems, []);
      assert.equal(app.asked.requests.length, requests);
      assert.equal(app.asked.windows.length, 0);
    },
  ],
  [
    "a paper that left the library in the meantime is not looked for there",
    async () => {
      const refs = [paper(1)];
      const app = await stage(refs);
      const { actions, place, asked } = app;
      const item = app.paper({ title: "One", DOI: "10.1000/trial.1" });
      app.library.libraryIndex.invalidate();
      await app.holdings.takeStock(app.list);
      assert.equal(app.holdings.holdingOf(refs[0]).item, item);
      item.deleted = true;
      await actions.revealPaper(place, refs[0]);
      await actions.openPaper(place, refs[0]);
      assert.deepEqual(asked.selected, []);
      assert.deepEqual(asked.opened, []);
      assert.deepEqual(asked.urls, ["https://doi.org/10.1000%2Ftrial.1"]);
    },
  ],
  [
    "the library shows a paper in the tab where the user asked for it",
    async () => {
      const refs = [paper(1)];
      const app = await stage(refs);
      const { actions, place, document } = app;
      const item = app.paper({ title: "One", DOI: "10.1000/trial.1" });
      app.library.libraryIndex.invalidate();
      const [asking, other] = ["one", "other"].map((id) => {
        const view = document.createElement("library-view");
        view.id = id;
        document.body.append(view);
        return view;
      });
      asking.append(place.element);
      const { ZoteroPane } = app.window;
      ZoteroPane.libraryView = other;
      const shown = [];
      ZoteroPane.selectItem = async (id, { libraryView }) =>
        void shown.push([id, libraryView.id]);
      await actions.revealPaper(place, refs[0]);
      assert.deepEqual(shown, [[item.id, "one"]]);
      // The tab was closed before the paper was found.
      const late = actions.revealPaper(place, refs[0]);
      asking.remove();
      await late;
      assert.equal(shown.length, 1);
    },
  ],
  [
    "while following a paper outside the library, new ones go where one came from",
    async () => {
      const refs = [paper(1), paper(2)];
      const app = await stage(refs, { host: null });
      const { actions, place, list } = app;
      const origin = app.paper({ title: "Origin" }, { collections: [2] });
      assert.equal(list.subject.item, undefined);
      await actions.addPapers({ ...place, origin }, [refs[0]]);
      await actions.addPapers(place, [refs[1]]);
      const [first, second] = app.created();
      assert.deepEqual(first.collections, [2]);
      assert.deepEqual(second.collections, []);
      assert.deepEqual(first.relatedItems, []);
      assert.deepEqual(app.said(), ["已加入 Test 2002 [撤销]"]);
      assert.deepEqual(app.slots(), ["held", "held"]);
    },
  ],
  [
    "a paper opens as its PDF, else as its page, else in the library",
    async () => {
      const refs = [
        paper(1),
        paper(2, { url: "https://example.org/two" }),
        paper(3, { identifiers: { DOI: "10.1000/trial.3" } }),
        paper(4, { identifiers: {}, title: "Only in the library of Test" }),
      ];
      const app = await stage(refs);
      const { actions, place, asked } = app;
      const withPDF = app.paper({ title: "One", DOI: "10.1000/trial.1" });
      app.paper({ title: "Two", DOI: "10.1000/trial.2" }, { pdf: false });
      const lonely = app.paper(
        { title: "Only in the library of Test", date: "2004" },
        { pdf: false, authors: [] },
      );
      app.library.libraryIndex.invalidate();
      await app.holdings.takeStock(app.list);
      for (const ref of refs) await actions.openPaper(place, ref);
      assert.deepEqual(asked.opened, [{ id: withPDF.getAttachments()[0] }]);
      assert.deepEqual(asked.urls, [
        "https://example.org/two",
        "https://doi.org/10.1000%2Ftrial.3",
      ]);
      assert.deepEqual(asked.selected, [lonely.id]);
    },
  ],
  [
    "a page nobody knows is looked for, and only a web page is ever opened",
    async () => {
      const hit = (title) => ({
        status: 200,
        response: {
          message: {
            items: [
              {
                title: [title],
                DOI: "10.5555/found",
                author: [{ family: "Test", given: "Author5" }],
                issued: { "date-parts": [[2005]] },
              },
            ],
          },
        },
      });
      const refs = [
        paper(5, { identifiers: {}, url: "javascript:alert(1)" }),
        paper(6, { identifiers: {} }),
      ];
      const app = await stage(refs, {
        http: async (url) => {
          assert.match(url, /^https:\/\/api\.crossref\.org\/works\?/);
          await wait(650);
          return hit("Trial number 5");
        },
      });
      const { actions, place, asked } = app;
      const looking = actions.openPage(place, refs[0]);
      await app.settle(560);
      assert.deepEqual(app.said(), ["正在查找它的网页"]);
      await looking;
      assert.deepEqual(app.said(), []);
      assert.deepEqual(asked.urls.splice(0), [
        "https://doi.org/10.5555%2Ffound",
      ]);
      await actions.openPage(place, refs[1]);
      assert.deepEqual(app.said(), [
        "未找到 Test 2006 的网页 [在谷歌学术中搜索]",
      ]);
      app.press("在谷歌学术中搜索");
      assert.deepEqual(asked.urls, [
        "https://scholar.google.com/scholar?q=Trial%20number%206",
      ]);
    },
  ],
  [
    "the PDF opens at the printed entry",
    async () => {
      const refs = [paper(1, { page: 8, x: 60, y: 300 }), paper(2)];
      const app = await stage(refs);
      const { actions, place, host, asked } = app;
      assert.deepEqual(
        refs.map((ref) => actions.isLocated(place, ref)),
        [true, false],
      );
      for (const ref of refs) await actions.findEntry(place, ref);
      assert.deepEqual(JSON.parse(JSON.stringify(asked.opened)), [
        {
          id: host.getAttachments()[0],
          location: {
            position: { pageIndex: 8, rects: [[60, 297, 280, 309]] },
          },
        },
      ]);
    },
  ],
  [
    "copying gives one citation with its identifier, or a numbered list",
    async () => {
      const refs = [paper(1), paper(2)];
      const app = await stage(refs);
      const { actions, place, asked, box } = app;
      actions.copyPapers(place, [refs[0]]);
      actions.copyPapers(place, refs);
      actions.copyPapers(place, []);
      assert.equal(asked.copied.length, 2);
      assert.equal(
        asked.copied[0],
        "DOI: 10.1000/trial.1\nTest A. Trial number 1. 2001.",
      );
      assert.match(asked.copied[1], /Trial number 1[\s\S]+Trial number 2/);
      assert.deepEqual(app.said(), [], "the rows themselves say it");
      assert.ok(box.viewOf(refs[1]).element.classList.contains("is-copied"));
    },
  ],
  [
    "the menu offers what is possible for a paper, and nothing else",
    async () => {
      const refs = [
        paper(1, { page: 8, y: 300 }),
        paper(2),
        paper(3),
        paper(4, { identifiers: {} }),
      ];
      const followed = [];
      const app = await stage(refs, {
        place: {
          follow: (ref) => followed.push(ref.number),
          correct: (ref) => followed.push(-ref.number),
        },
      });
      const { actions, place, host } = app;
      const linked = app.paper({ title: "Two", DOI: "10.1000/trial.2" });
      app.paper({ title: "Three", DOI: "10.1000/trial.3" }, { pdf: false });
      app.relate(host, linked);
      app.library.libraryIndex.invalidate();
      await app.holdings.takeStock(app.list);
      const lines = (...wanted) => {
        app.menus.openMenu(
          app.document,
          actions.paperMenu(place, wanted),
          app.box.element,
        );
        return app.menu();
      };
      assert.deepEqual(lines(refs[0]), [
        "加入文库并关联",
        "加入到分类",
        "-",
        "查看它的引文脉络",
        "在 PDF 中定位第 1 条",
        "打开网页 ↩",
        "-",
        "复制引文 ⌘C",
        "修正这条引文… F2",
      ]);
      // Collections in their own order of names, inner ones a level deeper.
      const inner = app.pick("加入到分类");
      assert.deepEqual(app.menu(inner), ["肺癌", "免疫治疗"]);
      const deeper = app.pick("肺癌", inner);
      assert.deepEqual(app.menu(deeper), ["肺癌", "-", "小细胞"]);
      app.pick("小细胞", deeper);
      await until(() => app.created().length === 3);
      assert.deepEqual(app.created().at(-1).collections, [3]);
      assert.deepEqual(lines(refs[1]), [
        "打开 PDF ↩",
        "在文库中显示",
        "取消关联",
        "-",
        "查看它的引文脉络",
        "打开网页",
        "-",
        "复制引文 ⌘C",
        "修正这条引文… F2",
      ]);
      app.pick("查看它的引文脉络");
      app.pick("修正这条引文…");
      assert.deepEqual(followed, [2, -2]);
      assert.deepEqual(lines(refs[2]).slice(0, 3), [
        "在文库中显示",
        "与本文关联",
        "-",
      ]);
      assert.deepEqual(lines(refs[1], refs[2], refs[3]), [
        "把 2 篇加入文库并关联",
        "加入到分类",
        "取消关联",
        "-",
        "复制 3 条引文 ⌘C",
      ]);
      app.library.libraryIndex.invalidate();
      // A library shared for reading only.
      app.window.Zotero.Libraries.get = () => ({ editable: false });
      assert.deepEqual(lines(refs[3]).slice(0, 2), [
        "查看它的引文脉络",
        "打开网页 ↩",
      ]);
      assert.deepEqual(lines(refs[1]).slice(0, 3), [
        "打开 PDF ↩",
        "在文库中显示",
        "-",
      ]);
    },
  ],
  [
    "an action that breaks says so instead of failing in silence",
    async () => {
      const app = await stage([paper(1)]);
      app.actions.run(app.place, Promise.reject(new Error("broken")));
      await app.settle();
      assert.deepEqual(app.said(), ["操作未成功，请重试 [关闭]"]);
      app.addon.data.alive = false;
      app.place.notices.clear();
      app.actions.run(app.place, Promise.reject(new Error("shutting down")));
      await app.settle();
      assert.deepEqual(app.said(), []);
    },
  ],
  [
    "a batch reports what it did, and undo touches nothing else",
    async () => {
      const app = await stage([paper(1), paper(2), paper(3), paper(4)], {
        host: { collections: [1] },
      });
      const { importer, host, list, library } = app;
      const known = app.paper(
        { title: "Known", DOI: "10.1000/trial.2", old: true },
        { collections: [2] },
      );
      const linked = app.paper({ title: "L", DOI: "10.1000/trial.3" });
      app.relate(host, linked);
      library.libraryIndex.invalidate();
      const target = { libraryID: 1, host };
      const steps = [];
      const { added, failed, left } = await importer.importPapers(
        target,
        list.refs,
        {
          onProgress: (done) => steps.push(done),
          shouldStop: () => steps.length === 3,
        },
      );
      assert.deepEqual(steps, [0, 1, 2]);
      assert.deepEqual(
        Array.from(added, ({ created, linked, filed }) => [
          created,
          linked,
          ...filed,
        ]),
        [
          [true, true, 1],
          [false, true],
          [false, false],
        ],
      );
      assert.deepEqual([failed.length, ...left], [0, list.refs[3]]);
      await importer.undoImport(target, added);
      assert.equal(added[0].item.deleted, true);
      assert.equal(known.deleted || linked.deleted, false);
      assert.equal(library.isRelated(host, known), false);
      assert.ok(library.isRelated(host, linked), "it was linked before");
      assert.deepEqual(known.collections, [2]);
    },
  ],
];

await runAll(tests);
