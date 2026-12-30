import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { URL } from "node:url";
import { transformSync } from "esbuild";

// The real module that reads PDFs nobody has open. The page, pdf.js and the
// clock are made up; Chromium and Zotero have to show that the real ones do.
const compiled = transformSync(
  readFileSync(new URL("../src/pdf/closedPDF.ts", import.meta.url), "utf8"),
  { loader: "ts", format: "cjs", target: "es2022" },
).code;

const settle = async () => {
  for (let i = 0; i < 60; i++) await Promise.resolve();
};
const never = new Promise(() => {});

/** A Zotero window and what happens in it. */
function setup({ pdfjs = ["mjs"], size = 1000, opens = async () => 3 } = {}) {
  const timers = new Map();
  let sequence = 0;
  const schedule = (repeating) => (run, ms) => {
    timers.set(++sequence, { run, ms, repeating });
    return sequence;
  };
  const log = [];
  const pages = [];
  const win = {
    document: {
      createElementNS: () => newFrame(),
      documentElement: {
        append(frame) {
          pages.push(frame);
          void Promise.resolve().then(() => frame.onload());
        },
      },
    },
  };
  win.document.defaultView = win;
  function newFrame() {
    const library = {
      GlobalWorkerOptions: { workerPort: null },
      getDocument({ data, ...options }) {
        const worker = library.GlobalWorkerOptions.workerPort;
        log.push(`open ${data.of}`);
        frame.options = options;
        const task = {
          destroy: async () => void log.push(`close ${data.of}`),
        };
        assert.equal(worker.alive, true);
        task.promise = Promise.resolve(opens(data.of)).then((numPages) => ({
          numPages,
          getPage: async (at) => ({ page: at }),
        }));
        return task;
      },
    };
    const inner = {
      IOUtils: {
        stat: async () => ({ size }),
        read: async (path) => {
          log.push(`read ${path}`);
          await frame.reading;
          return { of: path };
        },
      },
      load: async (url) => {
        const ending = url.match(/pdf\.(\w+)$/)[1];
        log.push(`load ${ending}`);
        if (!pdfjs.includes(ending)) throw new Error("404");
        if (ending === "mjs") return library;
        inner.pdfjsLib = library;
        return {};
      },
      Worker: class {
        alive = true;
        constructor(url, { type }) {
          Object.assign(this, { url, type });
          frame.workers.push(this);
        }
        terminate() {
          this.alive = false;
        }
      },
    };
    const frame = {
      style: {},
      workers: [],
      ownerDocument: win.document,
      contentWindow: inner,
      // A listener that doesn't capture is never called in Zotero's window.
      onload() {},
      addEventListener(_type, run, capture) {
        if (capture === true) frame.onload = run;
      },
      remove: () => pages.splice(pages.indexOf(frame), 1),
    };
    return frame;
  }
  const module = { exports: {} };
  new Function("module", "exports", "require", "ztoolkit", compiled)(
    module,
    module.exports,
    (name) =>
      name.endsWith("package.json")
        ? { config: { addonRef: "refs" } }
        : {
            getWin: () => win,
            setTimeout: schedule(false),
            setInterval: schedule(true),
            clearTimeout: (id) => timers.delete(id),
            clearInterval: (id) => timers.delete(id),
          },
    { log: () => {} },
  );
  let nextID = 100;
  const paper = (...paths) => ({
    getBestAttachments: async () =>
      paths.map((path) => ({
        id: nextID++,
        isPDFAttachment: () => !String(path).endsWith(".html"),
        getFilePathAsync: async () => path,
      })),
  });
  return {
    ...module.exports,
    paper,
    log,
    pages,
    win,
    timers,
    /** Let everything happen that waits for this long. */
    async pass(ms) {
      await settle();
      for (const [id, timer] of [...timers]) {
        if (timer.ms !== ms) continue;
        if (!timer.repeating) timers.delete(id);
        timer.run();
      }
      await settle();
    },
  };
}
const going = () => false;
/** What the parser gets to see. */
const appOf = (reader) =>
  reader._internalReader._primaryView._iframeWindow.PDFViewerApplication;

test("the parser gets the pages of a file that is not open, and nothing stays behind", async () => {
  const { readClosedPDF, paper, log, pages, pass, timers } = setup();
  let page;
  const read = async (reader) => {
    [page] = pages;
    const app = appOf(reader);
    await app.pdfLoadingTask.promise;
    await app.pdfViewer.pagesPromise;
    assert.equal(reader.itemID, 101, "the PDF, not the web page before it");
    assert.ok(app.pdfDocument);
    return app.pdfViewer._pages.map(({ pdfPage }) => pdfPage.page);
  };
  const item = paper("/a.html", "/a.pdf");
  assert.deepEqual(await readClosedPDF(item, read, going), [1, 2, 3]);
  assert.deepEqual(log, [
    "load mjs",
    "read /a.pdf",
    "open /a.pdf",
    "close /a.pdf",
  ]);
  const [worker] = page.workers;
  assert.equal(worker.alive, false);
  assert.equal(worker.type, "module");
  assert.match(worker.url, /^resource:\/\/zotero\/.*\/pdf\.worker\.mjs$/);
  assert.match(page.src, /^chrome:\/\/refs\/content\/closedPDF\.html$/);
  assert.equal(page.style.display, "none");
  // Chinese PDFs name character maps that come with the reader.
  assert.match(page.options.cMapUrl, /^resource:\/\/zotero\/.*\/cmaps\/$/);
  // The next one soon after finds the page still there, with a new worker.
  const next = readClosedPDF(paper("/b.pdf"), async () => "read", going);
  assert.equal(await next, "read");
  assert.equal(log.filter((line) => line === "load mjs").length, 1);
  assert.equal(page.workers.length, 2);
  assert.equal(pages.length, 1);
  await pass(5000);
  assert.equal(pages.length, 0);
  assert.equal(timers.size, 0);
});

test("one PDF is read at a time, in the order in which they were asked for", async () => {
  const { readClosedPDF, paper, log, pages } = setup();
  let open = 0;
  const results = await Promise.all(
    ["/a.pdf", "/b.pdf", "/c.pdf"].map((path) =>
      readClosedPDF(
        paper(path),
        async () => {
          assert.equal(++open, 1);
          await settle();
          open--;
          if (path === "/b.pdf") throw new Error("not to be parsed");
          return path;
        },
        going,
      ).catch(({ message }) => message),
    ),
  );
  assert.deepEqual(results, ["/a.pdf", "not to be parsed", "/c.pdf"]);
  assert.deepEqual(
    log.filter((line) => /^(open|close)/.test(line)),
    ["/a.pdf", "/b.pdf", "/c.pdf"].flatMap((at) => [
      `open ${at}`,
      `close ${at}`,
    ]),
  );
  assert.equal(pages.length, 1);
});

test("whoever stops waits no longer, and nothing goes on without them", async () => {
  let stopped = false;
  const stop = () => stopped;
  // While it waits for its turn.
  const { readClosedPDF, paper, log, pages, pass } = setup({
    opens: (path) => (path === "/slow.pdf" ? never : 1),
  });
  const slow = readClosedPDF(paper("/slow.pdf"), () => "read", stop);
  const next = readClosedPDF(paper("/next.pdf"), () => "read", stop);
  await settle();
  const [page] = pages;
  assert.equal(page.workers[0].alive, true);
  stopped = true;
  await pass(100);
  assert.equal(await slow, undefined);
  assert.equal(await next, undefined);
  assert.equal(page.workers[0].alive, false);
  assert.deepEqual(log, [
    "load mjs",
    "read /slow.pdf",
    "open /slow.pdf",
    "close /slow.pdf",
  ]);
  // While the file is read.
  stopped = false;
  let finish;
  page.reading = new Promise((resolve) => (finish = resolve));
  const reading = readClosedPDF(paper("/c.pdf"), () => "read", stop);
  await settle();
  stopped = true;
  await pass(100);
  assert.equal(await reading, undefined);
  finish();
  await settle();
  assert.equal(page.workers.length, 1, "no worker for a file nobody wants");
  assert.equal(log.at(-1), "read /c.pdf");
});

test("a window that is closed takes the page and the reading along", async () => {
  const { readClosedPDF, closePage, paper, pages, win } = setup();
  const cut = readClosedPDF(paper("/a.pdf"), () => never, going);
  await settle();
  const [page] = pages;
  closePage({});
  assert.equal(pages.length, 1, "it was another window");
  closePage(win);
  await assert.rejects(cut, /closed/);
  assert.equal(page.workers[0].alive, false);
  assert.equal(pages.length, 0);
  // The next one gets a page of its own.
  const read = readClosedPDF(paper("/b.pdf"), async () => "read", going);
  assert.equal(await read, "read");
  assert.equal(pages.length, 1);
  assert.notEqual(pages[0], page);
  closePage();
  assert.equal(pages.length, 0);
});

test("a PDF that does not open is given up, and the next one is read", async (t) => {
  const { readClosedPDF, paper, pass } = setup({
    opens: async (path) => {
      if (path === "/damaged.pdf") throw new Error("Invalid PDF structure");
      return path === "/hanging.pdf" ? never : 1;
    },
  });
  const read = async () => "read";
  await assert.rejects(
    readClosedPDF(paper("/damaged.pdf"), read, going),
    /Invalid/,
  );
  const now = Date.now();
  const clock = t.mock.method(Date, "now", () => now);
  const hanging = readClosedPDF(paper("/hanging.pdf"), read, going);
  hanging.catch(() => {});
  await pass(100);
  clock.mock.mockImplementation(() => now + 31_000);
  await pass(100);
  await assert.rejects(hanging, /did not open/);
  // A long list has all the time the parser gives itself.
  let parsed;
  const long = readClosedPDF(
    paper("/long.pdf"),
    () => new Promise((resolve) => (parsed = resolve)),
    going,
  );
  await settle();
  clock.mock.mockImplementation(() => now + 90_000);
  await pass(100);
  parsed("read");
  assert.equal(await long, "read");
});

test("files that are not there or too large are left alone", async () => {
  const { readClosedPDF, paper, log, pages } = setup();
  const fail = () => assert.fail("read");
  for (const item of [paper(), paper(false), paper("/page.html")])
    assert.equal(await readClosedPDF(item, fail, going), undefined);
  assert.equal(pages.length, 0);
  assert.deepEqual(log, []);
  const large = setup({ size: 2 ** 30 });
  const item = large.paper("/scan.pdf");
  assert.equal(await large.readClosedPDF(item, fail, going), undefined);
  assert.deepEqual(large.log, ["load mjs"]);
});

test("Zotero 7 has pdf.js as a script, and without any nobody tries twice", async () => {
  const seven = setup({ pdfjs: ["js"] });
  let page;
  const read = async () => {
    [page] = seven.pages;
    return "read";
  };
  const item = seven.paper("/a.pdf");
  assert.equal(await seven.readClosedPDF(item, read, going), "read");
  assert.deepEqual(seven.log.slice(0, 2), ["load mjs", "load js"]);
  assert.equal(page.workers[0].type, "classic");
  assert.match(page.workers[0].url, /pdf\.worker\.js$/);

  const other = setup({ pdfjs: [] });
  await assert.rejects(
    other.readClosedPDF(other.paper("/a.pdf"), read, going),
    /not found/,
  );
  assert.equal(other.pages.length, 0);
  const again = other.readClosedPDF(other.paper("/a.pdf"), read, going);
  assert.equal(await again, undefined);
  assert.equal(other.log.length, 2);
});
