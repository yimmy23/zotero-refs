import { config } from "../../package.json";
import {
  clearInterval,
  clearTimeout,
  getWin,
  setInterval,
  setTimeout,
} from "../utils/window";

/**
 * A PDF that nobody has open, for the parser.
 *
 * The parser has to know where every line stands, and Zotero's full text
 * doesn't say. So a hidden page reads the file with the pdf.js of Zotero's
 * own reader. Nothing is drawn, a worker does the work, and there is never
 * more than one PDF in memory. The page goes soon after the last one.
 */

const PDFJS = "resource://zotero/reader/pdf";
/** How long the page waits for another PDF, in ms. */
const LINGER = 5_000;
/** A file that has not opened by then is left alone. */
const PATIENCE = 30_000;
/** All of a file has to be in memory. */
const LARGEST = 300 * 1024 * 1024;

interface Loading {
  promise: Promise<{ numPages: number; getPage(at: number): Promise<object> }>;
  destroy(): Promise<void>;
}

interface Library {
  getDocument(options: object): Loading;
  GlobalWorkerOptions: { workerPort: Worker | null };
}

type PageWindow = Window &
  typeof globalThis & {
    /** From addon/content/closedPDF.js. */
    load(url: string): Promise<Partial<Library>>;
    pdfjsLib?: Library;
  };

interface Page {
  win: PageWindow;
  library: Library;
  newWorker(): Worker;
}

let frame: HTMLIFrameElement | undefined;
let page: Promise<Page> | undefined;
let leaving: number | undefined;
/** Ends the reading that is under way. */
let interrupt: ((reason: Error) => void) | undefined;
/** This Zotero has its pdf.js somewhere else, if at all. */
let missing = false;

async function openPage(): Promise<Page> {
  const { document } = getWin();
  const element = document.createElementNS(
    "http://www.w3.org/1999/xhtml",
    "iframe",
  ) as HTMLIFrameElement;
  element.style.display = "none";
  // Zotero's window hears that a page inside has loaded only while the event
  // is on its way in.
  const loaded = new Promise<void>((resolve) => {
    const check = () => {
      if ("load" in (element.contentWindow ?? {})) resolve();
    };
    element.addEventListener("load", check, true);
  });
  element.src = `chrome://${config.addonRef}/content/closedPDF.html`;
  frame = element;
  document.documentElement!.append(element);
  await loaded;
  const win = element.contentWindow as PageWindow;
  // Zotero 7 has a script that leaves a global behind, later ones a module.
  for (const [ending, type] of [
    ["mjs", "module"],
    ["js", "classic"],
  ] as const)
    try {
      const module = await win.load(`${PDFJS}/build/pdf.${ending}`);
      const library = module.getDocument ? (module as Library) : win.pdfjsLib;
      if (!library) continue;
      const url = `${PDFJS}/build/pdf.worker.${ending}`;
      return { win, library, newWorker: () => new win.Worker(url, { type }) };
    } catch (error) {
      ztoolkit.log(`[closedPDF] no pdf.${ending}`, error);
    }
  missing = true;
  throw new Error("pdf.js was not found");
}

/** Nothing of it stays behind, or only what is in another window. */
export function closePage(win?: Window) {
  if (win && frame?.ownerDocument?.defaultView !== win) return;
  clearTimeout(leaving);
  frame?.remove();
  frame = page = undefined;
  interrupt?.(new Error("the page was closed"));
}

/** The first PDF of an item that is there. */
async function fileOf(item: Zotero.Item) {
  for (const attachment of await item.getBestAttachments()) {
    if (!attachment.isPDFAttachment()) continue;
    const path = await attachment.getFilePathAsync();
    if (path) return { itemID: attachment.id, path };
  }
  return undefined;
}

/** The parts of a reader that the parser looks at. */
const standIn = (
  itemID: number,
  pdfLoadingTask: Loading,
  pdfDocument: object,
  pages: object[],
) => ({
  itemID,
  _internalReader: {
    _primaryView: {
      _iframeWindow: {
        closed: false,
        PDFViewerApplication: {
          pdfLoadingTask,
          pdfDocument,
          pdfViewer: {
            pagesPromise: Promise.resolve(),
            _pages: pages.map((pdfPage) => ({ pdfPage })),
          },
        },
      },
    },
  },
});

async function open<T>(
  item: Zotero.Item,
  read: (reader: object) => Promise<T>,
  stopped: () => boolean,
): Promise<T | undefined> {
  const file = !missing && (await fileOf(item));
  if (!file || stopped()) return undefined;
  clearTimeout(leaving);
  let ended = false;
  let opened = false;
  let worker: Worker | undefined;
  let task: Loading | undefined;
  const run = async () => {
    const { win, library, newWorker } = await (page ??= openPage());
    // The array has to be one of the page's own to be handed on uncopied.
    const { IOUtils } = win;
    const { size = 0 } = await IOUtils.stat(file.path);
    if (ended || size > LARGEST) return undefined;
    const data = await IOUtils.read(file.path);
    if (ended) return undefined;
    library.GlobalWorkerOptions.workerPort = worker = newWorker();
    task = library.getDocument({
      data,
      cMapUrl: `${PDFJS}/web/cmaps/`,
      cMapPacked: true,
      standardFontDataUrl: `${PDFJS}/web/standard_fonts/`,
      isEvalSupported: false,
      verbosity: 0,
    });
    const document = await task.promise;
    const pages = await Promise.all(
      Array.from({ length: document.numPages }, (_, at) =>
        document.getPage(at + 1),
      ),
    );
    opened = true;
    return read(standIn(file.itemID, task, document, pages));
  };
  // A worker or a page that is gone answers nothing any more.
  let watch: number | undefined;
  const deadline = Date.now() + PATIENCE;
  const halted = new Promise<undefined>((resolve, reject) => {
    interrupt = reject;
    watch = setInterval(() => {
      if (stopped()) resolve(undefined);
      else if (!opened && Date.now() > deadline)
        reject(new Error("the PDF did not open"));
    }, 100);
  });
  try {
    return await Promise.race([run(), halted]);
  } finally {
    ended = true;
    interrupt = undefined;
    clearInterval(watch);
    task?.destroy().catch(() => {});
    worker?.terminate();
    // A page that did not get that far may be broken: the next PDF gets
    // another one.
    if (task) leaving = setTimeout(closePage, LINGER);
    else closePage();
  }
}

let last: Promise<unknown> = Promise.resolve();

/**
 * Let the parser read the PDF of an item although it isn't open, as soon as
 * it is its turn. undefined if there is no such file, or if it was stopped.
 */
export function readClosedPDF<T>(
  item: Zotero.Item,
  read: (reader: object) => Promise<T>,
  stopped: () => boolean,
): Promise<T | undefined> {
  const turn = last.then(() =>
    stopped() ? undefined : open(item, read, stopped),
  );
  last = turn.catch(() => {});
  return turn;
}
