import { getString } from "../utils/locale";
import { getPref } from "../utils/prefs";
import { refStorage } from "../core/storage";
import {
  cleanText,
  extractIdentifiers,
  hostIdentifiers,
  isChinese,
  refTextToInfo,
} from "../core/text";
import { fuseReferences } from "../core/fuse";
import { SOURCE_NAME } from "../core/types";
import type { RefItem, SourceID, SourceRequestOptions } from "../core/types";
import {
  isSameSubject,
  subjectIdentifiers,
  subjectQuery,
} from "../core/subject";
import type { Subject } from "../core/subject";
import { getReferencesByAPI, lookUpWorks, sources } from "../sources";
import { requestReview } from "../pdf/reviewProvider";
import { parsePDFReferences } from "../pdf/parser";
import { noteCitedPaper } from "./citations";
import {
  cancelSoon,
  forget,
  isCurrent,
  isShown,
  listFor,
  shownView,
  soon,
  tell,
} from "./list";
import type { ListView, PaperList } from "./list";

/**
 * What a paper cites.
 *
 * ONE list, two readings fused behind it (core/fuse.ts): the PDF parse is
 * the skeleton — order, numbering, raw text, in-page anchors — and the
 * API result (Crossref → S2 → OpenAlex → CNKI) fills in the metadata each
 * entry lacks, above all the DOI. Whichever side is unavailable (no open
 * reader / no identifiers / offline), the other one alone still answers.
 * Once the list is there, one lookup tells how often its papers are cited
 * and whether any was retracted.
 *
 * A paper outside the library has no PDF and nothing saved: its list comes
 * from the online sources and lives as long as the session.
 */

export type EmptyMessage =
  | "panel-empty"
  | "panel-load-failed"
  | "panel-no-source"
  | "panel-not-found"
  | "panel-not-found-pdf";

export interface ReferenceList extends PaperList {
  /** label naming what produced the shown list ("PDF + Crossref", …) */
  sourceUsed?: string;
  /** What each side is doing during a load. */
  progress?: { pdf?: string; online?: string };
  importing: boolean;
  loadedOnce: boolean;
  /** why the last attempt left the list empty */
  emptyMessage?: EmptyMessage;
  /** The last attempt brought nothing new; an older list is still shown. */
  failed?: boolean;
  /** the last attempt had no open PDF to read */
  withoutPDF?: boolean;
  needsPDFRefresh: boolean;
  pdfRepairAttempted: boolean;
  /** Never save a provisional/partial list as a complete fused snapshot. */
  partial?: boolean;
  provisional?: boolean;
  /** Its papers have been looked up in this session. */
  described?: boolean;
  editRevision?: number;
  cancel?: () => void;
}

export interface LoadOptions {
  /** Answer from what is saved wherever possible. */
  useCache: boolean;
  /** Read the PDF backwards from the page that is open (theses). */
  fromCurrentPage: boolean;
}

const lists = new Map<string, ReferenceList>();

export function referencesOf(subject: Subject): ReferenceList {
  return listFor(lists, subject, 150, () => ({
    subject,
    refs: [],
    loading: false,
    views: new Set(),
    importing: false,
    loadedOnce: false,
    needsPDFRefresh: false,
    pdfRepairAttempted: false,
  }));
}

// ---------- what is saved for a library item ----------

type Slot = "FUSED" | "PDF" | "API";

async function saved(list: ReferenceList, slot: Slot) {
  const { item, key } = list.subject;
  return item ? refStorage.get(item, slot, key) : undefined;
}

function save(list: ReferenceList, slot: Slot, refs: RefItem[]) {
  const { item, key } = list.subject;
  if (item) void refStorage.set(item, slot, refs, key);
}

/** may caching be used at all (either layer enabled)? */
function cachingEnabled(): boolean {
  return !!(getPref("savePDFReferences") || getPref("saveAPIReferences"));
}

async function checkPDFRepair(list: ReferenceList) {
  const { item, key } = list.subject;
  if (!item) return;
  const pending = await refStorage.needsPDFRefresh(item, key);
  if (!isCurrent(list)) return;
  const found = pending && !list.needsPDFRefresh;
  list.needsPDFRefresh = pending;
  if (!found) return;
  list.refs = [];
  list.loadedOnce = false;
  list.pdfRepairAttempted = false;
  tell(list, "rows");
}

async function savePDFRepair(
  list: ReferenceList,
  pdf: RefItem[],
  refs: RefItem[],
) {
  const { item, key } = list.subject;
  if (
    item &&
    (await refStorage.commitPDFRepair(
      item,
      pdf,
      refs,
      { pdf: !!getPref("savePDFReferences"), fused: cachingEnabled() },
      key,
    ))
  ) {
    list.needsPDFRefresh = false;
    list.pdfRepairAttempted = false;
    return true;
  }
  return false;
}

// ---------- the PDF ----------

/** the attachment reader open for this top-level item, if any */
export function findReaderForItem(item?: Zotero.Item): any {
  if (!item) return null;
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
    ztoolkit.log("[references] findReader failed", e);
  }
  return null;
}

/**
 * An attempt that found nothing asked for the PDF. Once it is open, load
 * again without waiting for a click.
 */
function retryWithPDF(list: ReferenceList): boolean {
  if (
    list.loading ||
    list.refs.length ||
    !list.loadedOnce ||
    !list.withoutPDF ||
    !findReaderForItem(list.subject.item)
  )
    return false;
  list.loadedOnce = false;
  list.withoutPDF = false;
  return true;
}

// ---------- corrections made by the user ----------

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

/** An unfinished or incomplete list is read-only. */
export function isEditable(list: ReferenceList): boolean {
  return !list.provisional && !list.partial;
}

/** Protect an edit in progress from a refresh that is still running. */
export function beginEdit(list: ReferenceList) {
  list.editRevision = (list.editRevision ?? 0) + 1;
}

export function keepEdit(
  list: ReferenceList,
  index: number,
  ref: RefItem,
  original: RefItem = ref,
) {
  ref.editBase = original.editBase ?? editKeys(original);
  list.refs[index] = ref;
  // the shown (fused) list is what the user edited — persist it there
  if (cachingEnabled() && isEditable(list)) save(list, "FUSED", list.refs);
  void describe(list, [ref]);
}

/**
 * Put a corrected citation in the place of what was read. It describes
 * another paper as far as anyone knows: only the place in the PDF stays,
 * never what was looked up for the old one.
 */
export function correctEntry(
  list: ReferenceList,
  ref: RefItem,
  text: string,
): RefItem {
  const corrected: RefItem = {
    ...refTextToInfo(text),
    identifiers: extractIdentifiers(text),
    text,
    number: ref.number,
    page: ref.page,
    x: ref.x,
    y: ref.y,
  };
  keepEdit(list, list.refs.indexOf(ref), corrected, ref);
  tell(list, "rows");
  return corrected;
}

// ---------- what a lookup adds ----------

/** Is there no title, or only the printed citation in its place? */
function isNameless(ref: RefItem): boolean {
  return !ref.editBase && (!ref.title || ref.title === ref.text);
}

/** What the PDF prints and what the user corrected stays as it is. */
function learn(ref: RefItem, work: RefItem) {
  ref.identifiers = { ...work.identifiers, ...ref.identifiers };
  ref.citationCount = work.citationCount ?? ref.citationCount;
  ref.retracted = work.retracted;
  ref.oaUrl = work.oaUrl ?? ref.oaUrl;
  if (ref.editBase) return;
  ref.primaryVenue ||= work.primaryVenue;
  ref.issn ||= work.issn;
  if (!work.title || !isNameless(ref)) return;
  ref.title = work.title;
  ref.year ||= work.year;
  if (!work.authors.length) return;
  ref.authors = work.authors;
  ref.authorsTruncated = work.authorsTruncated;
  ref.correspondingAuthors = work.correspondingAuthors;
}

/**
 * Add what neither the PDF nor the deposited list says: how often a paper is
 * cited, whether it was retracted, where its full text is free, and a title
 * where none was found. What stays unknown stays blank.
 */
async function describe(list: ReferenceList, entries: RefItem[]) {
  try {
    const { works, complete } = await lookUpWorks([
      { identifiers: subjectIdentifiers(list.subject) },
      ...entries.map((ref) => ({
        identifiers: ref.identifiers,
        nameless: isNameless(ref),
      })),
    ]);
    if (!isCurrent(list)) return;
    if (!complete) list.described = false;
    const [paper, ...known] = works;
    if (paper) noteCitedPaper(list.subject, paper);
    // Entries that were corrected or replaced in the meantime are gone.
    const shown = new Set(list.refs);
    let learned = false;
    entries.forEach((ref, index) => {
      const work = known[index];
      if (!work || !shown.has(ref)) return;
      learn(ref, work);
      learned = true;
    });
    if (!learned) return;
    const { item, key } = list.subject;
    if (item && cachingEnabled() && isEditable(list))
      void refStorage.amend(item, list.refs, key);
    tell(list, "facts");
  } catch (e) {
    ztoolkit.log("[references] lookup failed", e);
  }
}

function describeAll(list: ReferenceList) {
  if (list.described) return;
  list.described = true;
  void describe(list, [...list.refs]);
}

// ---------- loading ----------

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

const sourceName = (source?: string | null) =>
  (source && SOURCE_NAME[source]) || source || "API";

async function fetchReferences(
  list: ReferenceList,
  options: LoadOptions & {
    shouldCancel?: () => boolean;
    onAvailable?: (refs: RefItem[], source: string) => void;
  },
): Promise<RefItem[]> {
  const current = () => isCurrent(list) && !options.shouldCancel?.();
  const editRevision = list.editRevision;
  const unedited = () => list.editRevision === editRevision;
  const report = (side: "pdf" | "online", text?: string) => {
    if (!current()) return;
    list.progress = { ...list.progress, [side]: text };
    tell(list, "status");
  };
  const request: SourceRequestOptions = {
    cachePolicy: options.useCache ? "default" : "refresh",
    deadline: Date.now() + 30_000,
  };
  list.failed = false;
  if (!current()) return [];
  await checkPDFRepair(list);
  if (!current()) return [];
  // fused fast path (plain click); Ctrl = re-parse from the current page,
  // which must not be answered from cache
  if (options.useCache && !options.fromCurrentPage) {
    const fused = await saved(list, "FUSED");
    if (!current() || !unedited()) return [];
    if (fused?.length) {
      list.sourceUsed = getString("panel-cached");
      list.partial = false;
      return fused;
    }
  }
  const reader = findReaderForItem(list.subject.item);
  list.withoutPDF = !reader;
  if (reader) report("pdf", getString("panel-parsing"));
  report("online", getString("panel-requesting"));

  let pdfIncomplete = false;
  let onlineDown = false;
  let reviewFailed = false;
  let inferred = false;
  const pdfPromise = (async (): Promise<RefItem[]> => {
    if (options.useCache && !options.fromCurrentPage) {
      const cached = await saved(list, "PDF");
      if (!current()) return [];
      if (cached?.length) {
        report("pdf");
        return cached;
      }
    }
    if (!reader || !current()) return [];
    if (list.needsPDFRefresh) list.pdfRepairAttempted = true;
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
        onProgress: (message) => report("pdf", message),
      });
      if (!current()) return [];
      if (
        refs.length &&
        !pdfIncomplete &&
        getPref("savePDFReferences") &&
        !list.needsPDFRefresh
      ) {
        save(list, "PDF", refs);
      }
      return refs;
    } catch (e) {
      pdfIncomplete = true;
      if (!current()) return [];
      ztoolkit.log("[references] PDF parse failed", e);
      return [];
    } finally {
      report("pdf");
    }
  })();

  const apiPromise = (async (): Promise<{
    refs: RefItem[];
    source: string | null;
    status?: string;
  } | null> => {
    if (options.useCache) {
      const cached = await saved(list, "API");
      if (!current()) return null;
      if (cached?.length) {
        report("online");
        // pre-1.0.12 caches carry no source stamp — leave it unknown, so
        // positional alignment (Crossref-order only) stays off for them
        return { refs: cached, source: (cached[0]?.source as string) ?? null };
      }
    }
    if (!current()) return null;
    const result = await getReferencesByAPI(
      subjectQuery(list.subject),
      (message) => report("online", message),
      request,
    );
    report("online");
    if (!current()) return null;
    if (
      !result ||
      (!result.refs.length &&
        (result.status === "unavailable" || result.status === "rate_limited"))
    ) {
      onlineDown = !!result;
      return null;
    }
    // stamp the producing source on every record: the cache keeps it, the
    // row badge shows it, and the fusion needs it (positional alignment is
    // trusted for Crossref order only)
    for (const r of result.refs) {
      r.source = (r.source ?? result.source) as SourceID;
    }
    // (freshly fetched results always carry a source)
    if (
      result.refs.length &&
      result.status !== "partial" &&
      getPref("saveAPIReferences")
    ) {
      save(list, "API", result.refs);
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
        options.onAvailable?.(snapshot, sourceName(api.source));
      }
    })
    .catch((error) => ztoolkit.log("[references] preview failed", error));

  const [pdfRefs, api] = await Promise.all([pdfPromise, apiPromise]);
  if (!current()) return [];
  if (!pdfRefs.length && !api?.refs.length) {
    list.failed = true;
    list.emptyMessage = onlineDown
      ? "panel-load-failed"
      : reader
        ? "panel-not-found-pdf"
        : Object.values(subjectIdentifiers(list.subject)).some(Boolean)
          ? "panel-not-found"
          : "panel-no-source";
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
  if (!current()) return [];
  const { tailStart, stats } = fused;
  tagTail(fused.refs, tailStart);
  const partial = pdfIncomplete || api?.status === "partial";
  ztoolkit.log(
    `[references] fused pdf=${pdfRefs.length} api=${api?.refs.length ?? 0} -> ${fused.refs.length} (id=${stats.id} title=${stats.title} volPage=${stats.volPage} pos=${stats.positional} [${stats.posMode}] unmatched=${stats.unmatched} appended=${stats.appended})`,
  );
  // A user can begin editing an existing row while a refresh is pending.
  // Neither the late list nor its persisted snapshot may replace that edit.
  if (!unedited()) return [];
  const previous = list.refs.some((ref) => ref.editBase?.length)
    ? list.refs
    : ((await saved(list, "FUSED")) ?? []);
  if (!current() || !unedited()) return [];
  const refs = retainEdits(fused.refs, previous);
  if (!refs) {
    list.sourceUsed = getString("panel-edits-preserved");
    list.partial = false;
    return previous;
  }
  if (list.needsPDFRefresh && !partial && pdfRefs.length && refs.length) {
    if (!(await savePDFRepair(list, pdfRefs, refs))) {
      list.failed = true;
      return [];
    }
  } else if (
    refs.length &&
    !partial &&
    cachingEnabled() &&
    !list.needsPDFRefresh
  ) {
    save(list, "FUSED", refs);
  }
  if (!current()) return [];
  const parts: string[] = [];
  if (pdfRefs.length) parts.push("PDF");
  if (api?.refs.length) parts.push(sourceName(api.source));
  list.sourceUsed = parts.join(" + ");
  list.partial = partial;
  if (reviewFailed) list.sourceUsed += " · " + getString("panel-review-failed");
  if (partial)
    list.sourceUsed +=
      " · " + getString(inferred ? "panel-check-boundaries" : "panel-partial");
  return refs;
}

/**
 * Load the list again for everyone who shows it. An existing list stays
 * until its replacement is complete.
 */
export async function loadReferences(
  list: ReferenceList,
  options: LoadOptions,
) {
  if (list.loading) return;
  list.loading = true;
  let cancelled = false;
  list.cancel = () => {
    cancelled = true;
  };
  const previous = {
    refs: list.refs,
    sourceUsed: list.sourceUsed,
    partial: list.partial,
  };
  tell(list, "status");
  const watched = list.views.size > 0;
  let previewSource = "";
  try {
    const refs = await fetchReferences(list, {
      ...options,
      shouldCancel: () => {
        if (watched && !shownView(list)) cancelled = true;
        return cancelled;
      },
      onAvailable: (available, source) => {
        // Retain an existing list until final success, including its edits.
        if (list.refs.length) return;
        list.refs = available;
        list.sourceUsed = `${source} · ${getString("panel-pdf-pending")}`;
        previewSource = source;
        list.provisional = true;
        tell(list, "rows");
      },
    });
    if (!isCurrent(list) || cancelled) return;
    list.loadedOnce = true;
    // a failed (re)fetch must never wipe a list already on screen
    if (refs.length) {
      list.refs = refs;
      list.provisional = false;
      list.described = false;
      tell(list, "rows");
    }
    describeAll(list);
  } catch (e) {
    if (!isCurrent(list) || cancelled) return;
    ztoolkit.log("[references] refresh failed", e);
    list.failed = true;
    list.emptyMessage = "panel-load-failed";
  } finally {
    list.loading = false;
    list.cancel = undefined;
    list.progress = undefined;
    if (cancelled && list.provisional) {
      Object.assign(list, previous);
      list.provisional = false;
    } else if (list.provisional && isSameSubject(list.subject)) {
      // The fetch ended without a final list (failure or declined repair).
      // Keep the online rows, but no longer claim that the PDF is loading:
      // they remain an incomplete, read-only list that is never persisted.
      list.provisional = false;
      list.partial = true;
      list.sourceUsed = `${previewSource} · ${getString("panel-partial")}`;
      tell(list, "rows");
    }
    tell(list, "status");
    // A user can return before the cancelled transport settles. Retry once
    // its old load has released the list. The PDF may also have been opened
    // while the online sources answered.
    const retry = (cancelled && !list.loadedOnce) || retryWithPDF(list);
    const view = shownView(list);
    if (retry && view && getPref("autoRefresh")) loadSoon(list, view);
  }
}

/** Both the first load and a cancelled load's retry belong to a view. */
function loadSoon(list: ReferenceList, view: ListView) {
  const repairing = list.needsPDFRefresh;
  soon(list, view, "references.load", () => {
    if (repairing && !list.needsPDFRefresh) return;
    if (list.needsPDFRefresh ? list.pdfRepairAttempted : list.loadedOnce)
      return;
    void loadReferences(list, { useCache: true, fromCurrentPage: false });
  });
}

/** The fused list if one is saved, else whatever raw layers are (offline). */
async function recall(list: ReferenceList, current: () => boolean) {
  let refs = await saved(list, "FUSED");
  if (!current()) return;
  if (!refs?.length) {
    const [pdf, api] = await Promise.all([
      saved(list, "PDF"),
      saved(list, "API"),
    ]);
    if (!current() || !(pdf?.length || api?.length)) return;
    const fused = await fuseReferences(
      pdf ?? [],
      api ?? [],
      (api?.[0]?.source as string) ?? null,
    );
    if (!current()) return;
    tagTail(fused.refs, fused.tailStart);
    refs = fused.refs;
    if (cachingEnabled() && !list.needsPDFRefresh) save(list, "FUSED", refs);
  }
  // A load may have finished in the meantime; its list is newer.
  if (list.refs.length) return;
  list.refs = refs;
  list.loadedOnce = true;
  list.sourceUsed = getString("panel-cached");
  tell(list, "rows");
}

/** May the list of this paper ask online without a click? */
function mayAsk({ item }: Subject): boolean {
  if (!getPref("autoRefresh")) return false;
  const excluded = String(getPref("notAutoRefreshItemTypes") || "")
    .split(",")
    .map((type) => type.trim());
  return !item || !excluded.includes(item.itemType);
}

/** Could a load nobody asked for find anything? */
function worthAsking({ item, ref }: Subject): boolean {
  if (!item) return !!ref;
  // without an open reader only the API side can answer
  if (findReaderForItem(item)) return true;
  const ids = hostIdentifiers(item);
  return !!(
    ids.DOI ||
    ids.PMID ||
    ids.arXiv ||
    isChinese(String(item.getField("title") || ""))
  );
}

/**
 * Show the list in a view: first what is in memory or saved, without any
 * request, then by a load of its own where the user wants that.
 */
export async function showReferences(list: ReferenceList, view: ListView) {
  list.views.add(view);
  retryWithPDF(list);
  view.update(list.refs.length ? "rows" : "status");
  await checkPDFRepair(list);
  if (!isShown(list, view)) return;
  const repairable = () =>
    list.needsPDFRefresh &&
    !list.pdfRepairAttempted &&
    !!findReaderForItem(list.subject.item);
  const known = () => list.refs.length > 0 || list.loadedOnce;
  if (!list.refs.length && (!known() || repairable()))
    await recall(list, () => isShown(list, view));
  if (!isShown(list, view) || !mayAsk(list.subject)) return;
  if (known() && !repairable()) {
    if (!list.described)
      soon(list, view, "references.describe", () => describeAll(list));
    return;
  }
  if (list.needsPDFRefresh && list.pdfRepairAttempted) return;
  if (worthAsking(list.subject)) loadSoon(list, view);
}

/** The view is gone: stop what only it was waiting for. */
export function leaveReferences(list: ReferenceList, view: ListView) {
  cancelSoon(view);
  list.views.delete(view);
  if (!list.views.size) list.cancel?.();
}

export function forgetReferences(removed: ReadonlySet<number>) {
  forget(lists, removed, leaveReferences);
}
