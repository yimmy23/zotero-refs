import { registerItemSection } from "./itemSection";
import { config } from "../../package.json";
import { getLocaleID, getString } from "../utils/locale";
import { getPref, setPref } from "../utils/prefs";
import { setTimeout, clearTimeout } from "../utils/window";
import { refStorage, itemStateKey } from "../core/storage";
import {
  hostIdentifiers,
  isChinese,
  isHttpUrl,
  identifiersToURL,
  citationOf,
  cleanText,
} from "../core/text";
import { fuseReferences } from "../core/fuse";
import type { RefItem, SourceID, SourceRequestOptions } from "../core/types";
import { SOURCE_NAME } from "../core/types";
import { getReferencesByAPI, sources } from "../sources";
import { requestReview } from "../pdf/reviewProvider";
import { parsePDFReferences } from "../pdf/parser";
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
 * The "References" item pane section (library + reader), the heart of the
 * plugin.
 *
 * ONE list, two readings fused behind it (core/fuse.ts): the PDF parse is
 * the skeleton — order, numbering, raw text, in-page anchors — and the
 * API result (Crossref → S2 → OpenAlex → CNKI) fills in the metadata each
 * entry lacks, above all the DOI. Whichever side is unavailable (no open
 * reader / no identifiers / offline), the other one alone still renders.
 * The mechanism is deliberately invisible: no source switch, just the
 * contributing sources named next to the count.
 *
 * Interactions:
 *   - refresh click: refresh (cache-first)
 *   - refresh long-press (>=1s): ignore local cache, force re-fetch
 *   - Ctrl+refresh: parse the PDF from the current page backwards (theses)
 *   - double-click on the count label: copy all references
 *   - per-row: copy / edit / locate / import(+) / unlink(−) / hover popup
 * Plus: import-all button, export menu, cached-state indicator, search box.
 *
 * The section body is shared and re-rendered as the user switches items, so
 * every async completion is guarded by an item stamp on the body — a slow
 * fetch for item A must never paint into item B's panel.
 */

type EmptyMessage =
  | "panel-empty"
  | "panel-load-failed"
  | "panel-no-source"
  | "panel-not-found"
  | "panel-not-found-pdf";

/** Stands in for the progress window while a list loads by itself. */
const SILENT = {
  changeLine() {},
  changeHeadline() {},
  startCloseTimer() {},
  close() {},
};

interface PanelState {
  stateKey: string;
  item: Zotero.Item;
  refs: RefItem[];
  /** label naming what produced the shown list ("PDF + Crossref", …) */
  sourceUsed?: string;
  loading: boolean;
  importing: boolean;
  loadedOnce: boolean;
  /** why the last attempt left the list empty */
  emptyMessage?: EmptyMessage;
  /** the last attempt had no open PDF to read */
  withoutPDF?: boolean;
  needsPDFRefresh: boolean;
  pdfRepairAttempted: boolean;
  /** Never save a provisional/partial list as a complete fused snapshot. */
  partial?: boolean;
  provisional?: boolean;
  editRevision?: number;
  cancelFetch?: () => void;
  renders: Map<HTMLElement, (s: string) => void>;
}

const states = new Map<string, PanelState>();
const panels = new WeakMap<HTMLElement, PanelState>();
const scrollPositions = new WeakMap<HTMLElement, number>();
const helpObservers = new WeakMap<HTMLElement, IntersectionObserver>();
const autoFetchTimers = new WeakMap<HTMLElement, number>();

function cancelAutoFetch(body: HTMLElement) {
  clearTimeout(autoFetchTimers.get(body));
  autoFetchTimers.delete(body);
}

/** Both the first load and a cancelled load's retry belong to this view. */
function scheduleAutoFetch(body: HTMLElement, state: PanelState) {
  cancelAutoFetch(body);
  const scheduledRepair = state.needsPDFRefresh;
  const timer = setTimeout(
    guard("references.autoFetch", () => {
      autoFetchTimers.delete(body);
      if (!isCurrent(body, state)) return;
      if (scheduledRepair && !state.needsPDFRefresh) return;
      if (state.needsPDFRefresh ? state.pdfRepairAttempted : state.loadedOnce)
        return;
      const summary = state.renders.get(body);
      if (summary)
        void refresh(body, state.item, state, summary, {
          useCache: true,
          fromCurrentPage: false,
          quiet: true,
        });
    }),
    350,
  );
  autoFetchTimers.set(body, timer);
}

function disposePanel(body: HTMLElement) {
  stopWatchingHelp(body);
  cancelAutoFetch(body);
  const state = panels.get(body);
  state?.renders.delete(body);
  if (state && !state.renders.size) state.cancelFetch?.();
  panels.delete(body);
  scrollPositions.delete(body);
}

/** Exact evidence only: a missing or ambiguous edit match retains the old list. */
function editKeys(ref: RefItem): string[] {
  const ids = ref.identifiers;
  return [
    ids.DOI
      ? `doi:${ids.DOI.trim()
          .toLowerCase()
          .replace(/^https?:\/\/(?:dx\.)?doi\.org\//, "")}`
      : "",
    ids.PMID ? `pmid:${ids.PMID}` : "",
    ids.arXiv ? `arxiv:${ids.arXiv.replace(/v\d+$/, "")}` : "",
    ref.text ? `text:${cleanText(ref.text)}` : "",
    ref.title
      ? `metadata:${JSON.stringify([cleanText(ref.title), ref.authors, ref.year])}`
      : "",
  ].filter(Boolean);
}

function retainEdits(fresh: RefItem[], previous: RefItem[]): RefItem[] | null {
  const result = [...fresh];
  const used = new Set<number>();
  const keys = fresh.map(editKeys);
  for (const edited of previous.filter((ref) => ref.editBase?.length)) {
    const matches = keys.flatMap((candidate, index) => {
      const conflict = ["doi:", "pmid:", "arxiv:"].some((prefix) => {
        const before = edited.editBase!.find((key) => key.startsWith(prefix));
        const after = candidate.find((key) => key.startsWith(prefix));
        return before && after && before !== after;
      });
      return !conflict &&
        candidate.some((key) => edited.editBase!.includes(key))
        ? [index]
        : [];
    });
    if (matches.length !== 1 || used.has(matches[0])) return null;
    const index = matches[0];
    used.add(index);
    result[index] = {
      ...edited,
      number: fresh[index].number,
      page: fresh[index].page,
      x: fresh[index].x,
      y: fresh[index].y,
    };
  }
  return result;
}

/** monotonically increasing id for chunked list renders */
let renderSeq = 0;

function getState(item: Zotero.Item): PanelState {
  const stateKey = itemStateKey(item);
  let state = states.get(stateKey);
  if (!state) {
    state = {
      stateKey,
      item,
      refs: [],
      loading: false,
      importing: false,
      loadedOnce: false,
      needsPDFRefresh: false,
      pdfRepairAttempted: false,
      renders: new Map(),
    };
    // bound per-session memory: drop the oldest items' states
    if (states.size >= 150) {
      const oldest = states.keys().next().value;
      if (oldest !== undefined) states.delete(oldest);
    }
    states.set(stateKey, state);
  }
  state.item = item;
  return state;
}

/** does the shared section body still show this item? */
function isCurrent(body: HTMLElement, state: PanelState): boolean {
  return (
    body.isConnected &&
    state.renders.has(body) &&
    body.dataset.itemKey === state.stateKey &&
    itemStateKey(state.item) === state.stateKey &&
    addon.data.alive
  );
}

/** the attachment reader open for this top-level item, if any */
function findReaderForItem(item: Zotero.Item): any {
  try {
    for (const reader of (Zotero.Reader as any)._readers || []) {
      const readerItem = (Zotero.Items.get(reader.itemID) || undefined) as
        Zotero.Item | undefined;
      if (
        readerItem &&
        ((item.id &&
          (readerItem.id === item.id || readerItem.parentID === item.id)) ||
          (readerItem.libraryID === item.libraryID &&
            (readerItem.parentItem?.key === item.key ||
              readerItem.key === item.key)))
      ) {
        return reader;
      }
    }
  } catch (e) {
    ztoolkit.log("[section] findReader failed", e);
  }
  return null;
}

/**
 * An attempt that found nothing asked for the PDF. Once it is open, load
 * again without waiting for a click.
 */
function retryWithPDF(state: PanelState): boolean {
  if (
    state.loading ||
    state.refs.length ||
    !state.loadedOnce ||
    !state.withoutPDF ||
    !findReaderForItem(state.item)
  )
    return false;
  state.loadedOnce = false;
  state.withoutPDF = false;
  return true;
}

/** mark the API-only tail rows so the user can tell them apart */
function tagTail(refs: RefItem[], tailStart: number) {
  for (let i = tailStart; i < refs.length; i++) {
    refs[i] = {
      ...refs[i],
      tags: [
        ...(refs[i].tags || []),
        { text: "API", color: "#2da44e", tip: getString("row-api-only-tip") },
      ],
    };
  }
}

/** may caching be used at all (either layer enabled)? */
function cachingEnabled(): boolean {
  return !!(getPref("savePDFReferences") || getPref("saveAPIReferences"));
}

async function checkPDFRepair(state: PanelState) {
  const pending = await refStorage.needsPDFRefresh(state.item, state.stateKey);
  if (itemStateKey(state.item) !== state.stateKey || !addon.data.alive) return;
  if (pending && !state.needsPDFRefresh) {
    state.refs = [];
    state.loadedOnce = false;
    state.pdfRepairAttempted = false;
    for (const [body, summary] of state.renders)
      if (isCurrent(body, state)) renderList(body, state.item, state, summary);
  }
  state.needsPDFRefresh = pending;
}

async function savePDFRepair(
  state: PanelState,
  pdf: RefItem[],
  refs: RefItem[],
) {
  if (
    await refStorage.commitPDFRepair(
      state.item,
      pdf,
      refs,
      { pdf: !!getPref("savePDFReferences"), fused: cachingEnabled() },
      state.stateKey,
    )
  ) {
    state.needsPDFRefresh = false;
    state.pdfRepairAttempted = false;
    return true;
  }
  return false;
}

async function fetchReferences(
  item: Zotero.Item,
  state: PanelState,
  options: {
    useCache: boolean;
    fromCurrentPage: boolean;
    /** Nobody asked for this load: report in the panel only. */
    quiet?: boolean;
    shouldCancel?: () => boolean;
    onAvailable?: (refs: RefItem[], source: string) => void;
  },
): Promise<RefItem[]> {
  const current = () =>
    itemStateKey(item) === state.stateKey &&
    addon.data.alive &&
    !options.shouldCancel?.();
  const editRevision = state.editRevision;
  const unedited = () => state.editRevision === editRevision;
  const request: SourceRequestOptions = {
    cachePolicy: options.useCache ? "default" : "refresh",
    deadline: Date.now() + 30_000,
  };
  if (!current()) return [];
  await checkPDFRepair(state);
  if (!current()) return [];
  // fused fast path (plain click); Ctrl = re-parse from the current page,
  // which must not be answered from cache
  if (options.useCache && !options.fromCurrentPage) {
    const fused = await refStorage.get(item, "FUSED", state.stateKey);
    if (!current() || !unedited()) return [];
    if (fused?.length) {
      if (!options.quiet)
        new ztoolkit.ProgressWindow(getString("progress-refs-local"), {
          closeOtherProgressWindows: true,
        })
          .createLine({
            text: `${fused.length} ${getString("panel-count-suffix")} (${getString("panel-cached")})`,
            type: "success",
          })
          .show();
      state.sourceUsed = getString("panel-cached");
      state.partial = false;
      return fused;
    }
  }
  const reader = findReaderForItem(item);
  state.withoutPDF = !reader;
  const popupWin = options.quiet
    ? SILENT
    : new ztoolkit.ProgressWindow(getString("progress-refs-pending"), {
        closeTime: -1,
        closeOtherProgressWindows: true,
      })
        .createLine({
          text: `PDF: ${reader ? getString("panel-parsing") : "—"}`,
          type: "default",
          progress: reader ? 1 : 100,
        })
        .createLine({
          text: `API: ${getString("panel-requesting")}`,
          type: "default",
        })
        .show();

  let pdfIncomplete = false;
  let onlineDown = false;
  let reviewFailed = false;
  let inferred = false;
  const pdfPromise = (async (): Promise<RefItem[]> => {
    if (options.useCache && !options.fromCurrentPage) {
      const cached = await refStorage.get(item, "PDF", state.stateKey);
      if (!current()) return [];
      if (cached?.length) {
        popupWin.changeLine({
          idx: 0,
          text: `PDF: ${cached.length} (${getString("panel-cached")})`,
          type: "success",
          progress: 100,
        });
        return cached;
      }
    }
    if (!reader || !current()) return [];
    if (state.needsPDFRefresh) state.pdfRepairAttempted = true;
    try {
      const provider = !options.useCache && getPref("reviewProvider");
      const refs = await parsePDFReferences(reader, {
        review: provider && provider !== "off" ? requestReview : undefined,
        fromCurrentPage: options.fromCurrentPage,
        deadline: request.deadline,
        shouldCancel: () => !current() || !unedited(),
        onDiagnostics: (diagnostics) => {
          const segmentation = diagnostics.segmentation;
          reviewFailed = !!segmentation?.reviewFailed;
          inferred =
            segmentation?.strategy === "recovered-numbering" ||
            segmentation?.strategy === "refined-layout" ||
            !!diagnostics.warnings?.includes("tagged-reference-text");
          pdfIncomplete = [
            "partial",
            "ambiguous",
            "limited",
            "cancelled",
            "error",
          ].includes(diagnostics.status);
        },
        onProgress: (message, pct) => {
          if (current())
            popupWin.changeLine({
              idx: 0,
              text: `PDF: ${message}`,
              progress: pct,
            });
        },
      });
      if (!current()) return [];
      popupWin.changeLine({
        idx: 0,
        text: `PDF: ${refs.length} ${getString("panel-count-suffix")}`,
        type: refs.length ? "success" : "fail",
        progress: 100,
      });
      if (
        refs.length &&
        !pdfIncomplete &&
        getPref("savePDFReferences") &&
        !state.needsPDFRefresh
      ) {
        void refStorage.set(item, "PDF", refs, state.stateKey);
      }
      return refs;
    } catch (e) {
      pdfIncomplete = true;
      if (!current()) return [];
      ztoolkit.log("[section] PDF parse failed", e);
      popupWin.changeLine({
        idx: 0,
        text: "PDF: ✗",
        type: "fail",
        progress: 100,
      });
      return [];
    }
  })();

  const apiPromise = (async (): Promise<{
    refs: RefItem[];
    source: string | null;
    status?: string;
  } | null> => {
    if (options.useCache) {
      const cached = await refStorage.get(item, "API", state.stateKey);
      if (!current()) return null;
      if (cached?.length) {
        // pre-1.0.12 caches carry no source stamp — leave it unknown, so
        // positional alignment (Crossref-order only) stays off for them
        const source = (cached[0]?.source as string) ?? null;
        popupWin.changeLine({
          idx: 1,
          text: `API: ${cached.length} (${getString("panel-cached")})`,
          type: "success",
        });
        return { refs: cached, source };
      }
    }
    if (!current()) return null;
    const result = await getReferencesByAPI(
      item,
      (msg) => {
        if (current()) popupWin.changeLine({ idx: 1, text: `API: ${msg}` });
      },
      request,
    );
    if (!current()) return null;
    if (
      !result ||
      (!result.refs.length &&
        (result.status === "unavailable" || result.status === "rate_limited"))
    ) {
      onlineDown = !!result;
      popupWin.changeLine({
        idx: 1,
        text: `API: ${getString("panel-api-fail")}`,
        type: "fail",
      });
      return null;
    }
    // stamp the producing source on every record: the cache keeps it, the
    // row badge shows it, and the fusion needs it (positional alignment is
    // trusted for Crossref order only)
    for (const r of result.refs) {
      r.source = (r.source ?? result.source) as SourceID;
    }
    popupWin.changeLine({
      idx: 1,
      text: `API: ${result.refs.length} (${SOURCE_NAME[result.source] || result.source})`,
      type: "success",
    });
    // (freshly fetched results always carry a source)
    if (
      result.refs.length &&
      result.status !== "partial" &&
      getPref("saveAPIReferences")
    ) {
      void refStorage.set(item, "API", result.refs, state.stateKey);
    }
    return result;
  })();

  // A ready online list is useful while PDF.js is still reading. It is a
  // read-only preview: only the final fusion owns editing and persistence.
  let pdfFinished = false;
  void pdfPromise.then(
    () => {
      pdfFinished = true;
    },
    () => {
      pdfFinished = true;
    },
  );
  void apiPromise
    .then((api) => {
      if (!pdfFinished && current() && unedited() && api?.refs.length) {
        const snapshot = api.refs.map((ref) => ({
          ...ref,
          identifiers: { ...ref.identifiers },
          authors: [...ref.authors],
        }));
        options.onAvailable?.(
          snapshot,
          (api.source && SOURCE_NAME[api.source]) || api.source || "API",
        );
      }
    })
    .catch((error) => ztoolkit.log("[section] preview failed", error));

  const [pdfRefs, api] = await Promise.all([pdfPromise, apiPromise]);
  if (!current()) {
    popupWin.close();
    return [];
  }
  if (!pdfRefs.length && !api?.refs.length) {
    popupWin.changeHeadline(getString("progress-refs-fail"));
    state.emptyMessage = onlineDown
      ? "panel-load-failed"
      : reader
        ? "panel-not-found-pdf"
        : Object.values(hostIdentifiers(item)).some(Boolean)
          ? "panel-not-found"
          : "panel-no-source";
    popupWin.startCloseTimer(3000);
    return [];
  }

  const fused = await fuseReferences(
    pdfRefs,
    api?.refs ?? [],
    api?.source ?? null,
    (doi) =>
      current() && Date.now() < request.deadline!
        ? sources.crossref.getInfoByDOI!(doi, request)
        : Promise.resolve(null),
  );
  if (!current()) {
    popupWin.close();
    return [];
  }
  const { tailStart, stats } = fused;
  tagTail(fused.refs, tailStart);
  const partial = pdfIncomplete || api?.status === "partial";
  ztoolkit.log(
    `[section] fused pdf=${pdfRefs.length} api=${api?.refs.length ?? 0} -> ${fused.refs.length} (id=${stats.id} title=${stats.title} volPage=${stats.volPage} pos=${stats.positional} [${stats.posMode}] unmatched=${stats.unmatched} appended=${stats.appended})`,
  );
  // A user can begin editing an existing row while a refresh is pending.
  // Neither the late list nor its persisted snapshot may replace that edit.
  if (!unedited()) {
    popupWin.startCloseTimer(3000);
    return [];
  }
  const previous = state.refs.some((ref) => ref.editBase?.length)
    ? state.refs
    : ((await refStorage.get(item, "FUSED", state.stateKey)) ?? []);
  if (!current() || !unedited()) {
    popupWin.close();
    return [];
  }
  const refs = retainEdits(fused.refs, previous);
  if (!refs) {
    state.sourceUsed = getString("panel-edits-preserved");
    state.partial = false;
    popupWin.changeHeadline(getString("panel-edits-preserved"));
    popupWin.startCloseTimer(5000);
    return previous;
  }
  if (state.needsPDFRefresh && !partial && pdfRefs.length && refs.length) {
    if (!(await savePDFRepair(state, pdfRefs, refs))) {
      popupWin.changeHeadline(getString("progress-refs-fail"));
      popupWin.startCloseTimer(3000);
      return [];
    }
  } else if (
    refs.length &&
    !partial &&
    cachingEnabled() &&
    !state.needsPDFRefresh
  ) {
    void refStorage.set(item, "FUSED", refs, state.stateKey);
  }
  if (!current()) return [];
  const parts: string[] = [];
  if (pdfRefs.length) parts.push("PDF");
  if (api?.refs.length) {
    parts.push((api.source && SOURCE_NAME[api.source]) || api.source || "API");
  }
  state.sourceUsed = parts.join(" + ");
  state.partial = partial;
  if (reviewFailed)
    state.sourceUsed += " · " + getString("panel-review-failed");
  if (partial)
    state.sourceUsed +=
      " · " + getString(inferred ? "panel-check-boundaries" : "panel-partial");
  popupWin.changeHeadline(getString("progress-refs-done"));
  popupWin.startCloseTimer(3000);
  return refs;
}

function copyAll(state: PanelState) {
  const texts = state.refs.map(
    (r, i) => `[${r.number || i + 1}] ${citationOf(r)}`,
  );
  new ztoolkit.Clipboard().addText(texts.join("\n"), "text/unicode").copy();
  new ztoolkit.ProgressWindow(getString("progress-refs"))
    .createLine({ text: getString("panel-copy-all-done"), type: "success" })
    .show();
}

export function formatReferences(
  refs: RefItem[],
  format: "text" | "markdown" | "csv",
): string {
  let out: string;
  if (format === "text") {
    out = refs
      .map((r, i) => `[${r.number || i + 1}] ${citationOf(r)}`)
      .join("\n");
  } else if (format === "markdown") {
    out = refs
      .map((r, i) => {
        const label = citationOf(r)
          .replace(/[\\[\]]/g, "\\$&")
          .replace(/\r?\n/g, " ");
        const candidate = isHttpUrl(r.url)
          ? r.url
          : identifiersToURL(r.identifiers);
        const url = isHttpUrl(candidate)
          ? candidate.replace(/[<>]/g, encodeURIComponent)
          : "";
        return url
          ? `${r.number || i + 1}. [${label}](<${url}>)`
          : `${r.number || i + 1}. ${label}`;
      })
      .join("\n");
  } else {
    const esc = (value?: string | number) => {
      let text = String(value ?? "");
      if (/^[=+@\-\t\r]/.test(text)) text = "'" + text;
      return `"${text.replace(/"/g, '""')}"`;
    };
    out = [
      "number,title,authors,year,venue,doi,url,text",
      ...refs.map((r, i) =>
        [
          r.number || i + 1,
          esc(r.title),
          esc(r.authors?.join("; ")),
          esc(r.year),
          esc(r.primaryVenue),
          esc(r.identifiers.DOI),
          esc(r.url),
          esc(citationOf(r)),
        ].join(","),
      ),
    ].join("\n");
  }
  return out;
}

function exportRefs(state: PanelState, format: "text" | "markdown" | "csv") {
  const out = formatReferences(state.refs, format);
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

function renderList(
  body: HTMLElement,
  item: Zotero.Item,
  state: PanelState,
  setSectionSummary: (s: string) => void,
) {
  if (!isCurrent(body, state)) return;
  const list = body.querySelector<HTMLElement>(".references-list");
  const count = body.querySelector<HTMLElement>(".references-count");
  if (!list || !count) return;
  const win = body.ownerDocument?.defaultView;
  if (win) closePopup(win);
  const importButton =
    body.querySelector<HTMLButtonElement>(".references-import");
  if (importButton)
    importButton.disabled = state.importing || !state.refs.length;
  const scrollTop = scrollPositions.get(body) ?? list.scrollTop;
  list.textContent = "";
  count.textContent = `${state.refs.length} ${getString("panel-count-suffix")}${
    state.sourceUsed ? ` · ${state.sourceUsed}` : ""
  }`;
  setSectionSummary(`${state.refs.length}`);
  if (state.refs.length && !state.provisional && !state.partial) showHelp(body);
  const originals = [...state.refs];
  const ctx: RowContext = {
    hostItem: item,
    list,
    numbered: true,
    editable: !state.provisional && !state.partial,
    onEditStart: () => {
      state.editRevision = (state.editRevision ?? 0) + 1;
    },
    onEdited: (ref, index) => {
      ref.editBase =
        originals[index]?.editBase ?? editKeys(originals[index] ?? ref);
      state.refs[index] = ref;
      // the shown (fused) list is what the user edited — persist it there
      if (cachingEnabled() && !state.provisional && !state.partial)
        void refStorage.set(item, "FUSED", state.refs, state.stateKey);
    },
  };
  // chunked rendering keeps the pane responsive for long bibliographies.
  // The token cancels any older chunk chain still scheduled for this same
  // list (same item re-rendered) — without it two chains interleave rows.
  const token = String(++renderSeq);
  list.dataset.renderToken = token;
  const CHUNK = 25;
  let i = 0;
  const renderChunk = () => {
    if (!list.isConnected || !isCurrent(body, state)) return;
    if (list.dataset.renderToken !== token) return;
    const end = Math.min(i + CHUNK, state.refs.length);
    for (; i < end; i++) {
      renderRefRow(ctx, state.refs, i);
    }
    // keep the active filter applied to every chunk as it lands
    const search = body.querySelector<HTMLInputElement>(
      ".references-search input",
    );
    if (search?.value) filterRows(list, search.value);
    if (i < state.refs.length) setTimeout(renderChunk, 0);
    else if (scrollTop) list.scrollTop = scrollTop;
  };
  renderChunk();
}

async function refresh(
  body: HTMLElement,
  item: Zotero.Item,
  state: PanelState,
  setSectionSummary: (s: string) => void,
  options: { useCache: boolean; fromCurrentPage: boolean; quiet?: boolean },
) {
  if (state.loading) return;
  state.loading = true;
  let cancelled = false;
  state.cancelFetch = () => {
    cancelled = true;
  };
  const previous = {
    refs: state.refs,
    sourceUsed: state.sourceUsed,
    partial: state.partial,
  };
  for (const live of state.renders.keys()) {
    if (!isCurrent(live, state)) {
      state.renders.delete(live);
      continue;
    }
    live.setAttribute("aria-busy", "true");
    const button = live.querySelector<HTMLButtonElement>(".references-refresh");
    if (button) button.disabled = true;
    const list = live.querySelector<HTMLElement>(".references-list");
    if (list && !state.refs.length)
      setListMessage(list, getString("panel-loading"));
  }
  let previewSource = "";
  try {
    const hadViews = state.renders.size > 0;
    const refs = await fetchReferences(item, state, {
      ...options,
      shouldCancel: () => {
        if (
          hadViews &&
          ![...state.renders.keys()].some((live) => isCurrent(live, state))
        )
          cancelled = true;
        return cancelled;
      },
      onAvailable: (available, source) => {
        // Retain an existing list until final success, including its edits.
        if (state.refs.length) return;
        state.refs = available;
        state.sourceUsed = `${source} · ${getString("panel-pdf-pending")}`;
        previewSource = source;
        state.provisional = true;
        for (const [live, summary] of state.renders)
          if (isCurrent(live, state)) renderList(live, item, state, summary);
      },
    });
    if (itemStateKey(item) !== state.stateKey || !addon.data.alive) return;
    if (cancelled) return;
    state.loadedOnce = true;
    // a failed (re)fetch must never wipe a list already on screen — the
    // failure popup has been shown; keep what the user has
    if (!refs.length) return;
    state.refs = refs;
    state.provisional = false;
    for (const [live, summary] of state.renders) {
      if (isCurrent(live, state)) renderList(live, item, state, summary);
      else state.renders.delete(live);
    }
  } catch (e) {
    if (cancelled || itemStateKey(item) !== state.stateKey || !addon.data.alive)
      return;
    ztoolkit.log("[section] refresh failed", e);
    state.emptyMessage = "panel-load-failed";
    if (!options.quiet)
      new ztoolkit.ProgressWindow(getString("progress-refs-fail"), {
        closeOtherProgressWindows: true,
      })
        .createLine({ text: getString("panel-load-failed"), type: "fail" })
        .show();
  } finally {
    state.loading = false;
    state.cancelFetch = undefined;
    if (cancelled && state.provisional) {
      Object.assign(state, previous);
      state.provisional = false;
    } else if (state.provisional && state.stateKey === itemStateKey(item)) {
      // The fetch ended without a final list (failure or declined repair).
      // Keep the online rows, but no longer claim that the PDF is loading:
      // they remain an incomplete, read-only list that is never persisted.
      state.provisional = false;
      state.partial = true;
      state.sourceUsed = `${previewSource} · ${getString("panel-partial")}`;
      for (const [live, summary] of state.renders)
        if (isCurrent(live, state)) renderList(live, item, state, summary);
    }
    for (const live of state.renders.keys()) {
      if (!isCurrent(live, state)) {
        state.renders.delete(live);
        continue;
      }
      live.setAttribute("aria-busy", "false");
      const button = live.querySelector<HTMLButtonElement>(
        ".references-refresh",
      );
      if (button) button.disabled = false;
      const list = live.querySelector<HTMLElement>(".references-list");
      if (list && !state.refs.length)
        setListMessage(list, getString(state.emptyMessage ?? "panel-empty"));
    }
    // A user can return before the cancelled transport settles. Retry outside
    // Zotero's awaited render hook once its old refresh has released the state.
    // The PDF may also have been opened while the online sources answered.
    const retry = (cancelled && !state.loadedOnce) || retryWithPDF(state);
    if (retry && getPref("autoRefresh")) {
      const live = [...state.renders].find(([view]) => isCurrent(view, state));
      if (live) scheduleAutoFetch(live[0], state);
    }
  }
}

function buildToolbar(
  body: HTMLElement,
  item: Zotero.Item,
  state: PanelState,
  setSectionSummary: (s: string) => void,
) {
  const doc = body.ownerDocument!;
  const toolbar = doc.createElement("div");
  toolbar.className = "references-toolbar";

  const count = doc.createElement("span");
  count.className = "references-count";
  count.title = getString("panel-copy-all-tip");
  count.addEventListener("dblclick", () => copyAll(state));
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
  refreshButton.disabled = state.loading;
  let pressTimer: number | undefined;
  let longPressed = false;
  refreshButton.addEventListener("mousedown", (event: MouseEvent) => {
    if (event.button !== 0) return;
    longPressed = false;
    pressTimer = setTimeout(() => {
      pressTimer = undefined;
      if (!refreshButton.isConnected || !isCurrent(body, state)) return;
      longPressed = true;
      void refresh(body, item, state, setSectionSummary, {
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
    void refresh(body, item, state, setSectionSummary, {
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
  importButton.disabled = state.importing || !state.refs.length;
  importButton.addEventListener("click", async () => {
    if (!state.refs.length || state.importing) return;
    const keyword =
      body.querySelector<HTMLInputElement>(".references-search input")?.value ||
      "";
    // filter applied to the DATA, not to rendered rows (chunked rendering
    // may not have painted everything yet) — same predicate as filterRows
    const match = keywordPredicate(keyword);
    const targets = state.refs.filter((ref, i) =>
      match(referenceSearchText(ref, i)),
    );
    if (!targets.length) return;
    state.importing = true;
    importButton.disabled = true;
    try {
      const result = await runBatchImport(
        item,
        targets,
        getString("panel-import-all"),
      );
      if (!result) return; // declined
    } finally {
      state.importing = false;
      importButton.disabled = false;
      // The panel may have been rebuilt, or show another item, by now.
      for (const live of state.renders.keys()) {
        const button =
          live.querySelector<HTMLButtonElement>(".references-import");
        if (button && isCurrent(live, state))
          button.disabled = !state.refs.length;
      }
    }
    renderList(body, item, state, setSectionSummary);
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
        if (isCurrent(body, state)) action();
      });
    const fetchFresh = (fromCurrentPage: boolean) =>
      run(() => {
        void refresh(body, item, state, setSectionSummary, {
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
        run: run(() => exportRefs(state, format)),
        disabled: !state.refs.length,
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
    const list = body.querySelector<HTMLElement>(".references-list");
    if (list) filterRows(list, input.value);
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
          panels.get(body)?.stateKey !== itemStateKey(item)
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
        const state = getState(item);
        // Rebuilding this same subscription is not leaving the item: retain
        // its active refresh while replacing only the DOM below.
        if (panels.get(body) !== state) disposePanel(body);
        else cancelAutoFetch(body);
        // (re)build DOM for this item; the stamp guards all later async work
        stopWatchingHelp(body);
        body.textContent = "";
        (body as HTMLElement).dataset.itemKey = state.stateKey;
        (body as HTMLElement).classList.add("references-panel");
        for (const live of state.renders.keys())
          if (!isCurrent(live, state)) state.renders.delete(live);
        state.renders.set(body as HTMLElement, setSectionSummary);
        panels.set(body, state);
        buildToolbar(body as HTMLElement, item, state, setSectionSummary);
        const list = body.ownerDocument!.createElement("div");
        list.className = "references-list";
        list.addEventListener("scroll", () => {
          if (list.isConnected && list.clientHeight)
            scrollPositions.set(body, list.scrollTop);
        });
        body.append(list);
        retryWithPDF(state);
        setListMessage(
          list,
          getString(
            state.loading
              ? "panel-loading"
              : state.loadedOnce
                ? (state.emptyMessage ?? "panel-empty")
                : "panel-ready",
          ),
        );
        await checkPDFRepair(state);
        if (!isCurrent(body as HTMLElement, state)) return;
        const repairWithReader = () =>
          state.needsPDFRefresh &&
          !state.pdfRepairAttempted &&
          !!findReaderForItem(item);
        if (state.refs.length) {
          renderList(body as HTMLElement, item, state, setSectionSummary);
          if (!repairWithReader()) return;
        }
        if (state.loadedOnce && !repairWithReader()) return;
        // cache-first initial fill: the fused list if we have it, else
        // fuse whatever raw layers are cached (offline, no network)
        const fused = await refStorage.get(item, "FUSED", state.stateKey);
        if (!isCurrent(body as HTMLElement, state)) return;
        if (fused?.length) {
          state.refs = fused;
          state.loadedOnce = true;
          state.sourceUsed = getString("panel-cached");
          renderList(body as HTMLElement, item, state, setSectionSummary);
          return;
        }
        const [cachedPDF, cachedAPI] = await Promise.all([
          refStorage.get(item, "PDF", state.stateKey),
          refStorage.get(item, "API", state.stateKey),
        ]);
        if (!isCurrent(body as HTMLElement, state)) return;
        if (cachedPDF?.length || cachedAPI?.length) {
          const { refs, tailStart } = await fuseReferences(
            cachedPDF ?? [],
            cachedAPI ?? [],
            (cachedAPI?.[0]?.source as string) ?? null,
          );
          if (!isCurrent(body as HTMLElement, state)) return;
          tagTail(refs, tailStart);
          state.refs = refs;
          state.loadedOnce = true;
          state.sourceUsed = getString("panel-cached");
          if (cachingEnabled() && !state.needsPDFRefresh)
            void refStorage.set(item, "FUSED", refs, state.stateKey);
          renderList(body as HTMLElement, item, state, setSectionSummary);
          if (!repairWithReader()) return;
        }
        if (getPref("autoRefresh")) {
          if (state.needsPDFRefresh && state.pdfRepairAttempted) return;
          const excluded = (getPref("notAutoRefreshItemTypes") as string)
            .split(/,\s*/)
            .map((s) => s.trim());
          if (excluded.includes(item.itemType)) return;
          // without an open reader only the API side can answer — skip
          // silently when it cannot (no popup spam while browsing)
          if (!findReaderForItem(item)) {
            const ids = hostIdentifiers(item);
            const title = (item.getField("title") as string) || "";
            if (!ids.DOI && !ids.PMID && !ids.arXiv && !isChinese(title)) {
              return;
            }
          }
          // Settle debounce OUTSIDE the awaited render: Zotero awaits each
          // pane's asyncRender in sequence, so sleeping here would delay the
          // whole item pane. Schedule the fetch and return at once; rapid
          // arrow-key browsing then never fires a request per item.
          scheduleAutoFetch(body, state);
        }
      },
    ),
  });
}

/** drop cached panel state (called on notifier item deletes) */
export function invalidatePanelState(removed: ReadonlySet<number>) {
  for (const [key, state] of states) {
    if (!removed.has(state.item.id)) continue;
    for (const body of state.renders.keys()) disposePanel(body);
    states.delete(key);
  }
}
