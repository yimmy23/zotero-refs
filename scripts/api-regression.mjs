import assert from "node:assert/strict";
import { net } from "./lib/net.mjs";
import { runAll, screen } from "./lib/screen.mjs";

/** What other plugins can read (docs/api.md). */
const MODULES = {
  api: "api",
  library: "core/libmatch",
  references: "model/references",
  storage: "core/storage",
  subject: "core/subject",
};

const PAPERS = [
  {
    doi: "10.1000/Host",
    title: "A host that everyone can look up",
    authors: ["Ada Host"],
    year: 2024,
    venue: "Journal",
    cited: 3,
    references: ["10.1000/reck", "10.1000/gandhi"],
  },
  {
    doi: "10.1000/other",
    title: "Another host",
    authors: ["Bo Other"],
    year: 2023,
    venue: "Journal",
    cited: 1,
    references: ["10.1000/reck"],
  },
  {
    doi: "10.1000/reck",
    title: "Pembrolizumab versus chemotherapy",
    authors: ["Martin Reck", "Rina Hui"],
    year: 2016,
    venue: "New England Journal of Medicine",
    cited: 8917,
  },
  {
    doi: "10.1000/gandhi",
    title: "Pembrolizumab plus chemotherapy",
    authors: ["Leena Gandhi"],
    year: 2018,
    venue: "New England Journal of Medicine",
    cited: 7168,
  },
];

const known = (fields) => ({
  title: "A paper without much to say about it",
  authors: ["Some Body"],
  identifiers: {},
  source: "crossref",
  ...fields,
});

const printed = (fields) => ({
  authors: [],
  identifiers: {},
  source: "pdf",
  page: 0,
  x: 1,
  y: 1,
  ...fields,
});

async function stage(options = {}) {
  const app = await screen(MODULES, { http: net(PAPERS), ...options });
  app.library.libraryIndex.register();
  app.api.openAPI();
  const { refStorage, itemStateKey } = app.storage;
  // Lists made here belong to the window that Refs runs in.
  const inside = (value) => app.window.JSON.parse(JSON.stringify(value));
  return Object.assign(app, {
    refs: app.addon.api,
    save: (item, slot, refs) =>
      refStorage.set(item, slot, inside(refs), itemStateKey(item)),
    listOf: (item) =>
      app.references.referencesOf(app.subject.itemSubject(item)),
  });
}

/** Answers come from another window: compare what they say. */
const here = (value) => JSON.parse(JSON.stringify(value));
const same = (found, wanted, message) =>
  assert.deepEqual(here(found), here(wanted), message);

const titles = (list) => list && [...list.refs].map(({ title }) => title);

const tests = [
  [
    "it is there for as long as Refs can answer",
    async () => {
      const app = await stage();
      const { refs, addon } = app;
      const item = app.paper({ title: "Host", DOI: "10.1000/host" });
      await app.save(item, "FUSED", [known()]);
      assert.equal(refs.version, 2);
      assert.throws(() => {
        refs.savedReferences = undefined;
      });
      assert.equal(
        titles((await refs.savedReferences([item.id]))[0]).length,
        1,
      );
      let told = 0;
      refs.onChange(() => told++);
      addon.data.alive = false;
      app.api.closeAPI();
      assert.equal(addon.api, undefined);
      // Someone may still hold it.
      same(await refs.savedReferences([item.id]), [null]);
      same(await refs.readReferences([item.id]), [null]);
      assert.equal(typeof refs.onChange(() => told++), "function");
      assert.equal(app.asked.requests.length, 0);
      app.references.keepEdit(app.listOf(item), 0, known(), known());
      await app.settle(350);
      assert.equal(told, 0);
    },
  ],
  [
    "a saved list says what it is and what is in it, and asks nobody",
    async () => {
      const app = await stage();
      const { refs, paper, save } = app;
      const item = paper({ title: "Host", DOI: "10.1000/host" });
      const held = paper({
        title: "Pembrolizumab versus chemotherapy",
        DOI: "10.1000/RECK",
      });
      const before = Date.now();
      await save(item, "FUSED", [
        printed({
          number: 1,
          page: 10,
          text: "[1] Reck M, et al. Pembrolizumab versus chemotherapy. 2016.",
          title: "Pembrolizumab <i>versus</i> chemotherapy",
          authors: ["Martin Reck", "Rina Hui et al."],
          year: "2016",
          primaryVenue: "New England Journal of Medicine",
          issn: "0028-4793",
          type: "journalArticle",
          source: "crossref",
          identifiers: {
            DOI: "10.1000/RECK",
            PMID: "27718847",
            openAlex: "W2530966453",
            s2: "abc",
          },
          citationCount: 8917,
          countedBy: "openalex",
        }),
        // Neither a title nor anything else was recognised.
        printed({ number: 2, page: 11, text: "2. Something unreadable." }),
        known({
          title: "Only online",
          authors: ["A B"],
          authorsTruncated: true,
          onlineOnly: true,
          retracted: true,
          citationCount: 0,
          source: "crossref",
        }),
      ]);
      const [list] = await refs.savedReferences([item.id]);
      assert.ok(list.at >= before && list.at <= Date.now());
      same(
        { ...list, at: 0 },
        {
          at: 0,
          complete: true,
          fromPDF: true,
          sources: ["pdf", "crossref", "openalex"],
          refs: [
            {
              keys: [
                "doi:10.1000/reck",
                "openalex:W2530966453",
                "pmid:27718847",
                "title:2016:reck:pembrolizumabversuschemotherapy",
              ],
              doi: "10.1000/reck",
              openAlex: "W2530966453",
              pmid: "27718847",
              itemID: held.id,
              title: "Pembrolizumab versus chemotherapy",
              authors: ["Martin Reck", "Rina Hui"],
              moreAuthors: true,
              year: 2016,
              venue: "New England Journal of Medicine",
              issn: "0028-4793",
              type: "journalArticle",
              inPDF: true,
              number: 1,
              page: 11,
              text: "[1] Reck M, et al. Pembrolizumab versus chemotherapy. 2016.",
              citedBy: 8917,
              countedBy: "openalex",
            },
            {
              keys: [],
              authors: [],
              type: "journalArticle",
              inPDF: true,
              number: 2,
              page: 12,
              text: "2. Something unreadable.",
            },
            {
              keys: [],
              title: "Only online",
              authors: ["A B"],
              moreAuthors: true,
              type: "journalArticle",
              inPDF: false,
              citedBy: 0,
              countedBy: "crossref",
              retracted: true,
            },
          ],
        },
      );
      assert.equal(app.asked.requests.length, 0);
      // What a caller does with it stays with the caller.
      list.refs[0].title = "Changed";
      list.refs.length = 0;
      assert.equal(
        titles((await refs.savedReferences([item.id]))[0])[0],
        "Pembrolizumab versus chemotherapy",
      );
    },
  ],
  [
    "one answer for each ID, in its place",
    async () => {
      const app = await stage();
      const { refs, paper, save, items } = app;
      const one = paper({ title: "One", DOI: "10.1000/one" });
      const two = paper({ title: "Two", DOI: "10.1000/two" });
      const shared = paper({ title: "Shared", DOI: "10.1000/shared" });
      const never = paper({ title: "Never read" });
      const alone = items.get(never.getAttachments()[0]);
      const binned = paper({ title: "Binned" });
      const edited = paper({ title: "Edited", DOI: "10.1000/edited" });
      shared.libraryID = 2;
      for (const item of [one, two, shared, binned, edited])
        await save(item, "FUSED", [known({ title: `Cited by ${item.id}` })]);
      binned.deleted = true;
      edited.fields.DOI = "10.1000/another-paper";
      alone.parentItemID = undefined;
      const answer = await refs.savedReferences([
        shared.id,
        two.getAttachments()[0],
        never.id,
        404,
        binned.id,
        edited.id,
        alone.id,
        one.id,
        one.id,
      ]);
      const own = ({ id }) => [`Cited by ${id}`];
      same(answer.map(titles), [
        own(shared),
        own(two),
        null,
        null,
        null,
        null,
        null,
        own(one),
        own(one),
      ]);
      same(await refs.savedReferences([]), []);
      same(await refs.savedReferences([undefined, "x", {}]), [
        null,
        null,
        null,
      ]);
    },
  ],
  [
    "what was saved in two halves is put together, and nothing is written",
    async () => {
      const app = await stage();
      const { refs, paper, save } = app;
      const item = paper({ title: "Host", DOI: "10.1000/host" });
      const title = "A title that is long enough to be told from others";
      const about = { title, year: "2016", authors: ["Martin Reck"] };
      await save(item, "PDF", [printed({ number: 1, text: "x", ...about })]);
      await save(item, "API", [
        known({ ...about, identifiers: { DOI: "10.1000/reck" } }),
      ]);
      const { refStorage } = app.storage;
      const written = [];
      refStorage.set = async (...change) => void written.push(change);
      const [list] = await refs.savedReferences([item.id]);
      assert.equal(list.refs.length, 1);
      assert.equal(list.refs[0].doi, "10.1000/reck");
      assert.equal(list.refs[0].inPDF, true);
      same(list.sources, ["pdf", "crossref"]);
      assert.equal(written.length, 0);
    },
  ],
  [
    "what Refs shows is newer than what it has saved, a preview is not",
    async () => {
      const app = await stage();
      const { refs, paper, save, listOf } = app;
      const item = paper({ title: "Host", DOI: "10.1000/host" });
      await save(item, "FUSED", [known({ title: "Saved" })]);
      const list = listOf(item);
      list.refs = [known({ title: "Online while the PDF is read" })];
      list.provisional = true;
      const ask = async () => (await refs.savedReferences([item.id]))[0];
      same(titles(await ask()), ["Saved"]);
      list.provisional = false;
      list.partial = true;
      list.readAt = 1234;
      const shown = await ask();
      same(titles(shown), ["Online while the PDF is read"]);
      assert.equal(shown.complete, false);
      assert.equal(shown.at, 1234);
    },
  ],
  [
    "one work has the same names wherever it is found",
    async () => {
      const { refs } = await stage();
      const keys = (work) => [...refs.keysOf(work)];
      same(
        keys({
          doi: "https://doi.org/10.1056/NEJMoa1606774",
          openAlex: "https://openalex.org/W2530966453",
          pmid: "https://pubmed.ncbi.nlm.nih.gov/27718847",
          title: "Pembrolizumab <i>versus</i> Chemotherapy for Lung Cancer.",
          authors: ["Martin Reck"],
          year: 2016,
        }),
        [
          "doi:10.1056/nejmoa1606774",
          "openalex:W2530966453",
          "pmid:27718847",
          "title:2016:reck:pembrolizumabversuschemotherapyforlungcancer",
        ],
      );
      same(keys({ doi: "doi: 10.1056/NEJMoa1606774", pmid: 27718847 }), [
        "doi:10.1056/nejmoa1606774",
        "pmid:27718847",
      ]);
      // The same preprint, with and without the DOI that arXiv gives it.
      same(keys({ arxiv: "arXiv:1706.03762v5" }), ["arxiv:1706.03762"]);
      same(keys({ doi: "10.48550/arXiv.1706.03762" }), [
        "doi:10.48550/arxiv.1706.03762",
        "arxiv:1706.03762",
      ]);
      const byTitle = (title, author = "Reck M", year = "2016") =>
        keys({ title, authors: [author], year }).at(-1);
      const wanted = byTitle("Immunotherapy in non-small-cell lung cancer");
      // Hyphens at the end of a line, other hyphens, another form of the name.
      assert.equal(
        byTitle("Immuno-therapy in non–small-cell lung cancer", "Martin Reck"),
        wanted,
      );
      assert.equal(
        byTitle("IMMUNOTHERAPY IN NON-SMALL CELL LUNG CANCER", "Reck, M."),
        wanted,
      );
      for (const other of [
        byTitle("Immunotherapy in small-cell lung cancer"),
        byTitle("Immunotherapy in non-small-cell lung cancer", "Gandhi L"),
        byTitle("Immunotherapy in non-small-cell lung cancer", "Reck M", 2017),
      ])
        assert.notEqual(other, wanted);
      assert.notEqual(byTitle("Trastuzumab in HER2+ disease"), undefined);
      assert.notEqual(
        byTitle("Trastuzumab in HER2+ disease"),
        byTitle("Trastuzumab in HER2 disease"),
      );
      // Too vague to be told from others.
      for (const work of [
        { title: "Editorial", authors: ["Reck M"], year: 2016 },
        { title: "A title of some length", authors: ["Reck M"] },
        { title: "A title of some length", year: 2016 },
        { title: "肺癌", authors: ["李四"], year: 2016 },
        { doi: "CNKI:SUN:ABC", openAlex: "none", pmid: "x" },
        {},
        { doi: null, title: null, authors: null, year: null },
        null,
        undefined,
      ])
        same(keys(work), [], JSON.stringify(work));
      same(keys({ title: "肺癌诊疗指南", authors: ["李四"], year: 2015 }), [
        "title:2015:李四:肺癌诊疗指南",
      ]);
    },
  ],
  [
    "the library says which works it has, and what it knows stays out of the list",
    async () => {
      const app = await stage();
      const { refs, paper, save, listOf, references } = app;
      const item = paper({ title: "Host", DOI: "10.1000/host" });
      const title = "Pembrolizumab versus chemotherapy in lung cancer";
      const held = paper(
        { title, DOI: "10.1000/RECK", date: "2016" },
        { authors: ["Reck, Martin"] },
      );
      await save(item, "FUSED", [
        printed({ title, text: "x", year: "2016", authors: ["Reck M"] }),
        printed({ title: "Nobody has it", text: "y" }),
      ]);
      const [list] = await refs.savedReferences([item.id]);
      assert.equal(list.refs[0].itemID, held.id);
      assert.equal(list.refs[0].doi, "10.1000/reck");
      assert.equal(list.refs[0].keys[0], "doi:10.1000/reck");
      assert.ok(!("itemID" in list.refs[1]));
      const kept = await references.knownReferences(item);
      assert.equal(kept.refs[0].identifiers.DOI, undefined);
      assert.equal(kept.refs[0].libItemID, undefined);
      // What a list on screen says is left alone as well.
      const shown = listOf(item);
      shown.refs = [printed({ title, text: "x", year: "2016" })];
      await refs.savedReferences([item.id]);
      assert.equal(shown.refs[0].identifiers.DOI, undefined);
    },
  ],
  [
    "papers without a list are read when that is asked for, and kept",
    async () => {
      const app = await stage();
      const { refs, paper, save, asked, library } = app;
      const saved = paper({ title: "Saved", DOI: "10.1000/saved" });
      const host = paper({ title: "Host", DOI: "10.1000/host" });
      const other = paper({ title: "Other", DOI: "10.1000/other" });
      const nowhere = paper({ title: "Nowhere", DOI: "10.1000/nowhere" });
      const held = paper({ title: "In the library", DOI: "10.1000/reck" });
      await save(saved, "FUSED", [known({ title: "Known already" })]);
      library.id = 1;
      const steps = [];
      const ids = [saved, host, 0, other, nowhere].map((one) => one?.id ?? 404);
      const answer = await refs.readReferences(ids, {
        onProgress: (...step) => steps.push(step),
      });
      same(steps, [
        [1, 3],
        [2, 3],
        [3, 3],
      ]);
      same(answer.map(titles), [
        ["Known already"],
        [
          "Pembrolizumab versus chemotherapy",
          "Pembrolizumab plus chemotherapy",
        ],
        null,
        ["Pembrolizumab versus chemotherapy"],
        null,
      ]);
      const [, list] = answer;
      assert.equal(list.complete, true);
      assert.equal(list.fromPDF, false);
      same(list.sources, ["crossref", "openalex"]);
      // The lookup that follows is part of the answer.
      assert.equal(list.refs[0].openAlex, "W3");
      assert.equal(list.refs[0].citedBy, 8917);
      assert.equal(list.refs[0].itemID, held.id);
      assert.equal(list.refs[0].number, 1);
      assert.ok(
        !asked.requests.some((url) => url.includes("10.1000%2Fsaved")),
        "what is known isn't asked again",
      );
      const before = asked.requests.length;
      const again = await refs.savedReferences(ids);
      same(again.map(titles), answer.map(titles));
      assert.equal(again[1].refs[0].openAlex, "W3");
      assert.equal(asked.requests.length, before);
      // Without anyone who shows it, nothing appears on screen.
      assert.equal(asked.windows.length, 0);
    },
  ],
  [
    "reading can be stopped, and what was read by then is there",
    async () => {
      const waiting = [];
      const answer = net(PAPERS);
      const app = await stage({
        http: (url) =>
          url.includes("10.1000%2Fother")
            ? new Promise((done) => waiting.push(() => done(answer(url))))
            : answer(url),
      });
      const { refs, paper, window, settle, asked } = app;
      const host = paper({ title: "Host", DOI: "10.1000/host" });
      const other = paper({ title: "Other", DOI: "10.1000/other" });
      const more = Array.from({ length: 5 }, (_, at) =>
        paper({ title: `Later ${at}`, DOI: "10.1000/other" }),
      );
      const ids = [host, other, ...more].map(({ id }) => id);
      const stop = new window.AbortController();
      const reading = refs.readReferences(ids, { signal: stop.signal });
      await settle(60);
      stop.abort();
      const lists = await reading;
      same(titles(lists[0]), [
        "Pembrolizumab versus chemotherapy",
        "Pembrolizumab plus chemotherapy",
      ]);
      same(lists.slice(1), [null, null, null, null, null, null]);
      const before = asked.requests.length;
      for (const go of waiting) go();
      await settle(60);
      assert.equal(asked.requests.length, before, "and nobody is asked again");
      same(lists.slice(1), [null, null, null, null, null, null]);
      // A plain object will do, too.
      same(
        await refs.readReferences(ids.slice(1), { signal: { aborted: true } }),
        [null, null, null, null, null, null],
      );
    },
  ],
  [
    "being unreachable is not the same as having no list, and isn't tried forever",
    async () => {
      const app = await stage({
        http: net(PAPERS, new Set(["crossref", "openalex", "semanticscholar"])),
      });
      const { refs, paper, asked } = app;
      const ids = Array.from(
        { length: 12 },
        (_, at) => paper({ title: `Paper ${at}`, DOI: `10.1000/p${at}` }).id,
      );
      const steps = [];
      const lists = await refs.readReferences(ids, {
        onProgress: (done) => steps.push(done),
      });
      for (const list of lists)
        same(
          { ...list, at: 0 },
          {
            at: 0,
            complete: false,
            fromPDF: false,
            sources: [],
            refs: [],
          },
        );
      assert.ok(steps.length >= 6 && steps.length < 12, String(steps));
      assert.ok(!asked.requests.some((url) => url.includes("p11")));
      // Nothing of it is taken for a list.
      same(
        await refs.savedReferences(ids),
        ids.map(() => null),
      );
    },
  ],
  [
    "someone who leaves the paper does not end the reading for others",
    async () => {
      let go;
      const answer = net(PAPERS);
      const app = await stage({
        http: (url) =>
          go || !url.includes("crossref")
            ? answer(url)
            : new Promise((done) => (go = () => done(answer(url)))),
      });
      const { refs, paper, references, listOf, settle } = app;
      const host = paper({ title: "Host", DOI: "10.1000/host" });
      const list = listOf(host);
      const shown = [];
      let there = true;
      const view = {
        live: () => there,
        update: (change) => shown.push(change),
      };
      list.views.add(view);
      void references.loadReferences(list, {
        useCache: true,
        fromCurrentPage: false,
      });
      const reading = refs.readReferences([host.id]);
      await settle();
      there = false;
      references.leaveReferences(list, view);
      go();
      const [read] = await reading;
      assert.equal(read.refs.length, 2);
      assert.equal(read.complete, true);
    },
  ],
  [
    "whoever wants to know hears which lists are different now",
    async () => {
      const app = await stage();
      const { refs, paper, save, settle, references, listOf } = app;
      const host = paper({ title: "Host", DOI: "10.1000/host" });
      const other = paper({ title: "Other", DOI: "10.1000/other" });
      const heard = [];
      refs.onChange(() => {
        throw new Error("a listener with a fault");
      });
      const stop = refs.onChange((ids) => heard.push([...ids].sort()));
      await refs.readReferences([host.id, other.id]);
      assert.equal(heard.length, 0, "not one by one");
      await settle(350);
      same(heard, [[host.id, other.id]]);
      // A correction of the user.
      const list = listOf(host);
      references.correctEntry(list, list.refs[0], "Someone. Something. 2001.");
      await settle(350);
      same(heard.slice(1), [[host.id]]);
      // To look at a saved list, or to ask for it, changes nothing.
      await save(paper({ title: "Third" }), "FUSED", [known()]);
      await refs.savedReferences([host.id, other.id]);
      await settle(350);
      assert.equal(heard.length, 2);
      stop();
      stop();
      references.correctEntry(list, list.refs[1], "Someone. Else. 2002.");
      await settle(350);
      assert.equal(heard.length, 2);
    },
  ],
  [
    "a thousand lists leave Zotero time for other things",
    async () => {
      const app = await stage();
      const { refs, paper, save, window } = app;
      const items = Array.from({ length: 100 }, (_, at) =>
        paper({ title: `Paper ${at}`, DOI: `10.1000/p${at}` }, { pdf: false }),
      );
      for (const item of items)
        await save(
          item,
          "FUSED",
          Array.from({ length: 50 }, (_, at) =>
            known({
              title: `A cited work with quite an ordinary title, number ${at}`,
              year: "2016",
              identifiers: at % 3 ? { DOI: `10.1000/c${at}` } : {},
            }),
          ),
        );
      let pauses = 0;
      const { delay } = window.Zotero.Promise;
      window.Zotero.Promise.delay = (ms) => {
        pauses++;
        return delay(ms);
      };
      const ids = items.map(({ id }) => id);
      const lists = await refs.savedReferences([...ids, ...ids, ...ids]);
      assert.equal(lists.length, 300);
      assert.ok(lists.every((list) => list.refs.length === 50));
      assert.ok(pauses > 5, String(pauses));
    },
  ],
];

await runAll(tests);
