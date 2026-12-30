import { registerItemSection } from "./itemSection";
import { config } from "../../package.json";
import { getLocaleID, getString } from "../utils/locale";
import { getPref, setPref } from "../utils/prefs";
import { setTimeout, clearTimeout } from "../utils/window";
import { itemStateKey } from "../core/storage";
import { itemSubject } from "../core/subject";
import { formatReferences } from "../core/refExport";
import type { ExportFormat } from "../core/refExport";
import {
  beginEdit,
  isEditable,
  keepEdit,
  leaveReferences,
  loadReferences,
  referencesOf,
  showReferences,
} from "../model/references";
import type { ReferenceList } from "../model/references";
import { isShown, tell } from "../model/list";
import type { ListView } from "../model/list";
import { runBatchImport } from "./batchImport";
import {
  renderRefRow,
  filterRows,
  keywordPredicate,
  referenceSearchText,
  closePopup,
} from "./rows";
import { guard, guardAsync } from "../utils/guard";
import type { RowContext } from "./rows";
import {
  actionButton,
  createSearch,
  iconButton,
  openMenu,
  setListMessage,
} from "./controls";

/**
 * The "References" item pane section (library + reader). What the list holds
 * and how it is loaded is in model/references.ts; this file only paints it.
 *
 * Interactions:
 *   - refresh click: refresh (cache-first)
 *   - refresh long-press (>=1s): ignore local cache, force re-fetch
 *   - Ctrl+refresh: parse the PDF from the current page backwards (theses)
 *   - double-click on the count label: copy all references
 *   - per-row: copy / edit / locate / import(+) / unlink(−) / hover popup
 * Plus: import-all button, export menu, search box.
 *
 * The section body is shared and re-rendered as the user switches items, so
 * a slow answer for item A must never paint into item B's panel.
 */

const panels = new WeakMap<
  HTMLElement,
  { list: ReferenceList; view: ListView }
>();
const scrollPositions = new WeakMap<HTMLElement, number>();
const helpObservers = new WeakMap<HTMLElement, IntersectionObserver>();

function isPanelLive(body: HTMLElement): boolean {
  const panel = panels.get(body);
  return !!panel && isShown(panel.list, panel.view);
}

function disposePanel(body: HTMLElement) {
  stopWatchingHelp(body);
  const panel = panels.get(body);
  panels.delete(body);
  scrollPositions.delete(body);
  if (panel) leaveReferences(panel.list, panel.view);
}

function copyAll(list: ReferenceList) {
  const text = formatReferences(list.refs, "text");
  new ztoolkit.Clipboard().addText(text, "text/unicode").copy();
  new ztoolkit.ProgressWindow(getString("progress-refs"))
    .createLine({ text: getString("panel-copy-all-done"), type: "success" })
    .show();
}

function exportRefs(list: ReferenceList, format: ExportFormat) {
  const out = formatReferences(list.refs, format);
  new ztoolkit.Clipboard().addText(out, "text/unicode").copy();
  new ztoolkit.ProgressWindow(getString("progress-refs"))
    .createLine({
      text: `${getString("panel-export-done")} (${format})`,
      type: "success",
    })
    .show();
}

function stopWatchingHelp(body: HTMLElement) {
  helpObservers.get(body)?.disconnect();
  helpObservers.delete(body);
}

// Zotero may render a section long before it scrolls into view.
function showHelp(body: HTMLElement, manual = false) {
  if (!manual && getPref("rowHelpSeen") !== false) return;
  const doc = body.ownerDocument!;
  const existing = body.querySelector<HTMLElement>(".references-help");
  if (existing) {
    if (manual) {
      stopWatchingHelp(body);
      setPref("rowHelpSeen", true);
      existing.querySelector("button")?.focus();
    }
    return;
  }
  const list = body.querySelector<HTMLElement>(".references-list");
  if (!list) return;
  const box = doc.createElement("div");
  box.className = "references-help";
  const close = doc.createElement("button");
  close.type = "button";
  close.textContent = "×";
  close.setAttribute("aria-label", getString("panel-help-close"));
  close.addEventListener("click", () => {
    stopWatchingHelp(body);
    setPref("rowHelpSeen", true);
    box.remove();
    body.querySelector<HTMLElement>(".references-more")?.focus();
  });
  const title = doc.createElement("strong");
  title.textContent = getString("panel-help");
  box.append(
    close,
    title,
    doc.createElement("br"),
    getString("panel-help-body", {
      args: { key: Zotero.isMac ? "⌘" : "Ctrl" },
    }),
  );
  list.before(box);
  if (manual) {
    setPref("rowHelpSeen", true);
    close.focus();
    return;
  }
  const observer = new doc.defaultView!.IntersectionObserver(
    (entries: IntersectionObserverEntry[]) => {
      if (
        helpObservers.get(body) !== observer ||
        !entries.some((e) => e.intersectionRatio >= 0.6)
      )
        return;
      stopWatchingHelp(body);
      if (!box.isConnected) return;
      if (getPref("rowHelpSeen")) box.remove();
      else setPref("rowHelpSeen", true);
    },
    { threshold: 0.6 },
  );
  helpObservers.set(body, observer);
  observer.observe(box);
}

/** monotonically increasing id for chunked list renders */
let renderSeq = 0;

/** What is said about the list, apart from its rows. */
function paintStatus(
  body: HTMLElement,
  list: ReferenceList,
  setSectionSummary: (s: string) => void,
) {
  const rows = body.querySelector<HTMLElement>(".references-list");
  const count = body.querySelector<HTMLElement>(".references-count");
  if (!rows || !count) return;
  body.setAttribute("aria-busy", String(list.loading));
  const refresh = body.querySelector<HTMLButtonElement>(".references-refresh");
  if (refresh) refresh.disabled = list.loading;
  const importAll = body.querySelector<HTMLButtonElement>(".references-import");
  if (importAll) importAll.disabled = list.importing || !list.refs.length;
  const progress = [list.progress?.pdf, list.progress?.online]
    .filter(Boolean)
    .join(" · ");
  const shown = list.refs.length;
  count.textContent =
    progress ||
    (shown
      ? [
          `${shown} ${getString("panel-count-suffix")}`,
          list.sourceUsed,
          !list.loading && list.failed && getString("panel-load-failed"),
        ]
          .filter(Boolean)
          .join(" · ")
      : "");
  setSectionSummary(shown ? `${shown}` : "");
  if (!shown)
    setListMessage(
      rows,
      getString(
        list.loading
          ? "panel-loading"
          : list.loadedOnce || list.emptyMessage
            ? (list.emptyMessage ?? "panel-empty")
            : "panel-ready",
      ),
    );
}

function renderList(
  body: HTMLElement,
  list: ReferenceList,
  setSectionSummary: (s: string) => void,
) {
  const rows = body.querySelector<HTMLElement>(".references-list");
  const item = list.subject.item;
  if (!rows || !item) return;
  const win = body.ownerDocument?.defaultView;
  if (win) closePopup(win);
  const scrollTop = scrollPositions.get(body) ?? rows.scrollTop;
  rows.textContent = "";
  paintStatus(body, list, setSectionSummary);
  if (list.refs.length && isEditable(list)) showHelp(body);
  const originals = [...list.refs];
  const ctx: RowContext = {
    hostItem: item,
    list: rows,
    numbered: true,
    editable: isEditable(list),
    onEditStart: () => beginEdit(list),
    onEdited: (ref, index) => keepEdit(list, index, ref, originals[index]),
  };
  // chunked rendering keeps the pane responsive for long bibliographies.
  // The token cancels any older chunk chain still scheduled for this same
  // list (same item re-rendered) — without it two chains interleave rows.
  const token = String(++renderSeq);
  rows.dataset.renderToken = token;
  const CHUNK = 25;
  let i = 0;
  const renderChunk = () => {
    if (!isPanelLive(body)) return;
    if (!rows.isConnected || rows.dataset.renderToken !== token) return;
    const end = Math.min(i + CHUNK, list.refs.length);
    for (; i < end; i++) {
      renderRefRow(ctx, list.refs, i);
    }
    // keep the active filter applied to every chunk as it lands
    const search = body.querySelector<HTMLInputElement>(
      ".references-search input",
    );
    if (search?.value) filterRows(rows, search.value);
    if (i < list.refs.length) setTimeout(renderChunk, 0);
    else if (scrollTop) rows.scrollTop = scrollTop;
  };
  renderChunk();
}

function buildToolbar(
  body: HTMLElement,
  item: Zotero.Item,
  list: ReferenceList,
) {
  const doc = body.ownerDocument!;
  const toolbar = doc.createElement("div");
  toolbar.className = "references-toolbar";

  const count = doc.createElement("span");
  count.className = "references-count";
  count.title = getString("panel-copy-all-tip");
  count.addEventListener("dblclick", () => copyAll(list));
  toolbar.append(count);

  const actions = doc.createElement("div");
  actions.className = "references-actions";
  const mkIconButton = (iconClass: string, label: string, tip: string) => {
    const button = actionButton(doc, iconClass, label, tip);
    actions.append(button);
    return button;
  };
  const refreshButton = mkIconButton(
    "references-icon-refresh",
    getString("panel-refresh"),
    getString("panel-refresh-tip"),
  );
  refreshButton.classList.add("references-refresh");
  let pressTimer: number | undefined;
  let longPressed = false;
  refreshButton.addEventListener("mousedown", (event: MouseEvent) => {
    if (event.button !== 0) return;
    longPressed = false;
    pressTimer = setTimeout(() => {
      pressTimer = undefined;
      if (!refreshButton.isConnected || !isPanelLive(body)) return;
      longPressed = true;
      void loadReferences(list, {
        useCache: false,
        fromCurrentPage: event.ctrlKey || event.metaKey,
      });
    }, 1000);
  });
  const cancelPress = () => {
    clearTimeout(pressTimer);
    pressTimer = undefined;
  };
  refreshButton.addEventListener("mouseup", cancelPress);
  refreshButton.addEventListener("mouseleave", cancelPress);
  refreshButton.addEventListener("click", (event: MouseEvent) => {
    cancelPress();
    if (longPressed) {
      longPressed = false;
      return;
    }
    void loadReferences(list, {
      useCache: true,
      fromCurrentPage: event.ctrlKey || event.metaKey,
    });
  });

  const importButton = mkIconButton(
    "references-icon-import",
    getString("panel-import-all"),
    getString("panel-import-all-tip"),
  );
  importButton.classList.add("references-import");
  importButton.addEventListener("click", async () => {
    if (!list.refs.length || list.importing) return;
    const keyword =
      body.querySelector<HTMLInputElement>(".references-search input")?.value ||
      "";
    // filter applied to the DATA, not to rendered rows (chunked rendering
    // may not have painted everything yet) — same predicate as filterRows
    const match = keywordPredicate(keyword);
    const targets = list.refs.filter((ref, i) =>
      match(referenceSearchText(ref, i)),
    );
    if (!targets.length) return;
    list.importing = true;
    tell(list, "status");
    let result;
    try {
      result = await runBatchImport(
        item,
        targets,
        getString("panel-import-all"),
      );
    } finally {
      list.importing = false;
      // Without a result the user declined, so nothing changed.
      tell(list, result ? "rows" : "status");
    }
  });

  const more = iconButton(
    doc,
    "references-icon-more",
    getString("panel-actions"),
  );
  more.classList.add("references-more");
  more.setAttribute("aria-haspopup", "menu");
  more.addEventListener("click", () => {
    const run = (action: () => void) =>
      guard("references.menu", () => {
        if (isPanelLive(body)) action();
      });
    const fetchFresh = (fromCurrentPage: boolean) =>
      run(() => {
        void loadReferences(list, {
          useCache: false,
          fromCurrentPage,
        });
      });
    openMenu(more, [
      { label: getString("panel-fetch-fresh"), run: fetchFresh(false) },
      { label: getString("panel-from-page"), run: fetchFresh(true) },
      null,
      ...(["text", "markdown", "csv"] as const).map((format) => ({
        label: getString(`panel-export-${format}`),
        run: run(() => exportRefs(list, format)),
        disabled: !list.refs.length,
      })),
      null,
      {
        label: getString("panel-help"),
        run: run(() => showHelp(body, true)),
      },
    ]);
  });
  actions.append(more);
  toolbar.append(actions);
  body.append(toolbar);
  const input = createSearch(body, getString("panel-search-placeholder"));
  input.addEventListener("input", () => {
    const rows = body.querySelector<HTMLElement>(".references-list");
    if (rows) filterRows(rows, input.value);
  });
}

export function registerReferencesSection() {
  registerItemSection({
    paneID: "references",
    pluginID: config.addonID,
    header: {
      l10nID: getLocaleID("item-section-references-head-text"),
      icon: `chrome://${config.addonRef}/content/icons/references.svg`,
    },
    sidenav: {
      l10nID: getLocaleID("item-section-references-sidenav-tooltip"),
      icon: `chrome://${config.addonRef}/content/icons/20/references.svg`,
    },
    onItemChange: guard(
      "references.onItemChange",
      ({ body, item, setEnabled, setSectionSummary }) => {
        if (
          !item?.isRegularItem?.() ||
          panels.get(body)?.list.subject.key !== itemStateKey(item)
        ) {
          disposePanel(body);
          // The collapsed header would otherwise keep the last item's count.
          setSectionSummary("");
        }
        setEnabled(!!item?.isRegularItem?.());
        return true;
      },
    ),
    onDestroy: guard("references.onDestroy", ({ body }) => disposePanel(body)),
    onRender: () => {},
    onAsyncRender: guardAsync(
      "references.onAsyncRender",
      async ({ body, item, setSectionSummary }) => {
        if (!item?.isRegularItem?.()) {
          disposePanel(body);
          return;
        }
        const list = referencesOf(itemSubject(item));
        const last = panels.get(body);
        const view: ListView = {
          live: () => body.isConnected && panels.get(body)?.view === view,
          update: (change) =>
            (change === "status" ? paintStatus : renderList)(
              body,
              list,
              setSectionSummary,
            ),
        };
        if (last?.list === list) {
          // Rebuilding the same paper's panel is not leaving it: its load
          // goes on for the new view.
          stopWatchingHelp(body);
          list.views.add(view);
          panels.set(body, { list, view });
          leaveReferences(list, last.view);
        } else {
          disposePanel(body);
          panels.set(body, { list, view });
        }
        body.textContent = "";
        body.classList.add("references-panel");
        buildToolbar(body, item, list);
        const rows = body.ownerDocument!.createElement("div");
        rows.className = "references-list";
        rows.addEventListener("scroll", () => {
          if (rows.isConnected && rows.clientHeight)
            scrollPositions.set(body, rows.scrollTop);
        });
        body.append(rows);
        await showReferences(list, view);
      },
    ),
  });
}
