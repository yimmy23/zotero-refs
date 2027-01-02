import assert from "node:assert/strict";
import { DATA, disk, earlier } from "./lib/disk.mjs";
import { runAll, screen } from "./lib/screen.mjs";

/** Where the lists of the papers are kept (src/core/paperFiles.ts). */
const DAY = 24 * 60 * 60 * 1000;
const OLD_FILE = `${DATA}/refs-cache.json`;
const MARK = `${DATA}/refs-cache/moved.json`;
const fileOf = (key) => `${DATA}/refs-cache/${key.replace("/", "-")}.json`;

const ref = (title, fields) => ({
  title,
  text: title,
  authors: ["Some Body"],
  identifiers: {},
  ...fields,
});

/** Zotero is started, with what an earlier session has left on the disk. */
async function start(files = disk()) {
  const app = await screen({ storage: "core/storage" }, { files });
  const { window } = app;
  const { refStorage: store, itemStateKey } = app.storage;
  // Time passes when the test says so.
  const timers = [];
  window.setTimeout = (run, ms) => timers.push({ run, ms });
  window.clearTimeout = (id) => delete timers[id - 1];
  let papers = 0;
  return {
    ...app,
    store,
    itemStateKey,
    /** The papers are the same ones after every start. */
    paper(fields) {
      const key = `KEY${++papers}`;
      const item = app.paper({ title: `Paper ${papers}`, ...fields }, { key });
      return item;
    },
    save: (item, slot, refs) =>
      store.set(item, slot, window.JSON.parse(JSON.stringify(refs))),
    titles: async (item, slot = "FUSED") => {
      const refs = await store.get(item, slot);
      return refs && [...refs].map(({ title }) => title);
    },
    /** Let the time pass after which something was planned. */
    async pass(ms) {
      for (const [id, timer] of timers.entries())
        if (timer?.ms === ms) {
          delete timers[id];
          timer.run();
        }
      await app.settle(0);
    },
    planned: () => timers.filter(Boolean).map(({ ms }) => ms),
  };
}

const SAVE = 1500;
const MOVE = 10_000;

/** A saved paper as versions up to 1.5 have it. */
const saved = (app, item, lists, t = 1) =>
  Object.fromEntries(
    Object.entries(lists).map(([slot, refs]) => [
      slot,
      { t, identity: app.itemStateKey(item), refs },
    ]),
  );

const tests = [
  [
    "every paper has a file of its own, and only that is written",
    async () => {
      const app = await start();
      const { files, paper, save, store } = app;
      const [first, second] = [paper(), paper()];
      await save(first, "PDF", [ref("Printed")]);
      await save(first, "API", [ref("Listed")]);
      await save(first, "FUSED", [ref("Both")]);
      await save(second, "FUSED", [ref("Other")]);
      assert.deepEqual(files.log.written, [], "one step after the other");
      assert.deepEqual(app.planned(), [SAVE]);
      await app.pass(SAVE);
      assert.deepEqual(files.log.written, [fileOf("1/KEY1"), fileOf("1/KEY2")]);
      assert.deepEqual(Object.keys(files.paper("1/KEY1").slots), [
        "PDF",
        "API",
        "FUSED",
      ]);
      files.log.written.length = 0;
      await store.amend(second, [ref("Other, with a count")]);
      await store.flush();
      assert.deepEqual(files.log.written, [fileOf("1/KEY2")]);
      await store.flush();
      assert.equal(files.log.written.length, 1, "nothing is different");

      const again = await start(files);
      assert.deepEqual(await again.titles(again.paper()), ["Both"]);
      assert.deepEqual(await again.titles(again.paper()), [
        "Other, with a count",
      ]);
    },
  ],
  [
    "the disk is only asked for papers that have a list",
    async () => {
      const app = await start();
      const items = Array.from({ length: 200 }, () => app.paper());
      for (const item of items) assert.equal(await app.titles(item), undefined);
      assert.deepEqual(app.files.log.read, []);
      assert.deepEqual(app.planned(), []);
    },
  ],
  [
    "what was given out can be changed without changing what is kept",
    async () => {
      const app = await start();
      const item = app.paper();
      await app.save(item, "API", [ref("Kept")]);
      const [shown] = await app.store.get(item, "API");
      shown.libItemID = 99;
      shown.title = "Changed";
      shown.identifiers.DOI = "10.1234/runtime-only";
      shown.authors.push("Runtime Author");
      const [fresh] = await app.store.get(item, "API");
      assert.equal(fresh.libItemID, undefined);
      assert.equal(fresh.title, "Kept");
      assert.equal(fresh.identifiers.DOI, undefined);
      assert.deepEqual([...fresh.authors], ["Some Body"]);
    },
  ],
  [
    "one file is written after the other, and what is newest comes last",
    async () => {
      const files = disk();
      const app = await start(files);
      const item = app.paper();
      const write = app.window.IOUtils.writeUTF8;
      const waiting = [];
      let active = 0;
      let most = 0;
      app.window.IOUtils = {
        ...files.IOUtils,
        async writeUTF8(...args) {
          most = Math.max(most, ++active);
          await new Promise((resolve) => waiting.push(resolve));
          active--;
          return write(...args);
        },
      };
      await app.save(item, "API", [ref("Old")]);
      const first = app.store.flush();
      await app.settle(0);
      await app.save(item, "API", [ref("New")]);
      const second = app.store.flush();
      await app.settle(0);
      assert.equal(waiting.length, 1);
      waiting.shift()();
      await app.settle(0);
      waiting.shift()();
      await Promise.all([first, second]);
      assert.equal(most, 1);
      assert.equal(files.paper("1/KEY1").slots.API.refs[0].title, "New");
    },
  ],
  [
    "only a few papers stay in memory, and none that is not written yet",
    async () => {
      const files = disk();
      const app = await start(files);
      const items = Array.from({ length: 60 }, () => app.paper());
      for (const item of items)
        await app.save(item, "FUSED", [ref(item.fields.title)]);
      files.log.read.length = 0;
      assert.deepEqual(await app.titles(items[0]), ["Paper 1"]);
      assert.deepEqual(files.log.read, [], "it is not on the disk yet");
      await app.store.flush();
      assert.equal(files.papers().length, 60);
      assert.deepEqual(await app.titles(items[59]), ["Paper 60"]);
      assert.deepEqual(files.log.read, [], "the last ones are at hand");
      assert.deepEqual(await app.titles(items[1]), ["Paper 2"]);
      assert.deepEqual(files.log.read, [fileOf("1/KEY2")]);
    },
  ],
  [
    "what 1.5 has saved is there at once and moves when there is time",
    async () => {
      const before = await start();
      const [first, second] = [before.paper(), before.paper()];
      const files = disk(
        earlier({
          "1/KEY1": saved(before, first, {
            FUSED: [ref("Corrected", { editBase: ["as printed"] })],
            PDF: [ref("Printed")],
          }),
          "1/KEY2": saved(before, second, { API: [ref("Listed")] }),
        }),
      );
      const app = await start(files);
      const item = app.paper();
      assert.deepEqual(app.planned(), [], "nothing is read at the start");
      const [corrected] = await app.store.get(item, "FUSED");
      assert.equal(corrected.title, "Corrected");
      assert.deepEqual([...corrected.editBase], ["as printed"]);
      assert.deepEqual(files.papers(), []);
      assert.deepEqual(app.planned(), [MOVE, SAVE]);
      await app.pass(MOVE);
      assert.deepEqual(files.papers(), [fileOf("1/KEY1"), fileOf("1/KEY2")]);
      assert.deepEqual(Object.keys(files.paper("1/KEY1").slots), [
        "PDF",
        "FUSED",
      ]);
      assert.equal(files.paper("1/KEY1").t, 1, "it is as old as it was");
      assert.ok(files.held.has(MARK));
      assert.ok(files.held.has(OLD_FILE), "for those who go back");

      // From now on the old file is not read any more.
      files.log.read.length = 0;
      files.log.written.length = 0;
      const next = await start(files);
      assert.deepEqual(await next.titles(next.paper()), ["Corrected"]);
      assert.ok(!files.log.read.includes(OLD_FILE));
      assert.deepEqual(next.planned(), []);

      const mark = JSON.parse(files.held.get(MARK).text);
      files.put(MARK, JSON.stringify({ ...mark, at: Date.now() - 31 * DAY }));
      const later = await start(files);
      assert.deepEqual(await later.titles(later.paper()), ["Corrected"]);
      assert.ok(!files.held.has(OLD_FILE));
      assert.equal(files.papers().length, 2);
    },
  ],
  [
    "Zotero may be closed while the lists move",
    async () => {
      const before = await start();
      const items = Array.from({ length: 45 }, () => before.paper());
      const files = disk(
        earlier(
          Object.fromEntries(
            items.map((item, at) => [
              `1/KEY${at + 1}`,
              saved(before, item, { FUSED: [ref(`List ${at + 1}`)] }),
            ]),
          ),
        ),
      );
      const app = await start(files);
      assert.deepEqual(await app.titles(app.paper()), ["List 1"]);
      const write = files.IOUtils.writeUTF8;
      files.IOUtils.writeUTF8 = async (...args) => {
        await write(...args);
        if (files.papers().length === 5) app.addon.data.alive = false;
      };
      await app.pass(MOVE);
      await app.store.flush();
      files.IOUtils.writeUTF8 = write;
      const moved = files.papers().length;
      assert.ok(moved >= 5 && moved < 45, `${moved} have moved`);
      assert.ok(!files.held.has(MARK));

      const next = await start(files);
      const same = items.map(() => next.paper());
      // One of them is different before its turn has come.
      await next.save(same[44], "FUSED", [ref("Read again")]);
      assert.deepEqual(await next.titles(same[43]), ["List 44"]);
      files.log.written.length = 0;
      await next.pass(MOVE);
      await next.settle(20);
      assert.equal(files.papers().length, 45);
      assert.ok(files.held.has(MARK));
      assert.equal(
        files.log.written.length,
        45 - moved + 1,
        "none is written twice",
      );
      assert.deepEqual(await next.titles(same[44]), ["Read again"]);
    },
  ],
  [
    "someone who goes back to 1.5 for a while loses nothing",
    async () => {
      const before = await start();
      const [first, second] = [before.paper(), before.paper()];
      const old = {
        "1/KEY1": saved(before, first, { FUSED: [ref("One")] }),
        "1/KEY2": saved(before, second, { FUSED: [ref("Two")] }),
      };
      const files = disk(earlier(old));
      const app = await start(files);
      await app.titles(app.paper());
      await app.pass(MOVE);
      await app.save(app.paper(), "FUSED", [ref("Two, corrected here")]);
      await app.store.flush();

      // 1.5 knows nothing of that. It reads the first paper again.
      const [[path, text]] = Object.entries(
        earlier({
          ...old,
          "1/KEY1": saved(
            before,
            first,
            { FUSED: [ref("One, read by 1.5")] },
            Date.now() + 1,
          ),
        }),
      );
      files.put(path, text);

      const next = await start(files);
      assert.deepEqual(await next.titles(next.paper()), ["One, read by 1.5"]);
      assert.deepEqual(await next.titles(next.paper()), [
        "Two, corrected here",
      ]);
      await next.pass(MOVE);
      assert.equal(
        files.paper("1/KEY1").slots.FUSED.refs[0].title,
        "One, read by 1.5",
      );
      const last = await start(files);
      assert.deepEqual(await last.titles(last.paper()), ["One, read by 1.5"]);
      assert.deepEqual(last.planned(), []);
    },
  ],
  [
    "a damaged file costs one list, and one that is locked is left alone",
    async () => {
      const files = disk();
      const app = await start(files);
      const items = [app.paper(), app.paper(), app.paper()];
      for (const item of items)
        await app.save(item, "FUSED", [ref(item.fields.title)]);
      await app.store.flush();
      files.put(fileOf("1/KEY1"), "{ half a fi", true);
      files.broken.read.add(fileOf("1/KEY2"));

      const next = await start(files);
      const [damaged, locked, good] = [
        next.paper(),
        next.paper(),
        next.paper(),
      ];
      assert.equal(await next.titles(damaged), undefined);
      assert.equal(await next.titles(locked), undefined);
      assert.deepEqual(await next.titles(good), ["Paper 3"]);
      for (const item of [damaged, locked])
        await next.save(item, "FUSED", [ref("New")]);
      await next.store.flush();
      assert.deepEqual(await next.titles(damaged), ["New"]);
      assert.deepEqual(await next.titles(locked), ["New"]);
      files.broken.read.clear();
      assert.equal(files.paper("1/KEY1").slots.FUSED.refs[0].title, "New");
      assert.equal(files.paper("1/KEY2").slots.FUSED.refs[0].title, "Paper 2");
    },
  ],
  [
    "what could not be written is written with the next change",
    async () => {
      const files = disk();
      const app = await start(files);
      const [first, second] = [app.paper(), app.paper()];
      files.broken.write.add(fileOf("1/KEY1"));
      await app.save(first, "FUSED", [ref("One")]);
      await app.store.flush();
      assert.deepEqual(files.papers(), []);
      assert.deepEqual(await app.titles(first), ["One"]);
      files.broken.write.clear();
      await app.save(second, "FUSED", [ref("Two")]);
      await app.store.flush();
      assert.equal(files.papers().length, 2);
    },
  ],
  [
    "nothing in a file is trusted",
    async () => {
      const files = disk({
        [OLD_FILE]:
          '{"v":2,"items":{"__proto__":{"polluted":{"t":1,"refs":[{"title":"x"}]}},' +
          '"1/KEY1":{"__proto__":{"t":1,"refs":[{"title":"x"}]},"API":7},"../x":{}}}',
      });
      const app = await start(files);
      assert.equal(await app.titles(app.paper(), "API"), undefined);
      await app.pass(MOVE);
      assert.equal(app.window.eval("({}).polluted"), undefined);
      assert.deepEqual(files.papers(), [fileOf("1/KEY1")]);
      assert.deepEqual(files.paper("1/KEY1").slots, {});
      assert.ok(files.held.has(MARK));

      // One that makes no sense at all is not read every time.
      const broken = disk({ [OLD_FILE]: "{ half a fi" });
      const next = await start(broken);
      assert.equal(await next.titles(next.paper()), undefined);
      await next.pass(MOVE);
      const last = await start(broken);
      broken.log.read.length = 0;
      await last.titles(last.paper());
      assert.ok(!broken.log.read.includes(OLD_FILE));
    },
  ],
  [
    "new papers find room: those that are gone leave first, then the oldest",
    async () => {
      const files = disk();
      const app = await start(files);
      const identity = app.itemStateKey(app.paper());
      const list = (fields) =>
        JSON.stringify({
          v: 2,
          t: 1,
          slots: { FUSED: { t: 1, identity, refs: [ref("Kept", fields)] } },
        });
      const inLibrary = new Set();
      app.window.Zotero.Items.getIDFromLibraryAndKey = (_library, key) =>
        inLibrary.has(key) ? 1 : false;
      for (let at = 0; at < 5000; at++) {
        const key = `OLD${at}`;
        // The three oldest were corrected, the ten newest were deleted.
        if (at < 4990) inLibrary.add(key);
        files.put(
          fileOf(`1/${key}`),
          list(at < 3 && { editBase: ["as printed"] }),
          true,
        );
      }
      inLibrary.add("KEY2");
      await app.save(app.paper(), "FUSED", [ref("New")]);
      await app.store.flush();
      const left = new Set(files.papers());
      assert.equal(left.size, 4750);
      const there = (key) => left.has(fileOf(`1/${key}`));
      assert.ok(there("KEY2"));
      assert.ok(!there("OLD4999") && !there("OLD4990"), "no longer in Zotero");
      assert.ok(there("OLD4989"));
      assert.ok(there("OLD0") && there("OLD2"), "corrected by hand");
      assert.ok(!there("OLD3") && !there("OLD243"));
      assert.ok(there("OLD244"));
    },
  ],
  [
    "clearing leaves nothing, not even of what was about to move",
    async () => {
      const before = await start();
      const files = disk(
        earlier({
          "1/KEY1": saved(before, before.paper(), { FUSED: [ref("One")] }),
          "1/KEY2": saved(before, before.paper(), { FUSED: [ref("Two")] }),
        }),
      );
      const app = await start(files);
      const [first, second] = [app.paper(), app.paper()];
      await app.titles(first);
      await app.save(second, "PDF", [ref("Printed")]);
      await app.store.clearAll();
      assert.deepEqual([...files.held.keys()], []);
      await app.pass(MOVE);
      await app.pass(SAVE);
      assert.deepEqual([...files.held.keys()], []);
      assert.equal(await app.titles(first), undefined);
      await app.save(first, "FUSED", [ref("New")]);
      await app.store.flush();
      assert.deepEqual(files.papers(), [fileOf("1/KEY1")]);
    },
  ],
  [
    "a DOI that Crossref guessed for a Chinese entry goes from older lists",
    async () => {
      const files = disk();
      const before = await start(files);
      const chinese = (more) => ({
        source: "crossref",
        title: "人工智能在自动化测试中的应用研究",
        text: "王某. 人工智能在自动化测试中的应用研究[J]. 某某与电脑, 2022, 34(8): 174-176.",
        authors: ["王某"],
        year: "2022",
        identifiers: { DOI: "10.1000/Guess-1", openAlex: "W1", PMID: "12345" },
        url: "https://doi.org/10.1000%2Fguess-1",
        oaUrl: "https://example.org/guess.pdf",
        primaryVenue: "某某与电脑",
        citationCount: 7,
        countedBy: "openalex",
        retracted: true,
        ...more,
      });
      const { text, title } = chinese();
      const refs = [
        chinese(),
        // Broken in the PDF, and in other letters.
        chinese({ text: `${text} DOI: 10. 1000/gu ess-1` }),
        chinese({ editBase: ["text:as printed"] }),
        chinese({ source: "pdf" }),
        chinese({ title: "肺癌の1例", text: "市村. 肺癌の1例. 1999." }),
        chinese({ title: "Equity in education", text: "Smith A. Equity." }),
        // No title was read, and that of the guessed paper came instead.
        chinese({
          title: "Another paper",
          authors: ["Some One"],
          primaryVenue: "Another journal",
        }),
        chinese({ text: title, title, primaryVenue: "另一种杂志" }),
        chinese({ text: undefined }),
      ];
      const item = before.paper();
      for (const slot of ["API", "FUSED"]) await before.save(item, slot, refs);
      await before.store.flush();
      const path = fileOf("1/KEY1");
      const told = JSON.parse(files.held.get(path).text);

      // 2.2.0 had no more than this in each of its lists.
      const old = JSON.parse(JSON.stringify(told));
      for (const [slot, { t, identity, refs }] of Object.entries(old.slots))
        old.slots[slot] = { t, identity, refs };
      files.put(path, JSON.stringify(old), true);
      const app = await start(files);
      const own = app.paper();
      for (const slot of ["API", "FUSED"]) {
        const read = JSON.parse(JSON.stringify(await app.store.get(own, slot)));
        assert.deepEqual(
          read.map(({ identifiers }) => identifiers.DOI),
          [
            undefined,
            ...Array(5).fill("10.1000/Guess-1"),
            undefined,
            undefined,
            undefined,
          ],
        );
        const [entry] = read;
        assert.deepEqual(entry.identifiers, {});
        for (const key of ["url", "oaUrl", "citationCount", "countedBy"])
          assert.equal(entry[key], undefined, key);
        assert.equal(entry.retracted, undefined);
        assert.equal(entry.primaryVenue, "某某与电脑");
        assert.deepEqual(read[1].citationCount, 7);
        assert.equal(read[6].title, title);
        assert.deepEqual(read[6].authors, ["王某"]);
        assert.equal(read[6].primaryVenue, "某某与电脑");
        assert.equal(read[7].primaryVenue, undefined);
      }

      // What this version saves was looked at before: a DOI in there is the
      // publisher's. An older Refs reads it as its own.
      assert.equal(told.v, 2);
      files.put(path, JSON.stringify(told), true);
      const later = await start(files);
      const [kept] = await later.store.get(later.paper(), "FUSED");
      assert.equal(kept.identifiers.DOI, "10.1000/Guess-1");
      assert.equal(kept.citationCount, 7);
    },
  ],
];

await runAll(tests);
