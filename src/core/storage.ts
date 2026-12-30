import { config } from "../../package.json";
import { setTimeout, clearTimeout } from "../utils/window";
import { cleanText, hostIdentifiers, isHttpUrl } from "./text";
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
    issn: cleanText(str(r.issn)),
    publishDate: str(r.publishDate),
    number: typeof r.number === "number" ? r.number : undefined,
    x: typeof r.x === "number" ? r.x : undefined,
    y: typeof r.y === "number" ? r.y : undefined,
    page: typeof r.page === "number" ? r.page : undefined,
    citationCount:
      typeof r.citationCount === "number" ? r.citationCount : undefined,
    referenceCount:
      typeof r.referenceCount === "number" ? r.referenceCount : undefined,
    source: str(r.source) as RefItem["source"],
    url: isHttpUrl(r.url) ? r.url : undefined,
    oaUrl: isHttpUrl(r.oaUrl) ? r.oaUrl : undefined,
    retracted: r.retracted === true ? true : undefined,
    // display-only tag fields; clickable fields (url/itemID/onClick) must
    // never come back from the file
    tags: Array.isArray(r.tags)
      ? r.tags
          .filter((t: any) => t && typeof t === "object")
          .map((t: any) => ({
            text:
              typeof t.text === "string"
                ? t.text.slice(0, 60)
                : typeof t.text === "number"
                  ? t.text
                  : "",
            color: /^#[0-9a-fA-F]{3,8}$/.test(String(t.color))
              ? String(t.color)
              : undefined,
            tip: typeof t.tip === "string" ? t.tip.slice(0, 200) : undefined,
          }))
          .filter((t: any) => t.text !== "")
          .slice(0, 4)
      : undefined,
  };
  if (out.tags && !out.tags.length) out.tags = undefined;
  if (!out.text && !out.title) return null;
  return out;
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

/**
 * Bump to discard all previously persisted entries. v1 files (which had
 * no version marker) can hold DOIs backfilled from wrong library
 * title-matches — those entries must not be trusted.
 */
const SCHEMA_VERSION = 2;

/**
 * Persistent per-item reference cache, stored as one JSON file in the
 * Zotero data directory. Writes are debounced.
 *
 * File layout: { v, items: { [libraryID/itemKey]:
 *   { [slot]: { t: epochMs, identity: hostSnapshot, refs: RefItem[] } } } } — slots: "PDF" / "API"
 *   (raw fetch layers) and "FUSED" (the fused list the panel shows).
 */
class RefStorage {
  private cache: Record<
    string,
    Record<string, { t: number; identity?: string; refs: RefItem[] }>
  > = Object.create(null);
  private ready: Promise<void>;
  private continuationFlags = new WeakMap<
    RefItem[],
    { raw: boolean; anchored: boolean }
  >();
  private writeTimer?: number;
  private writing: Promise<void> = Promise.resolve();
  private path = "";
  /** cleared when the existing file could not be READ — a flush of the
   *  empty in-memory cache would clobber it (a corrupt file that PARSED
   *  wrong is different: overwriting is the fix there) */
  private writable = true;

  constructor() {
    this.ready = this.load();
  }

  private async load() {
    try {
      this.path = PathUtils.join(
        Zotero.DataDirectory.dir,
        `${config.addonRef}-cache.json`,
      );
      if (await IOUtils.exists(this.path)) {
        let raw: string;
        try {
          raw = (await Zotero.File.getContentsAsync(this.path)) as string;
        } catch (e) {
          this.writable = false;
          ztoolkit.log("[storage] read failed — cache writes disabled", e);
          return;
        }
        let parsed: any = null;
        try {
          parsed = JSON.parse(raw);
        } catch (e) {
          ztoolkit.log("[storage] corrupt cache file — starting fresh", e);
        }
        const items = parsed?.v === SCHEMA_VERSION ? parsed.items || {} : {};
        // never trust the file: re-validate every entry on the way in
        const clean: typeof this.cache = Object.create(null);
        for (const [key, slots] of Object.entries<any>(items)) {
          if (!slots || typeof slots !== "object") continue;
          for (const [slot, entry] of Object.entries<any>(slots)) {
            if (!Array.isArray(entry?.refs)) continue;
            const refs = entry.refs
              .map(sanitizeRef)
              .filter((r: RefItem | null): r is RefItem => !!r);
            if (!refs.length) continue;
            (clean[key] ??= Object.create(null))[slot] = {
              t: Number(entry.t) || 0,
              identity:
                typeof entry.identity === "string" ? entry.identity : undefined,
              refs,
            };
          }
        }
        this.cache = clean;
      }
    } catch (e) {
      this.writable = false;
      ztoolkit.log("[storage] load failed — cache writes disabled", e);
      this.cache = Object.create(null);
    }
  }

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

  private pendingPDFRepair(item: Zotero.Item, identity: string) {
    const slots = this.cache[itemCacheKey(item)];
    const bad = (slot: string, anchored: boolean) => {
      const entry = slots?.[slot];
      return (
        entry?.identity === identity &&
        this.continuationFlagsFor(entry.refs)[anchored ? "anchored" : "raw"]
      );
    };
    const fused = slots?.FUSED;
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
    const pdf = slots?.PDF;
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
    await this.ready;
    return (
      itemStateKey(item) === expectedStateKey &&
      this.pendingPDFRepair(item, expectedStateKey)
    );
  }

  async get(
    item: Zotero.Item,
    slot: string,
    expectedStateKey = itemStateKey(item),
  ): Promise<RefItem[] | undefined> {
    await this.ready;
    if (itemStateKey(item) !== expectedStateKey) return undefined;
    const entry = this.cache[itemCacheKey(item)]?.[slot];
    // Legacy entries have no provable host identity. Retain them on disk for
    // recovery, but do not display or fuse them as this paper's references.
    if (entry?.identity !== expectedStateKey) return undefined;
    if (
      (slot === "PDF" || slot === "FUSED") &&
      this.pendingPDFRepair(item, expectedStateKey)
    )
      return undefined;
    // Rows may enrich identifiers/bindings: never expose the stored snapshot.
    return entry.refs.map(sanitizeRef).filter((ref): ref is RefItem => !!ref);
  }

  async set(
    item: Zotero.Item,
    slot: string,
    refs: RefItem[],
    expectedStateKey = itemStateKey(item),
  ) {
    await this.ready;
    // A request started for A must not stamp its result as B after an edit.
    if (itemStateKey(item) !== expectedStateKey) return;
    // Keep the repair signal until both the PDF and its derived list succeed.
    // API-only fallback (or an edited old FUSED list) cannot erase it.
    if (
      (slot === "PDF" || slot === "FUSED") &&
      this.pendingPDFRepair(item, expectedStateKey)
    )
      return;
    const itemKey = itemCacheKey(item);
    const clean = refs.map(sanitizeRef).filter((r): r is RefItem => !!r);
    if (slot === "FUSED") this.preserveFusedSnapshot(itemKey, expectedStateKey);
    (this.cache[itemKey] ??= Object.create(null))[slot] = {
      t: Date.now(),
      identity: expectedStateKey,
      refs: clean,
    };
    this.evictIfNeeded();
    this.scheduleWrite();
  }

  /** Older FUSED files cannot tell edits from source enrichment. Preserve the
   * first replaced snapshot for recovery instead of trying to infer authorship.
   * Like the other saved slots, it is removed by explicit cache clearing/eviction.
   */
  private preserveFusedSnapshot(itemKey: string, identity: string) {
    const slots = this.cache[itemKey];
    const previous = slots?.FUSED;
    if (!previous?.refs.length || previous.identity !== identity) return;
    if (slots.FUSED_BEFORE_REFRESH?.identity === identity) return;
    slots.FUSED_BEFORE_REFRESH = {
      ...previous,
      refs: previous.refs
        .map(sanitizeRef)
        .filter((ref): ref is RefItem => !!ref),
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
    await this.ready;
    if (itemStateKey(item) !== expectedStateKey) return false;
    const cleanPDF = pdf.map(sanitizeRef).filter((r): r is RefItem => !!r);
    const cleanFused = fused.map(sanitizeRef).filter((r): r is RefItem => !!r);
    if (
      !cleanPDF.length ||
      !cleanFused.length ||
      this.continuationFlagsFor(cleanPDF).raw ||
      this.continuationFlagsFor(cleanFused).anchored
    )
      return false;
    const slots = (this.cache[itemCacheKey(item)] ??= Object.create(null));
    this.preserveFusedSnapshot(itemCacheKey(item), expectedStateKey);
    const pending = this.pendingPDFRepair(item, expectedStateKey);
    const t = Date.now();
    // No await here: readers must see either the old rejected pair or the new
    // pair. Disabled persistence only removes the invalid old slot on success.
    if (save.pdf) slots.PDF = { t, identity: expectedStateKey, refs: cleanPDF };
    else if (pending && slots.PDF?.identity === expectedStateKey)
      delete slots.PDF;
    if (save.fused)
      slots.FUSED = { t, identity: expectedStateKey, refs: cleanFused };
    else if (pending && slots.FUSED?.identity === expectedStateKey)
      delete slots.FUSED;
    this.evictIfNeeded();
    this.scheduleWrite();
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
    await this.ready;
    const entry = this.cache[itemCacheKey(item)]?.FUSED;
    if (
      itemStateKey(item) !== expectedStateKey ||
      entry?.identity !== expectedStateKey ||
      this.pendingPDFRepair(item, expectedStateKey)
    )
      return;
    entry.refs = refs.map(sanitizeRef).filter((r): r is RefItem => !!r);
    this.scheduleWrite();
  }

  async remove(item: Zotero.Item, slot?: string) {
    await this.ready;
    const itemKey = itemCacheKey(item);
    if (slot) {
      delete this.cache[itemKey]?.[slot];
    } else {
      delete this.cache[itemKey];
    }
    this.scheduleWrite();
  }

  async clearAll() {
    await this.ready;
    this.cache = Object.create(null);
    this.scheduleWrite();
  }

  /** cap the file: keep at most this many items (LRU by slot timestamp) */
  private static MAX_ITEMS = 400;

  private evictIfNeeded() {
    const keys = Object.keys(this.cache);
    if (keys.length <= RefStorage.MAX_ITEMS) return;
    const lastUsed = (k: string) =>
      Math.max(0, ...Object.values(this.cache[k]).map((s) => s.t || 0));
    keys
      .sort((a, b) => lastUsed(a) - lastUsed(b))
      .slice(0, keys.length - RefStorage.MAX_ITEMS)
      .forEach((k) => delete this.cache[k]);
  }

  private scheduleWrite() {
    // long debounce: every flush serializes the whole cache file, so
    // batch imports must coalesce into one write
    clearTimeout(this.writeTimer);
    this.writeTimer = setTimeout(() => {
      this.flush().catch((e) => ztoolkit.log("[storage] write failed", e));
    }, 1500);
  }

  async flush() {
    // never write before the initial load resolved — a flush racing the
    // load would persist an empty cache over the existing file
    await this.ready;
    if (!this.path || !this.writable) return;
    clearTimeout(this.writeTimer);
    this.writeTimer = undefined;
    const write = this.writing
      .catch(() => {})
      .then(() =>
        Zotero.File.putContentsAsync(
          this.path,
          JSON.stringify({ v: SCHEMA_VERSION, items: this.cache }),
        ),
      );
    this.writing = write;
    await write;
  }
}

export const refStorage = new RefStorage();
