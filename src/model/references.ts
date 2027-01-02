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
import type { FuseResult } from "../core/fuse";
import type { RefItem, SourceID, SourceRequestOptions } from "../core/types";
import {
  isSameSubject,
  itemSubject,
  subjectIdentifiers,
  subjectQuery,
  subjectTitle,
} from "../core/subject";
import type { Subject } from "../core/subject";
import {
  canLookUp,
  getReferencesByAPI,
  lookUpReferences,
  lookUpWorks,
  sources,
} from "../sources";
import { isUnverified } from "../sources/cnki";
import { readClosedPDF } from "../pdf/closedPDF";
import { requestReview } from "../pdf/reviewProvider";
import { parsePDFReferences } from "../pdf/parser";
import {
  applyCorrections,
  correctionsOf,
  dropCorrection,
  editKeys,
  keepCorrection,
  placed,
} from "./corrections";
import { noteCitedPaper } from "./citations";
import {
  cancelSoon,
  forget,
  isCurrent,
  isShown,
  listFor,
  mayAsk,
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
 * entry lacks, above all the DOI. Whichever side is unavailable (no PDF /
 * no identifiers / offline), the other one alone still answers. A PDF that
 * isn't open is read only when someone asks for it. Once the list is there,
 * one lookup tells how often its papers are cited and whether any was
 * retracted, and a second one names those that came without an identifier.
 *
 * A paper outside the library has no PDF and nothing saved: its list comes
 * from the online sources and lives as long as the session.
 */

/**
 * Why a list is empty. "offline": the online sources could not be reached.
 * "nowhere": neither they nor the PDF have it. "unlisted": they don't have
 * it, and no PDF was read. "unverified": CNKI, which may have it, wanted a
 * captcha, and no PDF was read. "unknown": the paper has nothing to ask them by,
 * and no PDF was read.
 */
export type Absence =
  "offline" | "nowhere" | "unlisted" | "unverified" | "unknown";

/**
 * What is worth knowing about the way the shown list was read.
 * "partial": some of it could not be read. "unsure": where its entries begin
 * was partly inferred. "unreviewed": the online check of the boundaries did
 * not finish. "loose": some corrections of the user fit no entry of it.
 * "unsaved": what the user corrected last is not on disk.
 */
export type ReadNote =
  "partial" | "unsure" | "unreviewed" | "loose" | "unsaved";

export interface ReferenceList extends PaperList {
  notes: ReadNote[];
  /** When the shown list was read, in ms. */
  readAt?: number;
  /** What each side is doing during a load. */
  progress?: { pdf?: string; online?: string };
  loadedOnce: boolean;
  absence?: Absence;
  /** The last attempt brought nothing new; an older list is still shown. */
  failed?: boolean;
  /** The last attempt could not read a PDF; not set before the first one. */
  withoutPDF?: boolean;
  /** Someone asked for the closed PDF, but it has to be opened first. */
  needsOpening?: boolean;
  needsPDFRefresh: boolean;
  pdfRepairAttempted: boolean;
  /** Never save a provisional/partial list as a complete fused snapshot. */
  partial?: boolean;
  provisional?: boolean;
  /** Corrections of the user that fit no entry of the list. */
  loose?: RefItem[];
  /** Its papers have been looked up in this session. */
  described?: boolean;
  editRevision?: number;
  cancel?: () => void;
  /** The load and the lookup that are under way. */
  running?: Promise<void>;
  describing?: Promise<void>;
}

export interface LoadOptions {
  /** Answer from what is saved wherever possible. */
  useCache: boolean;
  /** Read the PDF backwards from the page that is open (theses). */
  fromCurrentPage: boolean;
  /** Read the PDF even if it isn't open: for someone who asked for it. */
  closedPDF?: boolean;
  /** Add the PDF to a list that came from the online sources alone. */
  completing?: boolean;
  /** Whoever asked no longer waits. */
  stopped?: () => boolean;
}

const lists = new Map<string, ReferenceList>();

type Listener = (item: Zotero.Item) => void;
const listeners = new Set<Listener>();

/** Hear which library items have a different list now, whoever shows it. */
export function onReferences(listener: Listener): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function announce({ subject: { item } }: ReferenceList) {
  if (item) for (const listener of listeners) listener(item);
}

export function referencesOf(subject: Subject): ReferenceList {
  return listFor(lists, subject, 150, () => ({
    subject,
    refs: [],
    loading: false,
    views: new Set(),
    notes: [],
    loadedOnce: false,
    needsPDFRefresh: false,
    pdfRepairAttempted: false,
  }));
}

// ---------- what is saved for a library item ----------

type Slot = "FUSED" | "PDF" | "API";

async function saved(list: ReferenceList, slot: Slot) {
  const { item, key } = list.subject;
  return item ? refStorage.find(item, slot, key) : undefined;
}

/** Show a saved list: all of it, and as old as it is. */
function showSaved(list: ReferenceList, t: number) {
  list.partial = false;
  list.notes = [];
  list.readAt = t || undefined;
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

/** Is the PDF open by now, and nobody has read it for this list? */
function missesPDF(list: ReferenceList): boolean {
  return (
    !list.loading &&
    list.withoutPDF !== false &&
    list.refs.every((ref) => ref.page === undefined && !ref.editBase) &&
    !!findReaderForItem(list.subject.item)
  );
}

/**
 * An attempt that found nothing asked for the PDF. Once it is open, load
 * again without waiting for a click.
 */
function retryWithPDF(list: ReferenceList): boolean {
  if (list.refs.length || !list.loadedOnce || !missesPDF(list)) return false;
  list.loadedOnce = false;
  return true;
}

// ---------- corrections made by the user ----------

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
  const { item } = list.subject;
  if (item)
    void keepCorrection(item, ref).then((kept) => {
      const others = list.notes.filter((one) => one !== "unsaved");
      if (kept && others.length === list.notes.length) return;
      list.notes = kept ? others : ["unsaved", ...others];
      tell(list, "status");
    });
  // the shown (fused) list is what the user edited — persist it there
  if (cachingEnabled() && isEditable(list)) save(list, "FUSED", list.refs);
  announce(list);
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

/** Use a correction that lost its place for this entry. */
export function placeCorrection(
  list: ReferenceList,
  correction: RefItem,
  ref: RefItem,
): RefItem {
  forgetCorrection(list, correction);
  const corrected = placed(correction, ref);
  keepEdit(list, list.refs.indexOf(ref), corrected, ref);
  tell(list, "rows");
  return corrected;
}

/** The user doesn't need it any more. */
export function forgetCorrection(list: ReferenceList, correction: RefItem) {
  const { item } = list.subject;
  if (item) void dropCorrection(item, correction);
  note(
    list,
    (list.loose ?? []).filter((one) => one !== correction),
  );
  tell(list, "status");
}

/** Say that there are corrections without a place, or no longer say it. */
function note(list: ReferenceList, loose: RefItem[]) {
  list.loose = loose;
  list.notes = list.notes.filter((one) => one !== "loose");
  if (loose.length) list.notes.push("loose");
}

// ---------- what a lookup adds ----------

/** Is there no title, or only the printed citation in its place? */
function isNameless(ref: RefItem): boolean {
  return !ref.editBase && (!ref.title || ref.title === ref.text);
}

/** What the PDF prints and what the user corrected stays as it is. */
function learn(ref: RefItem, work: RefItem) {
  ref.identifiers = { ...work.identifiers, ...ref.identifiers };
  if (work.citationCount !== undefined) {
    ref.citationCount = work.citationCount;
    ref.countedBy = work.source;
  }
  ref.retracted = work.retracted;
  ref.oaUrl = work.oaUrl ?? ref.oaUrl;
  if (ref.editBase) return;
  ref.primaryVenue ||= work.primaryVenue;
  ref.venueShort ||= work.venueShort;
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
 * where none was found. What stays unknown stays blank. Resolves to what is
 * known of the paper itself.
 */
async function describe(
  list: ReferenceList,
  entries: RefItem[],
): Promise<RefItem | undefined> {
  try {
    const { works, complete } = await lookUpWorks([
      { identifiers: subjectIdentifiers(list.subject) },
      ...entries.map((ref) => ({
        identifiers: ref.identifiers,
        nameless: isNameless(ref),
      })),
    ]);
    if (!isCurrent(list)) return undefined;
    if (!complete) list.described = false;
    const [paper, ...known] = works;
    if (paper) noteCitedPaper(list.subject, paper);
    learnAll(list, entries, known);
    return paper;
  } catch (e) {
    ztoolkit.log("[references] lookup failed", e);
    return undefined;
  }
}

/** `works` are in the order of `entries`, with gaps where nothing was found. */
function learnAll(
  list: ReferenceList,
  entries: RefItem[],
  works: Array<RefItem | undefined>,
) {
  // Entries that were corrected or replaced in the meantime are gone.
  const shown = new Set(list.refs);
  let learned = false;
  entries.forEach((ref, index) => {
    const work = works[index];
    if (!work || !shown.has(ref)) return;
    learn(ref, work);
    learned = true;
  });
  if (!learned) return;
  const { item, key } = list.subject;
  if (item && cachingEnabled() && isEditable(list))
    void refStorage.amend(item, list.refs, key);
  announce(list);
  tell(list, "facts");
}

/** Nothing tells which paper it is, neither the source nor the user. */
const isUnidentified = (ref: RefItem) =>
  !ref.editBase && !canLookUp(ref.identifiers);

/**
 * A deposited list names some papers without an identifier. OpenAlex has a
 * list of its own for the paper: what is on it and not known here yet is
 * matched as strictly as with a PDF. No entry is added, dropped or moved.
 */
async function identifyRest(list: ReferenceList, paper?: RefItem) {
  const id = paper?.identifiers.openAlex;
  const entries = [...list.refs];
  if (!id || !entries.some(isUnidentified)) return;
  try {
    const known = new Set(entries.map((ref) => ref.identifiers.openAlex));
    const works = await lookUpReferences(id, known);
    const { refs } = await fuseReferences(entries, works ?? [], "openalex");
    if (!isCurrent(list)) return;
    if (!works) list.described = false;
    const byID = new Map(
      works?.map((work) => [work.identifiers.openAlex, work]),
    );
    learnAll(
      list,
      entries,
      entries.map((ref, index) =>
        isUnidentified(ref)
          ? byID.get(refs[index].identifiers.openAlex)
          : undefined,
      ),
    );
  } catch (e) {
    ztoolkit.log("[references] the rest could not be identified", e);
  }
}

function describeAll(list: ReferenceList) {
  if (list.described) return;
  list.described = true;
  list.describing = describe(list, [...list.refs]).then((paper) =>
    identifyRest(list, paper),
  );
}

// ---------- loading ----------

/** What only the online list has comes last, and says so. */
const markTail = ({ refs, tailStart }: FuseResult) =>
  refs.map((ref, index) =>
    index < tailStart ? ref : { ...ref, onlineOnly: true },
  );

/** Without an account CNKI isn't asked for a list. */
const isCNKIUnverified = (subject: Subject) =>
  !!getPref("CNKI.username") &&
  isUnverified({
    identifiers: {},
    authors: [],
    title: subjectTitle(subject),
  });

async function fetchReferences(
  list: ReferenceList,
  options: LoadOptions & {
    shouldCancel?: () => boolean;
    onAvailable?: (refs: RefItem[]) => void;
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
  if (options.useCache && !options.fromCurrentPage && !options.completing) {
    const fused = await saved(list, "FUSED");
    if (!current() || !unedited()) return [];
    if (fused?.refs.length) {
      const settled = await settle(list, fused.refs);
      if (!current() || !unedited()) return [];
      showSaved(list, fused.t);
      note(list, settled.loose);
      return settled.refs;
    }
  }
  const { item } = list.subject;
  const reader = findReaderForItem(item);
  let hadPDF = !!reader;
  let deadline = request.deadline!;
  if (reader) report("pdf", getString("panel-parsing"));
  if (!options.completing) report("online", getString("panel-requesting"));

  let pdfIncomplete = false;
  let onlineDown = false;
  let reviewFailed = false;
  let inferred = false;
  const parse = (pdf: object) => {
    const provider = !options.useCache && getPref("reviewProvider");
    return parsePDFReferences(pdf, {
      review: provider && provider !== "off" ? requestReview : undefined,
      fromCurrentPage: options.fromCurrentPage,
      deadline,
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
  };
  /** It may have had to wait for others, and that is not its own time. */
  const parseClosed = (pdf: object) => {
    hadPDF = true;
    deadline = Date.now() + 30_000;
    report("pdf", getString("panel-parsing"));
    return parse(pdf);
  };
  const pdfPromise = (async (): Promise<RefItem[]> => {
    if (options.useCache && !options.fromCurrentPage) {
      const cached = (await saved(list, "PDF"))?.refs;
      if (!current()) return [];
      if (cached?.length) {
        report("pdf");
        return cached;
      }
    }
    if (!current()) return [];
    if (list.needsPDFRefresh && reader) list.pdfRepairAttempted = true;
    try {
      const refs = reader
        ? await parse(reader)
        : item && options.closedPDF
          ? ((await readClosedPDF(item, parseClosed, () => !current())) ?? [])
          : [];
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
      // One that could not be opened is as good as none.
      pdfIncomplete = hadPDF;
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
    // Without anything from the PDF the list stays as it is.
    if (options.completing && !(await pdfPromise).length) return null;
    if (options.useCache) {
      const cached = (await saved(list, "API"))?.refs;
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
        options.onAvailable?.(snapshot);
      }
    })
    .catch((error) => ztoolkit.log("[references] preview failed", error));

  const [pdfRefs, api] = await Promise.all([pdfPromise, apiPromise]);
  if (!current()) return [];
  list.withoutPDF = !hadPDF;
  if (options.closedPDF) list.needsOpening = !hadPDF;
  const partial = pdfIncomplete || api?.status === "partial";
  if (options.completing && (partial || !pdfRefs.length)) return [];
  if (!pdfRefs.length && !api?.refs.length) {
    list.failed = true;
    list.absence = onlineDown
      ? "offline"
      : hadPDF
        ? "nowhere"
        : isCNKIUnverified(list.subject)
          ? "unverified"
          : Object.values(subjectIdentifiers(list.subject)).some(Boolean)
            ? "unlisted"
            : "unknown";
    return [];
  }

  const fused = await fuseReferences(
    pdfRefs,
    api?.refs ?? [],
    api?.source ?? null,
    (doi) =>
      current() && Date.now() < deadline
        ? sources.crossref.getInfoByDOI!(doi, { ...request, deadline })
        : Promise.resolve(null),
  );
  if (!current()) return [];
  const { stats } = fused;
  ztoolkit.log(
    `[references] fused pdf=${pdfRefs.length} api=${api?.refs.length ?? 0} -> ${fused.refs.length} (id=${stats.id} title=${stats.title} volPage=${stats.volPage} pos=${stats.positional} [${stats.posMode}] unmatched=${stats.unmatched} appended=${stats.appended})`,
  );
  // A user can begin editing an existing row while a refresh is pending.
  // Neither the late list nor its persisted snapshot may replace that edit.
  if (!unedited()) return [];
  const previous = list.refs.some((ref) => ref.editBase?.length)
    ? list.refs
    : ((await saved(list, "FUSED"))?.refs ?? []);
  if (!current() || !unedited()) return [];
  const corrections = await correctionsOf(item, previous);
  if (!current() || !unedited()) return [];
  const { refs, loose } = applyCorrections(markTail(fused), corrections);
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
  list.partial = partial;
  list.notes = [];
  if (partial) list.notes.push(inferred ? "unsure" : "partial");
  if (reviewFailed) list.notes.push("unreviewed");
  note(list, loose);
  list.readAt = Date.now();
  return refs;
}

/**
 * Load the list again for everyone who shows it. An existing list stays
 * until its replacement is complete. A load that is under way goes on, and
 * whoever asks waits for that one.
 */
export function loadReferences(
  list: ReferenceList,
  options: LoadOptions,
): Promise<void> {
  if (list.loading) return list.running ?? Promise.resolve();
  const running = load(list, options).finally(() => {
    if (list.running === running) list.running = undefined;
  });
  list.running = running;
  return running;
}

async function load(list: ReferenceList, options: LoadOptions) {
  list.loading = true;
  let cancelled = false;
  list.cancel = () => {
    cancelled = true;
  };
  const previous = {
    refs: list.refs,
    notes: list.notes,
    partial: list.partial,
  };
  tell(list, "status");
  const watched = list.views.size > 0;
  try {
    const refs = await fetchReferences(list, {
      ...options,
      shouldCancel: () => {
        if ((watched || options.stopped?.()) && !shownView(list))
          cancelled = true;
        return cancelled;
      },
      onAvailable: (available) => {
        // Retain an existing list until final success, including its edits.
        if (list.refs.length) return;
        list.refs = available;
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
      announce(list);
      tell(list, "rows");
    }
    describeAll(list);
  } catch (e) {
    if (!isCurrent(list) || cancelled) return;
    ztoolkit.log("[references] refresh failed", e);
    list.failed = true;
    list.absence = "offline";
  } finally {
    list.loading = false;
    list.cancel = undefined;
    list.progress = undefined;
    // Nobody waited for it. The next one who comes may.
    if (cancelled && options.completing) list.withoutPDF = undefined;
    if (cancelled && list.provisional) {
      Object.assign(list, previous);
      list.provisional = false;
    } else if (list.provisional && isSameSubject(list.subject)) {
      // The fetch ended without a final list (failure or declined repair).
      // Keep the online rows, but no longer claim that the PDF is loading:
      // they remain an incomplete, read-only list that is never persisted.
      list.provisional = false;
      list.partial = true;
      list.notes = ["partial"];
      announce(list);
      tell(list, "rows");
    }
    tell(list, "status");
    // A user can return before the cancelled transport settles. Retry once
    // its old load has released the list. The PDF may also have been opened
    // while the online sources answered.
    const retry = (cancelled && !list.loadedOnce) || retryWithPDF(list);
    const view = shownView(list);
    if (view && getPref("autoRefresh")) {
      if (retry) loadSoon(list, view);
      else if (list.refs.length && missesPDF(list)) completeSoon(list, view);
    }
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

/** The PDF was opened after its list had come from elsewhere: once. */
function completeSoon(list: ReferenceList, view: ListView) {
  soon(list, view, "references.complete", () => {
    if (!missesPDF(list)) return;
    list.withoutPDF = false;
    void loadReferences(list, {
      useCache: true,
      fromCurrentPage: false,
      completing: true,
    });
  });
}

/** A saved list with all corrections, also those made since it was saved. */
const settle = async ({ subject }: ReferenceList, refs: RefItem[]) =>
  applyCorrections(refs, await correctionsOf(subject.item, refs));

/** The fused list if one is saved, else whatever raw layers are (offline). */
async function restore({
  item,
  key,
}: Subject): Promise<{ refs: RefItem[]; t: number; raw?: true } | undefined> {
  if (!item) return undefined;
  const list = await refStorage.find(item, "FUSED", key);
  if (list?.refs.length) return list;
  const [pdf, api] = await Promise.all([
    refStorage.find(item, "PDF", key),
    refStorage.find(item, "API", key),
  ]);
  const layer = pdf?.refs.length ? pdf : api;
  if (!layer?.refs.length) return undefined;
  const fused = await fuseReferences(
    pdf?.refs ?? [],
    api?.refs ?? [],
    (api?.refs[0]?.source as string) ?? null,
  );
  return { refs: markTail(fused), t: layer.t, raw: true };
}

async function recall(list: ReferenceList, current: () => boolean) {
  const found = await restore(list.subject);
  if (!found || !current()) return;
  const { t, raw } = found;
  const { refs, loose } = await settle(list, found.refs);
  if (!current()) return;
  if (raw && cachingEnabled() && !list.needsPDFRefresh)
    save(list, "FUSED", refs);
  // A load may have finished in the meantime; its list is newer.
  if (list.refs.length) return;
  showSaved(list, t);
  note(list, loose);
  list.refs = refs;
  list.loadedOnce = true;
  tell(list, "rows");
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
    if (list.refs.length && missesPDF(list)) completeSoon(list, view);
    else if (!list.described)
      soon(list, view, "references.describe", () => describeAll(list));
    return;
  }
  if (list.needsPDFRefresh && list.pdfRepairAttempted) return;
  if (worthAsking(list.subject)) loadSoon(list, view);
  // Nothing to ask by and nothing to read: that is known without trying.
  else list.absence = "unknown";
}

/** The view is gone: stop what only it was waiting for. */
export function leaveReferences(list: ReferenceList, view: ListView) {
  cancelSoon(view);
  list.views.delete(view);
  if (!list.views.size) list.cancel?.();
}

/** Who the list comes from, the PDF first. */
export function sourcesOf(refs: readonly RefItem[]): SourceID[] {
  const found = new Set<SourceID>();
  if (refs.some(({ page }) => page !== undefined)) found.add("pdf");
  for (const { source, countedBy } of refs)
    for (const id of [source, countedBy]) if (id) found.add(id);
  return [...found];
}

// ---------- for those who show nothing ----------

export interface KnownList {
  refs: readonly RefItem[];
  /** In ms, where that is known. */
  readAt?: number;
  complete: boolean;
}

/** The list of a library item as far as Refs has it. Nobody is asked. */
export async function knownReferences(
  item: Zotero.Item,
): Promise<KnownList | undefined> {
  const subject = itemSubject(item);
  const list = lists.get(subject.key);
  // Online entries that only stand in for the PDF until it is read don't count.
  if (list?.refs.length && !list.provisional)
    return {
      refs: list.refs,
      readAt: list.readAt,
      complete: !list.partial,
    };
  const found = await restore(subject);
  return (
    found && {
      refs: found.refs,
      readAt: found.t || undefined,
      complete: true,
    }
  );
}

/**
 * Read the list of a library item for someone who doesn't show it. "offline"
 * if nobody could be reached, undefined if nobody has one or it was stopped.
 */
export async function readReferences(
  item: Zotero.Item,
  stopped: () => boolean,
): Promise<KnownList | "offline" | undefined> {
  const list = referencesOf(itemSubject(item));
  while (!stopped() && isCurrent(list)) {
    // A load for someone who looks at the paper ends when they leave it.
    await loadReferences(list, {
      useCache: true,
      fromCurrentPage: false,
      closedPDF: true,
      stopped,
    });
    if (list.refs.length || list.failed || list.loadedOnce) break;
  }
  if (!isCurrent(list) || stopped()) return undefined;
  await list.describing;
  return (
    (await knownReferences(item)) ??
    (list.absence === "offline" ? "offline" : undefined)
  );
}

export function forgetReferences(removed: ReadonlySet<number>) {
  forget(lists, removed, leaveReferences);
}
