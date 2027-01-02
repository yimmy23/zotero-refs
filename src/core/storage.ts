import { PaperFiles, type Kept, type SavedList } from "./paperFiles";
import {
  cleanText,
  hostIdentifiers,
  isChinese,
  isHttpUrl,
  refTextToInfo,
} from "./text";
import type { RefItem } from "./types";

/**
 * What one persisted reference may contain. Applied both when writing and
 * when reading the file, so a hand-edited / poisoned cache cannot inject
 * launchable URLs, wrong item bindings or arbitrary payloads into the UI.
 * abstract/description are dropped: the hover card refetches them and they
 * dominate file size otherwise.
 */
function sanitizeRef(r: any): RefItem | null {
  if (!r || typeof r !== "object") return null;
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  const authorNames = (values: unknown): string[] =>
    Array.isArray(values)
      ? values
          .filter((value): value is string => typeof value === "string")
          .map((value) => cleanText(value))
          .filter(Boolean)
      : [];
  const ids: Record<string, string> = {};
  if (r.identifiers && typeof r.identifiers === "object") {
    for (const [k, v] of Object.entries(r.identifiers)) {
      if (
        typeof v === "string" &&
        v.length < 300 &&
        (k !== "CNKI" || isHttpUrl(v))
      )
        ids[k] = v;
    }
  }
  const out: RefItem = {
    identifiers: ids,
    authors: authorNames(r.authors),
    authorsTruncated: r.authorsTruncated === true ? true : undefined,
    firstAuthors: authorNames(r.firstAuthors),
    correspondingAuthors: authorNames(r.correspondingAuthors),
    // markup left by APIs in older caches ("<i>ALK</i>") is cleaned here too
    title: cleanText(str(r.title)),
    text: cleanText(str(r.text)),
    editBase: Array.isArray(r.editBase)
      ? r.editBase
          .filter(
            (key: unknown): key is string =>
              typeof key === "string" && key.length > 0 && key.length <= 65536,
          )
          .slice(0, 5)
      : undefined,
    year:
      str(r.year) ?? (typeof r.year === "number" ? String(r.year) : undefined),
    type: str(r.type) || "journalArticle",
    primaryVenue: cleanText(str(r.primaryVenue)),
    venueShort: cleanText(str(r.venueShort)) || undefined,
    issn: cleanText(str(r.issn)),
    publishDate: str(r.publishDate),
    number: typeof r.number === "number" ? r.number : undefined,
    x: typeof r.x === "number" ? r.x : undefined,
    y: typeof r.y === "number" ? r.y : undefined,
    page: typeof r.page === "number" ? r.page : undefined,
    citationCount:
      typeof r.citationCount === "number" ? r.citationCount : undefined,
    countedBy: str(r.countedBy) as RefItem["countedBy"],
    referenceCount:
      typeof r.referenceCount === "number" ? r.referenceCount : undefined,
    source: str(r.source) as RefItem["source"],
    url: isHttpUrl(r.url) ? r.url : undefined,
    oaUrl: isHttpUrl(r.oaUrl) ? r.oaUrl : undefined,
    retracted: r.retracted === true ? true : undefined,
    // Up to 1.5 this was a tag among others.
    onlineOnly:
      r.onlineOnly === true ||
      (Array.isArray(r.tags) && r.tags.some((tag: any) => tag?.text === "API"))
        ? true
        : undefined,
  };
  if (!out.text && !out.title) return null;
  return out;
}

export const sanitizeRefs = (refs: readonly unknown[]) =>
  refs.map(sanitizeRef).filter((ref): ref is RefItem => !!ref);

const lettersIn = (text = "") =>
  text.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
const withoutSpace = (text = "") => text.replace(/\s/g, "").toLowerCase();

/**
 * Up to 2.2.0 a Chinese entry kept the DOI that Crossref had guessed for it,
 * mostly that of another paper, and what was looked up by it. Such a list
 * doesn't tell who named a DOI, so only one that the entry prints is believed.
 */
function withoutGuess(ref: RefItem): RefItem {
  const { text, identifiers, editBase } = ref;
  const { DOI } = identifiers;
  const printed = withoutSpace(text);
  // An entry that could not be split is its own title, with all its numbers.
  const isCited = !text || lettersIn(text).includes(lettersIn(ref.title));
  const title = (isCited && ref.title) || text || "";
  if (
    ref.source !== "crossref" ||
    !DOI ||
    // What the user corrected is the user's.
    editBase?.length ||
    printed.includes(withoutSpace(DOI)) ||
    !isChinese(title.replace(/\P{L}/gu, ""))
  )
    return ref;
  const own = refTextToInfo(text || title);
  const { primaryVenue } = ref;
  return {
    ...ref,
    ...(!isCited && { title: own.title, authors: own.authors, year: own.year }),
    identifiers: own.identifiers,
    url: own.url,
    primaryVenue: lettersIn(text).includes(lettersIn(primaryVenue))
      ? primaryVenue
      : own.primaryVenue,
    venueShort: undefined,
    issn: undefined,
    oaUrl: undefined,
    citationCount: undefined,
    countedBy: undefined,
    retracted: undefined,
  };
}

/**
 * A paper has up to four lists: "PDF" and "API" as they were read, "FUSED" as
 * the user sees and corrects it, and "FUSED_BEFORE_REFRESH" for recovery.
 */
const SLOTS = ["PDF", "API", "FUSED", "FUSED_BEFORE_REFRESH"];

function sanitizeSlots(value: any): Kept["slots"] {
  const slots: Kept["slots"] = {};
  for (const slot of SLOTS) {
    const list = value?.[slot];
    const all = Array.isArray(list?.refs) ? sanitizeRefs(list.refs) : [];
    const refs = list?.checked ? all : all.map(withoutGuess);
    if (refs.length)
      slots[slot] = {
        t: Number(list.t) || 0,
        identity: typeof list.identity === "string" ? list.identity : undefined,
        checked: true,
        refs,
      };
  }
  return slots;
}

/** stable per-item cache key — item keys are only unique per library */
export function itemCacheKey(item: Zotero.Item): string {
  return `${item.libraryID}/${item.key}`;
}

/** The fields that determine which paper's bibliography/API results are valid. */
export function itemStateKey(item: Zotero.Item): string {
  const field = (name: string) => {
    try {
      return String(item.getField(name as any) || "");
    } catch {
      return "";
    }
  };
  let ids: Record<string, string | undefined> = {};
  try {
    ids = hostIdentifiers(item);
  } catch {
    /* unloaded fields produce a miss */
  }
  const identifiers = Object.entries(ids)
    .filter(([, value]) => !!value)
    .map(([key, value]) => [
      key,
      key === "DOI"
        ? value!
            .trim()
            .toLowerCase()
            .replace(/^https?:\/\/(?:dx\.)?doi\.org\//, "")
        : key === "arXiv"
          ? value!.trim().toLowerCase().replace(/v\d+$/, "")
          : value!.trim(),
    ])
    .sort(([a], [b]) => a.localeCompare(b));
  return `${itemCacheKey(item)}@${JSON.stringify([
    identifiers,
    // Preserve semantic punctuation (HER2+ versus HER2−); matching's looser
    // title normalization is unsuitable for invalidating a host's results.
    field("title").normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase(),
    (field("year") || field("date")).match(/\d{4}/)?.[0] || "",
    // CNKI retrieval can select a different paper solely from the item URL.
    field("url").trim(),
  ])}`;
}

/** The lists that are kept of the papers in the library. */
class RefStorage {
  private readonly files = new PaperFiles(sanitizeSlots);
  private continuationFlags = new WeakMap<
    RefItem[],
    { raw: boolean; anchored: boolean }
  >();

  /** A leftover page-link at an entry's end identifies the old mixed-page parse.
   * Inspect only text, never a title or ordinary mentions within a citation. */
  private continuationFlagsFor(refs: RefItem[]) {
    let flags = this.continuationFlags.get(refs);
    if (!flags) {
      flags = { raw: false, anchored: false };
      for (const ref of refs) {
        const text = (ref.text || "").normalize("NFKC").replace(/\s+/g, "");
        if (!/\((?:上接|下接|下转)第\d{1,5}页\)[.。]*$/.test(text)) continue;
        flags.raw = true;
        if (
          Number.isInteger(ref.page) &&
          ref.page! >= 0 &&
          Number.isFinite(ref.x) &&
          Number.isFinite(ref.y)
        )
          flags.anchored = true;
      }
      this.continuationFlags.set(refs, flags);
    }
    return flags;
  }

  private pendingPDFRepair(
    item: Zotero.Item,
    identity: string,
    { slots }: Kept,
  ) {
    const bad = (slot: string, anchored: boolean) => {
      const entry = slots[slot];
      return (
        entry?.identity === identity &&
        this.continuationFlagsFor(entry.refs)[anchored ? "anchored" : "raw"]
      );
    };
    const fused = slots.FUSED;
    const authorlessCrossref =
      fused?.identity === identity &&
      fused.refs.length > 0 &&
      fused.refs.every(
        (ref) =>
          ref.source === "crossref" &&
          !ref.authors.length &&
          !Number.isInteger(ref.page) &&
          !ref.editBase?.length,
      );
    if (bad("PDF", false) || bad("FUSED", true) || authorlessCrossref)
      return true;
    // The old headingless fallback could cache two front-matter fragments,
    // including the host DOI, as the PDF bibliography. Retain the API list
    // and repair this signature the next time its PDF is available.
    const pdf = slots.PDF;
    if (
      pdf?.identity !== identity ||
      pdf.refs.length < 1 ||
      pdf.refs.length > 2 ||
      pdf.refs.some((ref) => ref.authors.length) ||
      (fused?.identity === identity &&
        fused.refs.some((ref) => ref.editBase?.length))
    )
      return false;
    try {
      const doi = hostIdentifiers(item).DOI?.toLowerCase();
      return (
        !!doi &&
        pdf.refs.some((ref) => ref.identifiers.DOI?.toLowerCase() === doi)
      );
    } catch {
      return false;
    }
  }

  async needsPDFRefresh(
    item: Zotero.Item,
    expectedStateKey = itemStateKey(item),
  ): Promise<boolean> {
    const kept = await this.files.open(itemCacheKey(item));
    return (
      itemStateKey(item) === expectedStateKey &&
      this.pendingPDFRepair(item, expectedStateKey, kept)
    );
  }

  /** A saved list and when that was, if it is one of the paper as it is now. */
  async find(
    item: Zotero.Item,
    slot: string,
    expectedStateKey = itemStateKey(item),
  ): Promise<SavedList | undefined> {
    const kept = await this.files.open(itemCacheKey(item));
    if (itemStateKey(item) !== expectedStateKey) return undefined;
    const entry = kept.slots[slot];
    // Legacy entries have no provable host identity. Retain them on disk for
    // recovery, but do not display or fuse them as this paper's references.
    if (entry?.identity !== expectedStateKey) return undefined;
    if (
      (slot === "PDF" || slot === "FUSED") &&
      this.pendingPDFRepair(item, expectedStateKey, kept)
    )
      return undefined;
    // Rows may enrich identifiers/bindings: never expose the stored snapshot.
    return { ...entry, refs: sanitizeRefs(entry.refs) };
  }

  async get(
    item: Zotero.Item,
    slot: string,
    expectedStateKey = itemStateKey(item),
  ): Promise<RefItem[] | undefined> {
    return (await this.find(item, slot, expectedStateKey))?.refs;
  }

  async set(
    item: Zotero.Item,
    slot: string,
    refs: RefItem[],
    expectedStateKey = itemStateKey(item),
  ) {
    const itemKey = itemCacheKey(item);
    const kept = await this.files.open(itemKey);
    // A request started for A must not stamp its result as B after an edit.
    if (itemStateKey(item) !== expectedStateKey) return;
    // Keep the repair signal until both the PDF and its derived list succeed.
    // API-only fallback (or an edited old FUSED list) cannot erase it.
    if (
      (slot === "PDF" || slot === "FUSED") &&
      this.pendingPDFRepair(item, expectedStateKey, kept)
    )
      return;
    if (slot === "FUSED") this.preserveFusedSnapshot(kept, expectedStateKey);
    kept.slots[slot] = {
      t: Date.now(),
      identity: expectedStateKey,
      checked: true,
      refs: sanitizeRefs(refs),
    };
    this.files.change(itemKey, kept);
  }

  /** Older FUSED files cannot tell edits from source enrichment. Preserve the
   * first replaced snapshot for recovery instead of trying to infer authorship.
   * Like the other saved slots, it is removed by explicit cache clearing/eviction.
   */
  private preserveFusedSnapshot({ slots }: Kept, identity: string) {
    const previous = slots.FUSED;
    if (!previous?.refs.length || previous.identity !== identity) return;
    if (slots.FUSED_BEFORE_REFRESH?.identity === identity) return;
    slots.FUSED_BEFORE_REFRESH = {
      ...previous,
      refs: sanitizeRefs(previous.refs),
    };
  }

  /** Commit a successful local repair without exposing the old derived list
   * between writes. Failed parsing/fusion never calls this path. */
  async commitPDFRepair(
    item: Zotero.Item,
    pdf: RefItem[],
    fused: RefItem[],
    save: { pdf: boolean; fused: boolean },
    expectedStateKey = itemStateKey(item),
  ): Promise<boolean> {
    const itemKey = itemCacheKey(item);
    const kept = await this.files.open(itemKey);
    if (itemStateKey(item) !== expectedStateKey) return false;
    const cleanPDF = sanitizeRefs(pdf);
    const cleanFused = sanitizeRefs(fused);
    if (
      !cleanPDF.length ||
      !cleanFused.length ||
      this.continuationFlagsFor(cleanPDF).raw ||
      this.continuationFlagsFor(cleanFused).anchored
    )
      return false;
    const { slots } = kept;
    this.preserveFusedSnapshot(kept, expectedStateKey);
    const pending = this.pendingPDFRepair(item, expectedStateKey, kept);
    const t = Date.now();
    // No await here: readers must see either the old rejected pair or the new
    // pair. Disabled persistence only removes the invalid old slot on success.
    const now = { t, identity: expectedStateKey, checked: true as const };
    if (save.pdf) slots.PDF = { ...now, refs: cleanPDF };
    else if (pending && slots.PDF?.identity === expectedStateKey)
      delete slots.PDF;
    if (save.fused) slots.FUSED = { ...now, refs: cleanFused };
    else if (pending && slots.FUSED?.identity === expectedStateKey)
      delete slots.FUSED;
    this.files.change(itemKey, kept);
    return true;
  }

  /**
   * Write down what has been learned about the papers of the saved list. It
   * is still the same list, so nothing is put aside for recovery.
   */
  async amend(
    item: Zotero.Item,
    refs: RefItem[],
    expectedStateKey = itemStateKey(item),
  ) {
    const itemKey = itemCacheKey(item);
    const kept = await this.files.open(itemKey);
    const entry = kept.slots.FUSED;
    if (
      itemStateKey(item) !== expectedStateKey ||
      entry?.identity !== expectedStateKey ||
      this.pendingPDFRepair(item, expectedStateKey, kept)
    )
      return;
    entry.refs = sanitizeRefs(refs);
    this.files.change(itemKey, kept);
  }

  keys() {
    return this.files.keys();
  }

  writtenAt(itemKey: string) {
    return this.files.writtenAt(itemKey);
  }

  clearAll() {
    return this.files.clear();
  }

  flush() {
    return this.files.flush();
  }
}

export const refStorage = new RefStorage();
