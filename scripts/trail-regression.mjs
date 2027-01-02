import assert from "node:assert/strict";
import { setTimeout } from "node:timers/promises";
import { pane, R1, R2, R3, runPanes, until } from "./lib/pane.mjs";
import { text } from "./lib/screen.mjs";

/** 引文脉络: the line of time, the way from paper to paper and the page. */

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
  return {
    ...app,
    it,
    chosen,
    all,
    titles: () => all(".refs-row-title").map(text),
    dots: () => all(".refs-timeline-dot").length,
    legend: () => all(".refs-trail-legend > *").map(text).filter(Boolean),
    detail: () => text(it.element.querySelector(".refs-details-title")),
    citers: () => all(".refs-trail-citer").map(text),
  };
}

runPanes([
  [
    "years are columns, and gaps stay gaps",
    async () => {
      const { timeline } = await pane();
      const dot = (year, title = "x") => ({
        ref: { identifiers: {}, authors: [], year, title },
        relation: "references",
        held: false,
      });
      const shape = (...args) =>
        Array.from(timeline.timeline(...args), ({ from, to, dots }) => [
          from,
          to,
          dots.length,
        ]);
      assert.deepEqual(shape([], undefined, 400), []);
      assert.deepEqual(
        shape([dot("2001"), dot("2003"), dot("2003")], 2004, 400),
        [
          [2001, 2001, 1],
          [2002, 2002, 0],
          [2003, 2003, 2],
          [2004, 2004, 0],
        ],
      );
      // 1900 to 2020 does not fit in 30 columns: five years each
      const wide = shape([dot("1900"), dot("2020"), dot(undefined)], 1950, 270);
      assert.equal(wide.length, 25);
      assert.deepEqual(wide[0], [1900, 1904, 1]);
      assert.deepEqual(wide.at(-1), [2020, 2024, 1]);
      assert.equal(timeline.yearOfPaper(dot("n.d.").ref), undefined);
      assert.ok(timeline.isWithin(dot("2003").ref, [2001, 2003]));
      assert.ok(!timeline.isWithin(dot(undefined).ref, [1, 3000]));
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
      // 60 papers in six years are bars, the rest are dots
      await until(() => page.dots() >= 3, "the dots");
      assert.match(page.all(".refs-timeline-own + text").map(text)[0], /2018/);
      // a full year needs all the height; a few dots leave it to the list
      const heightOf = async (count) => {
        const line = new page.it.line.constructor(page.document, {});
        line.show({
          dots: Array.from({ length: count }, (_, at) => ({
            ref: {
              identifiers: {},
              authors: [],
              year: "2001",
              title: `x${at}`,
            },
            relation: "references",
            held: false,
          })),
          own: 2018,
        });
        const svg = () => line.element.querySelector("svg");
        await until(svg, "the line");
        const height = Number(svg().getAttribute("height"));
        line.dispose();
        return height;
      };
      assert.equal(await heightOf(1), await heightOf(3));
      assert.ok((await heightOf(3)) < (await heightOf(8)));
      assert.ok((await heightOf(8)) < (await heightOf(12)));
      assert.equal(await heightOf(12), await heightOf(60));
    },
  ],
  [
    "nothing on the line of time covers anything else",
    async () => {
      const page = await trail();
      const counts = { 2016: 5, 2017: 11, 2018: 12, 2019: 140, 2020: 118 };
      // Forty-five years in this width are as narrow as columns get.
      const years = [1976, ...Object.keys(counts), 2021, 2022];
      const dots = years.flatMap((year) =>
        Array.from({ length: counts[year] ?? 2 }, (_, at) => ({
          ref: {
            identifiers: {},
            authors: [],
            year: String(year),
            title: `${year}/${at}`,
          },
          relation: year < 2018 ? "references" : "citations",
          held: at % 2 === 0,
        })),
      );
      for (const title of ["2017/0", "2017/5", "2018/11", "2016/4"]) {
        const line = new page.it.line.constructor(page.document, {});
        const { ref } = dots.find((dot) => dot.ref.title === title);
        line.show({ dots, own: 2018, chosen: ref });
        const all = (selector) => [...line.element.querySelectorAll(selector)];
        await until(() => all("svg").length, "the line");
        const number = (one, name) => Number(one.getAttribute(name));
        const discs = all("circle").map((one) => ({
          x: number(one, "cx"),
          y: number(one, "cy"),
          // half of its line is outside
          r:
            number(one, "r") +
            (one.classList.contains("refs-timeline-chosen") ? 1 : 0.75),
        }));
        assert.equal(all(".refs-timeline-chosen").length, 1);
        discs.forEach((a, at) =>
          discs.slice(at + 1).forEach((b) => {
            const apart = Math.hypot(a.x - b.x, a.y - b.y);
            assert.ok(apart > a.r + b.r, `dots at ${a.x}, ${a.y}: ${apart}`);
          }),
        );
        const [own] = all(".refs-timeline-own");
        for (const { x, y, r } of discs)
          if (Math.abs(x - number(own, "x1")) < r)
            assert.ok(number(own, "y2") <= y - r, "the line ends above them");
        const words = all("text").map((one) => {
          const wide = text(one).replace(/[^\x20-\x7e]/g, "xx").length * 6;
          const [x, y] = [number(one, "x"), number(one, "y")];
          const from = { middle: wide / 2, end: wide, start: 0 };
          const left = x - from[one.getAttribute("text-anchor")];
          return { left, right: left + wide, top: y - 9, bottom: y + 1 };
        });
        words.forEach((a, at) => {
          const meets = (b) =>
            a.left < b.right &&
            a.right > b.left &&
            a.top < b.bottom &&
            a.bottom > b.top;
          assert.ok(!words.slice(at + 1).some(meets), "words on words");
          for (const { x, y, r } of discs)
            assert.ok(
              !meets({ left: x - r, right: x + r, top: y - r, bottom: y + r }),
              "words on a dot",
            );
        });
        line.dispose();
      }
    },
  ],
  [
    "a click on a dot chooses its row, and the column tells about it",
    async () => {
      const page = await trail();
      await page.it.open(page.host);
      await until(() => page.dots() >= 3, "the dots");
      const dot = page
        .all(".refs-timeline-dot")
        .find((one) => text(one.querySelector("title")) === R2);
      const pointer = (type) => {
        const event = new page.window.MouseEvent(type, { bubbles: true });
        Object.defineProperty(event, "pointerId", { value: 1 });
        return event;
      };
      dot.querySelector("circle").dispatchEvent(pointer("pointerdown"));
      dot.querySelector("circle").dispatchEvent(pointer("pointerup"));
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
      await until(() => page.dots() >= 3 && row(), "both lists");
      const named = () =>
        page
          .all(".refs-timeline-dot")
          .filter((one) => text(one.querySelector("title")) === R1);
      await setTimeout(80);
      assert.equal(named().length, 1);
      assert.ok(named()[0].classList.contains("is-held"));
      page.it.pane.point("related", row());
      await until(
        () => named()[0].querySelector(".refs-timeline-chosen"),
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
      page.it.limit([2011, 2013]);
      await until(() => page.titles().length === 1, "one paper of 2012");
      assert.deepEqual(page.titles(), [R2]);
      const clear = page
        .all(".refs-trail-legend button")
        .find((one) => text(one).includes("2011–2013"));
      page.click(clear);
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
