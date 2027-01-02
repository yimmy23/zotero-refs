import assert from "node:assert/strict";
import { disk, earlier } from "./lib/disk.mjs";
import { pane, R1, R2, runPanes, until } from "./lib/pane.mjs";

/**
 * Who in the library cites what: the index, the numbers in the rows, the
 * library's own papers in the list of citing ones, and the way here from
 * another plugin. Synthetic papers only.
 */
const here = (value) => JSON.parse(JSON.stringify(value));

/** A paper of the library whose list was read before. */
async function reads(app, title, refs, fields = {}) {
  const item = app.paper({ title, date: "2021", ...fields });
  const { refStorage, itemStateKey } = app.storage;
  const inside = app.window.JSON.parse(
    JSON.stringify(
      refs.map((ref) => ({ authors: [], identifiers: {}, ...ref })),
    ),
  );
  await refStorage.set(item, "FUSED", inside, itemStateKey(item));
  return item;
}

const host = {
  title: "Host paper about lung cancer",
  identifiers: { DOI: "10.1000/HOST" },
  year: "2018",
};

const tests = [
  [
    "the library's own citing papers come first and are not repeated",
    async () => {
      const app = await pane();
      const one = await reads(app, "A review that cites the host", [host]);
      const two = await reads(
        app,
        "Citing paper 1",
        [{ ...host, identifiers: {}, authors: ["Ann Host"], year: "2019" }],
        { DOI: "10.1000/c1" },
      );
      await reads(app, "One that cites something else", [
        { title: "Another paper", identifiers: { DOI: "10.1/else" } },
      ]);
      app.host.creators = [
        { creatorType: "author", firstName: "Ann", lastName: "Host" },
      ];
      await app.side.show(app.host);
      app.turn(1);
      await until(() => app.rows().some((row) => row === "Citing paper 2"));
      await until(() => app.rows()[0].startsWith("# "));
      const rows = app.rows();
      assert.deepEqual(rows.slice(0, 5), [
        "# 文库中的（2）",
        "A review that cites the host",
        "Citing paper 1",
        "# 在线查到的",
        "Citing paper 2",
      ]);
      assert.equal(rows.filter((row) => row === "Citing paper 1").length, 1);
      const { api } = app.addon;
      assert.deepEqual(
        here(await api.citedWithin([app.host.id, one.id])),
        [2, 0],
      );
      assert.deepEqual(
        here(await api.citingItems(app.host.id)).map(({ itemID }) => itemID),
        [one.id, two.id],
      );
      // A paper that goes, and one that becomes another paper, no longer count.
      await app.Zotero.Items.trashTx(one.id);
      assert.deepEqual(here(await api.citedWithin([app.host.id])), [1]);
      two.fields.title = "Something else altogether";
      two.fields.DOI = "10.1000/changed";
      await two.saveTx();
      await until(() => app.addon.data.alive);
      await app.settle(20);
      assert.deepEqual(here(await api.citedWithin([app.host.id])), [0]);
    },
  ],
  [
    "without an answer from the sources the library's papers are there alone",
    async () => {
      const app = await pane();
      await reads(app, "A review that cites the host", [host]);
      app.down.add("openalex").add("semanticscholar");
      await app.side.show(app.host);
      app.turn(1);
      await until(() => app.rows().length && !app.busy());
      assert.deepEqual(app.rows(), [
        "# 文库中的（1）",
        "A review that cites the host",
      ]);
      assert.deepEqual(app.foot(), ["连接失败，暂时无法查询施引文献", "重试"]);
    },
  ],
  [
    "rows say how many papers of the library cite an entry, from two on",
    async () => {
      const app = await pane();
      const cited = { identifiers: { DOI: "10.1000/r1" }, title: R1 };
      await reads(app, "First of three", [cited]);
      await reads(app, "Second of three", [cited]);
      await app.side.show(app.host);
      await until(() => app.all(".refs-row-within").length);
      await until(
        () => app.all(".refs-row-within")[0]?.textContent === "3",
        "the host itself to count",
      );
      assert.equal(app.all(".refs-row-within").length, 1);
      assert.match(app.all(".refs-row-within")[0].title, /3/);
    },
  ],
  [
    "the index is saved, and made again where a list is newer",
    async () => {
      const app = await pane();
      const one = await reads(app, "A review that cites the host", [host]);
      const { api } = app.addon;
      assert.deepEqual(here(await api.citedWithin([app.host.id])), [1]);
      await app.plugin.default.onShutdown();
      assert.ok(
        await app.window.IOUtils.exists("/synthetic/refs-cache/citing.json"),
      );
      // The next start: the same library and files, a new copy of Refs.
      const next = await pane({ files: app.files });
      const same = next.paper({
        title: "A review that cites the host",
        date: "2021",
      });
      assert.equal(same.id, one.id);
      const again = next.addon.api;
      assert.deepEqual(here(await again.citedWithin([app.host.id])), [1]);
      assert.deepEqual(
        here(await again.citingItems(app.host.id)).map(({ itemID }) => itemID),
        [one.id],
      );
    },
  ],
  [
    "what 1.5 has read counts from the first start on",
    async () => {
      const title = "A review that cites the host";
      const before = await pane();
      const one = before.paper({ title, date: "2021" });
      const identity = before.storage.itemStateKey(one);
      const refs = [{ authors: [], ...host }];
      const files = disk(
        earlier({ [`1/${one.key}`]: { FUSED: { t: 1, identity, refs } } }),
      );
      const app = await pane({ files });
      assert.equal(app.paper({ title, date: "2021" }).key, one.key);
      const { api } = app.addon;
      assert.deepEqual(here(await api.citedWithin([app.host.id])), [1]);
    },
  ],
  [
    "another plugin can turn to a list and to one of its entries",
    async () => {
      const app = await pane();
      const { window, document } = app;
      window.Element.prototype.getClientRects = () => [{}];
      const chosen = [];
      Object.assign(window.ZoteroPane, {
        itemPane: { collapsed: true },
        getSelectedItems: () => chosen,
        async selectItem(id) {
          chosen.splice(0, 1, id);
          await app.side.show(app.Zotero.Items.get(id));
        },
      });
      const { api } = app.addon;
      const entry = "doi:10.1000/r2";
      assert.equal(
        await api.show({ itemID: app.host.id, list: "references", entry }),
        true,
      );
      assert.equal(window.ZoteroPane.itemPane.collapsed, false);
      const selected = document.querySelector(
        '.refs-row[aria-selected="true"]',
      );
      assert.match(selected.textContent, new RegExp(R2));
      assert.equal(
        await api.show({ itemID: app.host.id, list: "citations" }),
        true,
      );
      assert.match(app.tabs()[1], /\*$/);
      assert.equal(await api.show({ itemID: 99999 }), false);
    },
  ],
  [
    "a library that Zotero loads later is counted as well",
    async () => {
      const app = await pane();
      const { Items, Libraries } = app.Zotero;
      const { refStorage, itemStateKey } = app.storage;
      const cited = { DOI: "10.1000/g1", title: "A paper that is cited here" };
      const paper = (libraryID, fields) =>
        Object.assign(app.paper({ date: "2018", ...fields }), { libraryID });
      const reads = async (libraryID, title) => {
        const item = paper(libraryID, { title });
        const refs = app.window.JSON.parse(
          JSON.stringify([
            {
              authors: [],
              title: cited.title,
              identifiers: { DOI: cited.DOI },
            },
          ]),
        );
        await refStorage.set(item, "FUSED", refs, itemStateKey(item));
      };
      const mine = paper(1, cited);
      const ours = paper(2, cited);
      await reads(1, "One of my own");
      await reads(2, "First of the group");
      await reads(2, "Second of the group");

      // As in Zotero (xpcom/data/dataObjects.js): the items of a library are
      // loaded when it is opened for the first time, and asking for one of
      // them before that throws.
      let loaded = false;
      const { getByLibraryAndKey } = Items;
      Items.getByLibraryAndKey = (libraryID, key) => {
        if (libraryID === 2 && !loaded)
          throw new Error(`Item ${key} not yet loaded`);
        return getByLibraryAndKey(libraryID, key);
      };
      const { get } = Libraries;
      Libraries.get = (libraryID) => ({
        ...get(libraryID),
        libraryID,
        async waitForDataLoad() {
          if (libraryID === 2) loaded = true;
        },
      });

      const { api } = app.addon;
      assert.deepEqual(here(await api.citedWithin([mine.id])), [1]);
      loaded = true; // the group is opened
      assert.deepEqual(here(await api.citedWithin([ours.id])), [2]);

      // The next start: nobody looks at the group, and it stays in the file.
      const saved = () =>
        app.window.IOUtils.readUTF8("/synthetic/refs-cache/citing.json", {
          decompress: true,
        }).then((text) => Object.keys(JSON.parse(text).papers).length);
      await app.plugin.default.onShutdown();
      assert.equal(await saved(), 3);
      const next = await pane({ files: app.files });
      const again = next.Zotero.Libraries.get;
      next.Zotero.Libraries.get = (libraryID) => ({ ...again(1), libraryID });
      next.paper({ title: "Another that cites it", date: "2020" });
      const { api: later } = next.addon;
      await later.citedWithin([next.host.id]);
      await next.storage.refStorage.set(
        next.host,
        "FUSED",
        next.window.JSON.parse(
          JSON.stringify([
            {
              authors: [],
              title: cited.title,
              identifiers: { DOI: cited.DOI },
            },
          ]),
        ),
        next.storage.itemStateKey(next.host),
      );
      await next.plugin.default.onShutdown();
      assert.ok((await saved()) >= 2, "the two of the group");
    },
  ],
];

await runPanes(tests);
