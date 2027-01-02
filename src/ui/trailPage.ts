import { config } from "../../package.json";
import { post } from "../kit/messages";
import { guard } from "../utils/guard";
import { getString } from "../utils/locale";
import { clearTimeout, setTimeout } from "../utils/window";
import { isCommand, take } from "./dom";
import { iconFile } from "./icons";
import { removeMenu } from "./menu";
import { registerTheme, unregisterTheme } from "./theme";
import { Trail, trailCSS } from "./trail";
import { openInZest } from "./zest";

/**
 * Where 引文脉络 is shown: as a page in Zest's workbench if Zest is there,
 * otherwise in a window of Refs. The document is the same.
 *
 * Inside the workbench the two talk in messages, each a JSON object:
 *
 * - to the page: `{"type":"paper","itemID":1}`, look at this paper;
 * - from the page: `{"type":"ready"}` once it listens,
 *   `{"type":"paper","itemID":1}` when a paper was chosen in it, and
 *   `{"type":"bye"}` when Refs stops and the page is empty from now on.
 */
export const TRAIL = "trail";

const URL = `chrome://${config.addonRef}/content/trail.xhtml`;

type MainWindow = _ZoteroTypes.MainWindow;

interface Page {
  win: Window;
  trail: Trail;
  embedded: boolean;
  stop(): void;
}

const pages = new Map<Window, Page>();

/** What another plugin needs to take the page in. */
export const describePage = () => ({
  id: TRAIL,
  title: getString("trail"),
  icon: iconFile("trail.svg"),
  url: URL,
});

/** Zotero's window the page belongs to, or another one once that is closed. */
function mainOf(win: Window): MainWindow {
  const opener = win.parent?.opener as MainWindow | null;
  return opener && !opener.closed && opener.ZoteroPane
    ? opener
    : Zotero.getMainWindow();
}

// ---------- the document ----------

/** Zotero's own colours are only in its main window. */
const pageCSS = `
:root {
  color-scheme: light dark;
  --material-background: #fff; --material-sidepane: #fff; --color-background: #fff;
  --fill-primary: rgb(0 0 0 / .88); --fill-secondary: rgb(0 0 0 / .58); --fill-tertiary: rgb(0 0 0 / .4); --fill-quarternary: rgb(0 0 0 / .1); --fill-quinary: rgb(0 0 0 / .05);
  --color-focus-border: AccentColor;
}
@media (prefers-color-scheme: dark) {
  :root {
    --material-background: #1e1e1e; --material-sidepane: #1e1e1e; --color-background: #1e1e1e;
    --fill-primary: rgb(255 255 255 / .9); --fill-secondary: rgb(255 255 255 / .6); --fill-tertiary: rgb(255 255 255 / .42); --fill-quarternary: rgb(255 255 255 / .14); --fill-quinary: rgb(255 255 255 / .07);
  }
}
html, body { height: 100%; margin: 0; }
body { background-color: var(--material-background); color: var(--fill-primary); font: var(--zotero-font-size, 13px)/1.4 system-ui, sans-serif; overflow: hidden; }
`;

/** The size of the words is set in Zotero and can change at any time. */
function followSize(win: Window, changed: () => void) {
  const apply = guard("trail.size", () => {
    const main = mainOf(win);
    if (!main || main.closed || win.closed) return;
    // Zotero may say it in any unit, and only its own window can tell.
    const probe = main.document.createElement("div");
    probe.style.cssText =
      "position: absolute; visibility: hidden; font-size: var(--zotero-font-size, 13px)";
    main.document.documentElement!.append(probe);
    const size = main.getComputedStyle(probe)?.fontSize;
    probe.remove();
    const root = win.document.documentElement as unknown as HTMLElement;
    if (size) root.style.setProperty("--zotero-font-size", size);
    changed();
  });
  apply();
  let timer: number | undefined;
  const observer = Zotero.Prefs.registerObserver(
    "extensions.zotero.fontSize",
    // Zotero changes its own windows first.
    () => {
      clearTimeout(timer);
      timer = setTimeout(apply, 0);
    },
    true,
  );
  return () => {
    clearTimeout(timer);
    Zotero.Prefs.unregisterObserver(observer);
  };
}

/** called by addon/content/trail.js */
export function openPage(win: Window) {
  if (!addon.data.alive || pages.has(win)) return;
  const doc = win.document;
  const embedded = win.parent !== win;
  const style = doc.createElement("style");
  style.textContent = pageCSS;
  doc.documentElement!.append(style);
  registerTheme(win);
  const own = doc.createElement("style");
  own.textContent = trailCSS;
  doc.documentElement!.append(own);

  const tell = (message: object) => {
    if (embedded) post(win, win.parent!, message);
  };
  const trail = new Trail(doc, {
    main: () => mainOf(win),
    chose: ({ id }) => tell({ type: "paper", itemID: id }),
    titled: (title) => {
      doc.title = `${getString("trail")} · ${title}`;
    },
  });
  doc.body!.append(trail.element);
  const hear = guard("trail.message", (event: MessageEvent) => {
    if (event.source !== win.parent || typeof event.data !== "string") return;
    const { type, itemID } = JSON.parse(event.data);
    if (type === "paper") void lookAt(trail, Number(itemID));
  });
  const key = (event: KeyboardEvent) => {
    const close =
      event.key === "Escape" || (isCommand(event) && event.key === "w");
    if (!close || event.defaultPrevented) return;
    take(event);
    win.close();
  };
  const unfollow = followSize(win, () => trail.resized());
  const page: Page = {
    win,
    trail,
    embedded,
    stop() {
      pages.delete(win);
      win.removeEventListener("message", hear);
      win.removeEventListener("keydown", key);
      unfollow();
      trail.dispose();
      removeMenu(win);
      unregisterTheme(win);
    },
  };
  pages.set(win, page);
  win.addEventListener("unload", () => page.stop(), { once: true });
  if (embedded) win.addEventListener("message", hear);
  else {
    win.addEventListener("keydown", key);
    const wanted = waiting;
    waiting = undefined;
    if (wanted) void lookAt(trail, wanted);
  }
  tell({ type: "ready" });
}

function lookAt(trail: Trail, itemID: number) {
  const item = Zotero.Items.get(itemID) as Zotero.Item | false;
  const paper = item && (item.topLevelItem ?? item);
  if (paper && paper.isRegularItem() && !trail.isAbout(paper))
    return trail.open(paper);
}

// ---------- opening and closing ----------

/** The paper for the window that is being opened. */
let waiting: number | undefined;
let opened: Window | null = null;

export async function openTrail(main: Window, item: Zotero.Item) {
  if (await openInZest(TRAIL, item.id)) return;
  if (!addon.data.alive) return;
  const page = opened && !opened.closed && pages.get(opened);
  if (page) {
    void lookAt(page.trail, item.id);
    page.win.focus();
    return;
  }
  waiting = item.id;
  // It is still on its way.
  if (opened && !opened.closed) return;
  const { availWidth, availHeight } = main.screen;
  const width = Math.min(1180, (availWidth || Infinity) - 40);
  const height = Math.min(780, (availHeight || Infinity) - 60);
  opened = (main as any).openDialog(
    URL,
    "",
    `chrome,centerscreen,resizable,width=${width},height=${height}`,
  );
}

/** Refs stops: nothing of it may stay behind. */
export function closePages() {
  for (const page of [...pages.values()]) {
    page.stop();
    if (page.embedded) post(page.win, page.win.parent!, { type: "bye" });
    else page.win.close();
  }
  if (opened && !opened.closed) opened.close();
  opened = null;
  waiting = undefined;
}
