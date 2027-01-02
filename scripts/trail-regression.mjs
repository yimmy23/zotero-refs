import assert from "node:assert/strict";
import { setTimeout } from "node:timers/promises";
import { pane, PAPERS, R1, R2, R3, runPanes, until } from "./lib/pane.mjs";
import { text } from "./lib/screen.mjs";

/** 引文脉络: the picture, the way from paper to paper and the page. */

async function trail(options) {
  const app = await pane(options);
  const { document, window } = app;
  const chosen = [];
  const it = new app.trail.Trail(document, {
    main: () => window,
    chose: ({ id }) => chosen.push(id),
  });
  document.body.append(it.element);
  const all = (selector) => [...it.element.querySelectorAll(selector)];
  const spots = () => it.picture.chart?.spots ?? [];
  return {
    ...app,
    it,
    chosen,
    all,
    titles: () => all(".refs-row-title").map(text),
    dots: () => all(".refs-star").length,
    /** The papers of the picture. */
    spots,
    star: (title) => spots().find(({ dot }) => dot.ref.title === title),
    mark: (title) =>
      [...it.picture.marks].find(([ref]) => ref.title === title)[1],
    /** Nothing has a place here, so the picture begins at 0, 0. */
    mouse: (type, { x, y }, more) => {
      const event = new window.MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX: x,
        clientY: y,
        ...more,
      });
      Object.defineProperty(event, "pointerId", { value: 1 });
      it.picture.element.dispatchEvent(event);
    },
    /** Every paper is drawn, and nobody is asked anything any more. */
    quiet: () =>
      it.picture.marks?.size > 30 &&
      !it.picture.element.classList.contains("is-busy"),
    legend: () => all(".refs-trail-legend > *").map(text).filter(Boolean),
    detail: () => text(it.element.querySelector(".refs-details-title")),
    citers: () => all(".refs-trail-citer").map(text),
  };
}

await runPanes([
  [
    "papers have a year, or none",
    async () => {
      const { years } = await pane();
      const of = (year) => ({ identifiers: {}, authors: [], year });
      assert.equal(years.yearOfPaper(of("2003")), 2003);
      assert.equal(years.yearOfPaper(of("n.d.")), undefined);
      assert.ok(years.isWithin(of("2003"), [2001, 2003]));
      assert.ok(!years.isWithin(of(undefined), [1, 3000]));
    },
  ],
  [
    "nothing in the picture covers anything else, with few papers or many",
    async () => {
      const { arcs, chart, starMap } = await pane();
      // The same papers every time.
      let seed = 7;
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const make = (count) =>
        Array.from({ length: count }, (_, at) => {
          const relation = ["references", "citations", "related"][
            at % 20 ? at % 2 : 2
          ];
          const age = Math.floor(random() ** 3 * 42);
          return {
            ref: {
              identifiers: {},
              authors: ["Ada Name"],
              year: "2000",
              title: `x${at}`,
            },
            relation,
            year: relation === "citations" ? 2018 + (age % 9) : 2018 - age,
            held: at % 3 === 0,
            cited: at % 11 ? Math.floor(10 ** (random() * 4.7)) : undefined,
            weight: Math.floor(random() ** 4 * 40),
          };
        });
      const letters = { size: 11.5, width: (text) => text.length * 6.4 };
      const own = {
        ref: { identifiers: {}, authors: ["Own Paper"], year: "2018" },
        year: 2018,
        held: true,
        cited: 7000,
        weight: 0,
      };
      const check = (made, dots, where) => {
        const { spots, years, ground, width, height } = made;
        assert.equal(spots.length, dots.length + 1, where);
        assert.ok(height > 0 && ground < height);
        spots.forEach((a, at) => {
          const reach = chart.reachOf(a);
          assert.ok(a.r > 0 && Number.isFinite(a.y), where);
          assert.ok(a.x - reach >= 0 && a.x + reach <= width, `${where}: x`);
          assert.ok(a.y - reach >= 0 && a.y + reach <= ground, `${where}: y`);
          const room = years.find(({ year }) => year === a.dot.year);
          assert.ok(a.x > room.left && a.x < room.right, `${where}: its year`);
          for (const b of spots.slice(at + 1)) {
            const apart = Math.hypot(a.x - b.x, a.y - b.y);
            assert.ok(apart >= reach + chart.reachOf(b), `${where}: overlap`);
          }
        });
        years.slice(1).forEach(({ year, left }, at) => {
          assert.ok(year > years[at].year && left >= years[at].right - 1e-6);
        });
        const text = "Someone 2018";
        const wide = letters.width(text);
        const wanted = spots.map((spot) => ({ spot, text, wide }));
        const names = chart.namesOf(made, wanted, letters.size, 30);
        const boxes = names.map(({ x, y }) => ({
          left: x,
          right: x + wide,
          top: y - 8,
          bottom: y + 2,
        }));
        const meets = (a, b) =>
          a.left < b.right &&
          a.right > b.left &&
          a.top < b.bottom &&
          a.bottom > b.top;
        boxes.forEach((box, at) => {
          assert.ok(!boxes.slice(at + 1).some((one) => meets(box, one)), where);
          for (const { x, y, r } of spots)
            assert.ok(
              !meets(box, {
                left: x - r,
                right: x + r,
                top: y - r,
                bottom: y + r,
              }),
              `${where}: a name on a paper`,
            );
        });
      };
      for (const count of [0, 1, 3, 20, 91, 300, 800])
        for (const width of [380, 560, 860, 1600]) {
          const dots = make(count);
          const where = `${count} papers in ${width}`;
          const page = { width, letters, height: count < 30 ? 160 : 290 };
          const sky = () => starMap.starMap(own, dots, { ...page, gutter: 50 });
          check(sky(), dots, `stars, ${where}`);
          const places = ({ spots }) => spots.map(({ x, y, r }) => [x, y, r]);
          assert.deepEqual(places(sky()), places(sky()));
          check(arcs.arcs(own, dots, page), dots, `arcs, ${where}`);
        }
      // The more a paper is cited, the higher it is. One that nobody has
      // counted is not among those that are cited never.
      const few = [3, 300, undefined, 0].map((cited, at) => ({
        ...make(1)[0],
        year: 2010 + at,
        cited,
      }));
      const made = starMap.starMap(own, few, {
        width: 860,
        height: 200,
        letters,
        gutter: 50,
      });
      const [low, high, unknown, never] = few.map(
        (dot) => made.spots.find((spot) => spot.dot === dot).y,
      );
      assert.ok(high < low && low < never && never < unknown);
      assert.ok(Math.abs(made.uncounted - unknown) < 1);

      // The card about a paper keeps off the paper, and off its lines where
      // it can: here they go down and to the right.
      const spot = { dot: few[0], x: 400, y: 60, r: 8 };
      const ends = [90, 150, 210].map((y) => ({ dot: own, x: 620, y, r: 4 }));
      const curves = ends.map((end) => made.curve(spot, end));
      const size = { wide: 300, high: 90 };
      const page = [0, -44, 860, 350];
      const beside = (...given) => [...chart.cardBeside(...given)];
      assert.deepEqual(beside(spot, size, page, curves), [400 + 17 - 300, 77]);
      assert.deepEqual(beside(spot, size, page, []), [250, 77]);
      assert.deepEqual(beside({ ...spot, y: 200 }, size, page, []), [250, 93]);
      const corner = { ...spot, x: 5, y: 5 };
      assert.deepEqual(beside(corner, size, page, curves), [0, 22]);
    },
  ],
  [
    "all three lists are read and drawn, and the paper itself is beside them",
    async () => {
      const page = await trail();
      assert.ok(page.it.element.classList.contains("is-empty"));
      await page.it.open(page.host);
      assert.ok(!page.it.element.classList.contains("is-empty"));
      await until(() => page.titles().length === 3, "the references");
      assert.deepEqual(page.titles(), [R1, R2, R3]);
      await until(
        () => page.legend().some((line) => line.startsWith("施引文献")),
        "the citations, though their list is not open",
      );
      await until(
        () => page.legend().some((l) => l.startsWith("推荐文献")),
        "related",
      );
      assert.equal(page.detail(), "Host paper about lung cancer");
      await until(() => page.dots() === 31, "every paper, and the one itself");
      const own = page.all(".refs-star.is-own");
      assert.equal(own.length, 1);
      assert.equal(text(page.all(".refs-picture-own-year")[0]), "2018");
      const drawn = async (count, cited) => {
        const picture = new page.it.picture.constructor(page.document, {});
        const dot = (at) => ({
          ref: { identifiers: {}, authors: [], year: "2001", title: `x${at}` },
          relation: "references",
          year: 2001,
          held: false,
          cited,
          weight: 0,
        });
        picture.show({
          view: "stars",
          own: { ...dot(-1), relation: undefined },
          dots: Array.from({ length: count }, (_, at) => dot(at)),
          links: [],
          busy: false,
        });
        await until(() => picture.chart, "the picture");
        picture.dispose();
        return picture;
      };
      // a few papers leave the height to the list
      const heightOf = async (count) => (await drawn(count)).chart.height;
      assert.ok((await heightOf(3)) < (await heightOf(20)));
      assert.equal(await heightOf(300), await heightOf(900));
      // the numbers on the left have room, also where hardly anyone is cited
      for (const cited of [0, 9, 99, 99999]) {
        const { element, chart } = await drawn(3, cited);
        const numbers = [...element.querySelectorAll("[text-anchor=end]")];
        assert.equal(numbers.length, chart.levels.length);
        assert.ok(numbers.length > 1);
        for (const number of numbers) {
          const wide = page.format.roughWidth(text(number)) * 11.5;
          assert.ok(number.getAttribute("x") - wide > 11.5 * 1.2, text(number));
        }
      }
    },
  ],
  [
    "stars first, arcs for those who want them, and it stays that way",
    async () => {
      const page = await trail();
      await page.it.open(page.host);
      await until(() => page.dots() === 31, "the papers");
      const names = () =>
        page.all(".refs-trail-bar [role=tab], .refs-trail-bar [aria-pressed]");
      const view = (name) =>
        page
          .all(".refs-trail-bar button")
          .find((one) => text(one).includes(name));
      assert.ok(view("星图") && view("弧线"), names().map(text).join());
      assert.ok(page.all(".refs-picture-ray").length >= 30);
      assert.equal(page.all(".refs-picture-arc").length, 0);
      page.click(view("弧线"));
      await until(() => page.all(".refs-picture-arc").length, "the arcs");
      assert.equal(page.all(".refs-picture-ray").length, 0);
      const next = new page.trail.Trail(page.document, {
        main: () => page.window,
      });
      page.document.body.append(next.element);
      await next.open(page.host);
      await until(
        () => next.element.querySelector(".refs-picture-arc"),
        "arcs again",
      );
      next.dispose();
    },
  ],
  [
    "who cites whom among them is asked once, and only if one may ask",
    async () => {
      const papers = PAPERS.map((paper) =>
        paper.doi === "10.1000/c1" || paper.doi === "10.1000/c2"
          ? { ...paper, references: ["10.1000/host", "10.1000/r1"] }
          : paper,
      );
      const asks = (page) => page.asks(/select=id,doi,ids,cited/);
      const page = await trail({ papers });
      await page.it.open(page.host);
      await until(() => page.dots() === 31, "the papers");
      await until(() => page.star(R1).dot.weight === 2, "who cites it, too");
      // One question for the names of OpenAlex, one for DOIs.
      assert.ok(asks(page) <= 2);
      assert.ok(
        page.legend().at(-1).startsWith("点越大，图中引用它的文献越多"),
      );
      assert.ok(page.star(R1).r > page.star(R2).r);
      page.mouse("pointermove", page.star(R1));
      // Two that cite it, and the paper itself.
      assert.equal(page.all(".refs-picture-lit path").length, 3);
      assert.match(
        text(page.it.element.querySelector(".refs-picture-tip")),
        /图中有 3 篇引用它/,
      );
      await page.it.open(page.other);
      await until(() => page.dots() === 3, "another paper");
      await setTimeout(700);
      const all = asks(page);
      await page.it.open(page.host);
      await until(() => page.star(R1)?.dot.weight === 2, "at once");
      await setTimeout(700);
      assert.equal(asks(page), all, "no question twice");

      // One that is left again before anyone was asked changes nothing for
      // the next one.
      const quick = await trail({ papers });
      await quick.it.open(quick.other);
      await quick.it.open(quick.host);
      await until(() => quick.star(R1)?.dot.weight === 2, "the second one");

      const quiet = await trail({
        papers,
        prefs: { "extensions.zotero.refs.autoRefresh": false },
      });
      await quiet.it.open(quiet.host);
      await setTimeout(700);
      assert.equal(asks(quiet), 0);
    },
  ],
  [
    "no answer about who cites whom is not asked for again without a click",
    async () => {
      const page = await trail();
      await page.it.open(page.host);
      await until(() => page.dots() === 31, "the papers");
      page.down.add("openalex");
      const button = () =>
        page
          .all(".refs-trail-legend button")
          .find((one) => text(one) === "查询文献之间的引用关系");
      await until(button, "a way to ask again");
      const before = page.asks(/select=id,doi,ids,cited/);
      assert.ok(before >= 1);
      page.it.paint();
      await setTimeout(700);
      assert.equal(page.asks(/select=id,doi,ids,cited/), before);
      page.down.clear();
      page.click(button());
      await until(() => !button(), "the answer");
    },
  ],
  [
    "a click on a dot chooses its row, and the column tells about it",
    async () => {
      const page = await trail();
      await page.it.open(page.host);
      // What comes later draws the lines again, and rightly so.
      await until(page.quiet, "all there is to show");
      await until(() => page.star(R2), "the one that is meant");
      const click = (at) => {
        for (const type of ["pointerdown", "pointerup", "click"])
          page.mouse(type, at);
      };
      page.mouse("pointermove", page.star(R2));
      const tip = page.it.element.querySelector(".refs-picture-tip");
      assert.ok(!tip.hidden && text(tip).includes(R2));
      assert.match(text(tip), /未在文库/);
      assert.ok(page.mark(R2).classList.contains("is-near"));
      // The list only says that the pointer left it when it is here already.
      page.it.pane.hover(page.star(R1).dot.ref);
      assert.ok(page.mark(R2).classList.contains("is-near"));
      page.it.pane.hover(undefined);
      assert.ok(page.mark(R2).classList.contains("is-near"));
      const [line] = page.all(".refs-picture-lines path");
      click(page.star(R2));
      await until(() => page.detail() === R2, "the details of it");
      assert.equal(
        text(
          page.it.element.querySelector(
            ".refs-row[aria-selected=true] .refs-row-title",
          ),
        ),
        R2,
      );
      // It is not in the library, so no other page hears of it.
      assert.deepEqual(page.chosen, [page.host.id]);
      await until(
        () => page.mark(R2).classList.contains("is-chosen"),
        "the mark on it",
      );
      assert.equal(page.all(".refs-picture-lines path")[0], line, "it stays");
      assert.equal(page.all(".refs-picture-lines.is-new").length, 0);
      // A click on the paper itself leads back to it.
      click(page.spots().find(({ dot }) => !dot.relation));
      await until(() => page.detail() === "Host paper about lung cancer");
      await until(() => !page.mark(R2).classList.contains("is-chosen"));
    },
  ],
  [
    "a paper that two lists have is one dot, and lights up from either",
    async () => {
      const page = await trail();
      const held = page.paper({ title: R1, DOI: "10.1000/r1", date: "2010" });
      page.host.relatedItems = [held.key];
      await page.it.open(page.host);
      const row = () =>
        page.it.pane
          .lists()
          .find(({ relation }) => relation === "related")
          .refs.find(({ title }) => title === R1);
      await until(() => page.quiet() && row(), "both lists");
      const named = () =>
        page.spots().filter(({ dot }) => dot.ref.title === R1);
      await setTimeout(80);
      assert.equal(named().length, 1);
      assert.ok(page.mark(R1).classList.contains("is-held"));
      page.it.pane.point("related", row());
      await until(
        () => page.mark(R1).classList.contains("is-chosen"),
        "the mark on the one dot",
      );
    },
  ],
  [
    "only some years, in every list, and all of them again",
    async () => {
      const page = await trail();
      await page.it.open(page.host);
      await until(() => page.titles().length === 3, "the references");
      await until(() => page.star(R2) && page.dots() === 31, "the picture");
      const [from, to] = [page.star(R2), page.star(R2)];
      page.mouse("pointerdown", { x: from.x - 1, y: 3 });
      page.mouse("pointermove", { x: to.x + 6, y: 3 }, { buttons: 1 });
      page.mouse("pointerup", { x: to.x + 1, y: 3 });
      page.mouse("click", { x: to.x + 1, y: 3 });
      await until(() => page.titles().length === 1, "one paper of 2012");
      assert.deepEqual(page.titles(), [R2]);
      const clear = () =>
        page
          .all(".refs-trail-legend button")
          .find((one) => text(one).includes("2012"));
      await until(clear, "the way back to all years");
      page.click(clear());
      await until(() => page.titles().length === 3, "all of them");
      page.it.limit([1990, 1991]);
      await until(() => page.titles().length === 0, "none");
      const blank = text(page.it.element.querySelector(".refs-blank"));
      assert.match(blank, /所选年份内没有/);
    },
  ],
  [
    "the way goes on from paper to paper and back",
    async () => {
      const page = await trail();
      const held = page.paper({
        title: R1,
        DOI: "10.1000/r1",
        date: "2010",
      });
      await page.it.open(page.host);
      await until(() => page.titles().length === 3, "the references");
      const back = page.it.element.querySelector(".refs-trail-bar > button");
      assert.ok(back.hidden);
      page.it.follow(
        page.it.pane.lists()[0].refs.find(({ title }) => title === R1),
      );
      await until(() => page.detail() === R1, "the next paper");
      assert.ok(page.it.isAbout(held), "the item of the library is meant");
      assert.ok(!back.hidden);
      page.click(back);
      await until(() => page.detail() === "Host paper about lung cancer");
      assert.ok(back.hidden);
    },
  ],
  [
    "the picture goes on from a paper that was one of many, and keeps the others",
    async () => {
      const cited = ["10.1000/host", "10.1000/c1"];
      const page = await trail({
        papers: PAPERS.map((paper) =>
          paper.doi === "10.1000/r1" ? { ...paper, citedBy: cited } : paper,
        ),
      });
      await page.it.open(page.host);
      await until(() => page.dots() === 31, "the papers");
      const ring = () => page.all(".refs-star.is-own > circle").length;
      assert.equal(ring(), 2);
      const next = page.mark(R1);
      page.it.follow(page.star(R1).dot.ref);
      await until(() => page.dots() === 3, "the papers around the next one");
      assert.ok(page.mark(R1).classList.contains("is-own"));
      assert.equal(page.mark(R1), next);
      assert.equal(ring(), 2);
      const title = "Host paper about lung cancer";
      assert.equal(page.mark(title).querySelectorAll("circle").length, 1);
      // On the way back the lists are there at once, with objects of their own.
      const both = [page.mark(title), page.mark("Citing paper 1")];
      page.click(page.it.element.querySelector(".refs-trail-bar > button"));
      await until(() => page.dots() === 31, "the papers of the first one");
      assert.ok(page.mark(title) === both[0], "it moved back");
      assert.ok(page.mark("Citing paper 1") === both[1], "and so did this one");
      assert.equal(ring(), 2);
    },
  ],
  [
    "papers of the library that cite the same work lead to their entry",
    async () => {
      const page = await trail();
      await page.it.open(page.other);
      await until(() => page.titles().length === 2, "the list of the other");
      await page.it.open(page.host);
      await until(() => page.titles().length === 3, "the references");
      const row = page
        .all(".refs-row")
        .find((one) => text(one.querySelector(".refs-row-title")) === R3);
      page.click(row.querySelector(".refs-row-title"));
      await until(() => page.detail() === R3, "the details");
      await until(() => page.citers().length === 2, "both citing papers");
      page.click(
        page.all(".refs-trail-citer").find((one) => text(one).includes("else")),
      );
      await until(() => page.it.isAbout(page.other), "the other paper");
      await until(() => page.detail() === R3, "its entry");
    },
  ],
  [
    "the page says so when Refs stops, and the section has a button for it",
    async () => {
      const page = await pane();
      const [about] = page.addon.api.pages();
      assert.equal(about.id, "trail");
      assert.equal(about.title, "引文脉络");
      assert.match(about.url, /^chrome:\/\/refs\/content\/trail\.xhtml$/);
      const { plugin, window } = page;
      const sent = [];
      const frame = page.document.createElement("iframe");
      page.document.body.append(frame);
      const inner = frame.contentWindow;
      // Zest only listens to the frame itself.
      window.addEventListener("message", ({ data, source }) => {
        if (source === inner) sent.push(JSON.parse(data));
      });
      // A plugin has no window of its own, so nobody sent what it posts.
      for (const one of [window, inner])
        one.postMessage = (data) =>
          one.dispatchEvent(new one.MessageEvent("message", { data }));
      plugin.default.onPageLoad(inner);
      await until(() => sent.length === 1);
      assert.deepEqual(sent, [{ type: "ready" }]);
      const hear = new window.MessageEvent("message", {
        data: JSON.stringify({ type: "paper", itemID: page.host.id }),
        source: window,
      });
      inner.dispatchEvent(hear);
      await until(
        () => inner.document.querySelectorAll(".refs-row").length === 3,
        "the list in the frame",
      );
      await plugin.default.onShutdown();
      await until(() => sent.at(-1).type === "bye");
      assert.equal(inner.document.querySelector(".refs-trail"), null);
    },
  ],
]);
