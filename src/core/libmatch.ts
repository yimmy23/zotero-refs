import {
  hostIdentifiers,
  identifierKey,
  identifiersConflict,
  isHan,
  normalizeTitle,
} from "./text";
import type { RefItem } from "./types";
import { authorKey, nameKey } from "./workKeys";

/**
 * Fast in-library matching of references.
 *
 * One pass over the library builds DOI / arXiv / PMID / normalized-title
 * maps, then identifiers and exact-title candidate lookup take O(1).
 * Ambiguous titles are filtered by year and identifiers before selection.
 * Item notifier events update the
 * index incrementally (a full rebuild only happens on the initial build
 * or on library switch), so batch imports stay O(1) per item.
 */
class LibraryIndex {
  private byDOI = new Map<string, number>();
  private byArXiv = new Map<string, number>();
  private byPMID = new Map<string, number>();
  /**
   * normalized title -> all itemID/year candidates (0 = unknown year);
   * item IDs preserve duplicate titles without accumulating duplicate rows.
   */
  private byTitle = new Map<string, Map<number, number>>();
  /**
   * The same buckets of long titles by how they begin, for the prefix
   * fallback: two titles of which one continues the other begin alike.
   */
  private byStart = new Map<string, Map<string, Map<number, number>>>();
  /** the abbreviations of journals that the library knows, by name */
  private abbreviations = new Map<string, string>();
  private indexedFields = new Map<number, string>();
  private matching: Promise<unknown> = Promise.resolve();
  private dirty = true;
  private building: Promise<void> | null = null;
  private notifierID?: string;
  private libraryID = 1;

  /** most candidates the prefix fallback is willing to look at per ref */
  private static MAX_SCAN = 5000;
  /** shorter titles say too little to be continued by another one */
  private static START = 25;

  register() {
    this.notifierID = Zotero.Notifier.registerObserver(
      {
        notify: (event: string, type: string, ids: Array<string | number>) => {
          if (type !== "item") return;
          if (this.dirty || this.building) {
            // index not built yet — nothing to patch
            this.dirty = true;
            return;
          }
          if (event === "add" || event === "modify") {
            for (const id of ids) this.updateItem(Number(id));
          } else if (event === "delete" || event === "trash") {
            // removals are rare interactively; a lazy rebuild is fine and
            // avoids reverse-map bookkeeping
            this.dirty = true;
          }
        },
      },
      ["item"],
      "refs-libindex",
    );
  }

  unregister() {
    if (this.notifierID) Zotero.Notifier.unregisterObserver(this.notifierID);
  }

  invalidate() {
    this.dirty = true;
  }

  /** Safe for both notification and immediate post-import updates. */
  updateItem(id: number) {
    if (this.dirty) return;
    if (this.building) return this.invalidate();
    try {
      const item = Zotero.Items.get(id);
      if (!item) return this.invalidate();
      if (item.libraryID !== this.libraryID) return;
      if (this.indexedFields.has(id)) {
        // Changed fields could leave obsolete keys. Relations and collection
        // changes alone do not require rebuilding the whole library.
        if (this.indexedFields.get(id) !== this.fingerprint(item))
          this.invalidate();
      } else {
        this.indexItem(item);
      }
    } catch {
      this.invalidate();
    }
  }

  private async ensure(libraryID: number) {
    // loop: an in-flight build may be for another library, or a notifier
    // may re-dirty the index while a build is running
    for (;;) {
      if (this.building) {
        await this.building;
        continue;
      }
      if (!this.dirty && this.libraryID === libraryID) return;
      this.building = this.build(libraryID)
        .catch((error) => {
          this.dirty = true;
          throw error;
        })
        .finally(() => {
          this.building = null;
        });
      await this.building;
    }
  }

  /** add one item's identifiers/title to the maps */
  private indexItem(item: Zotero.Item) {
    if (!item.isRegularItem() || item.deleted) return;
    const fingerprint = this.fingerprint(item);
    const id = item.id;
    const { DOI, arXiv, PMID } = hostIdentifiers(item);
    if (DOI) this.byDOI.set(identifierKey("DOI", DOI), id);
    if (arXiv) this.byArXiv.set(identifierKey("arXiv", arXiv), id);
    if (PMID) this.byPMID.set(identifierKey("PMID", PMID), id);
    const short = String(item.getField("journalAbbreviation") || "").trim();
    const journal = String(item.getField("publicationTitle") || "");
    if (short && journal)
      this.abbreviations.set(normalizeTitle(journal), short);
    const title = normalizeTitle(item.getField("title") as string);
    if (title.length >= 6) {
      const year =
        Number(String(item.getField("date") || "").match(/\d{4}/)?.[0]) || 0;
      const candidates = this.byTitle.get(title) || new Map<number, number>();
      candidates.set(id, year);
      this.byTitle.set(title, candidates);
      if (title.length >= LibraryIndex.START) {
        const start = title.slice(0, LibraryIndex.START);
        const alike = this.byStart.get(start) || new Map();
        alike.set(title, candidates);
        this.byStart.set(start, alike);
      }
    }
    this.indexedFields.set(id, fingerprint);
  }

  private fingerprint(item: Zotero.Item): string {
    return JSON.stringify([
      item.isRegularItem(),
      item.deleted,
      ...["DOI", "extra", "url", "title", "date"].map((field) =>
        item.getField(field as any),
      ),
    ]);
  }

  private async build(libraryID: number) {
    const t0 = Date.now();
    this.libraryID = libraryID;
    this.byDOI.clear();
    this.byArXiv.clear();
    this.byPMID.clear();
    this.byTitle.clear();
    this.abbreviations.clear();
    this.byStart.clear();
    this.indexedFields.clear();
    // clear dirty BEFORE the pass so a notifier arriving mid-build
    // re-dirties and triggers another pass in ensure()
    this.dirty = false;
    const items = await Zotero.Items.getAll(libraryID, false, false);
    // chunked: a big library is indexed in slices with the event loop
    // released in between, so the first match() after startup does not
    // freeze the UI (and stutter whatever is animating) for hundreds of ms
    const CHUNK = 400;
    for (let i = 0; i < items.length; i += CHUNK) {
      const end = Math.min(i + CHUNK, items.length);
      for (let j = i; j < end; j++) {
        try {
          this.indexItem(items[j] as Zotero.Item);
        } catch {
          // getField throws UnloadedDataException on items whose data is
          // not loaded yet — skip those, the notifier patches them later
        }
      }
      if (end < items.length) await Zotero.Promise.delay(0);
    }
    ztoolkit.log(
      `[libmatch] indexed ${items.length} items in ${Date.now() - t0}ms`,
    );
  }

  /** How another paper of the library abbreviates this journal. */
  abbreviationOf(journal: string): string | undefined {
    return this.abbreviations.get(normalizeTitle(journal));
  }

  /**
   * Find the local item for a reference. Returns undefined when not found.
   */
  async match(
    ref: RefItem,
    libraryID?: number,
  ): Promise<Zotero.Item | undefined> {
    if (ref.source === "zotero" && ref.libItemID) {
      // It was taken from the library, so there is nothing to look for.
      const own = Zotero.Items.get(ref.libItemID) as Zotero.Item | false;
      const lib = libraryID ?? Zotero.Libraries.userLibraryID;
      return own && own.libraryID === lib && !own.deleted ? own : undefined;
    }
    // The maps hold one library at a time. Serialize lookup+build so two
    // windows using different libraries cannot read each other's maps.
    const result = this.matching.then(() => this.matchIndexed(ref, libraryID));
    this.matching = result.catch(() => {});
    return result;
  }

  private async matchIndexed(
    ref: RefItem,
    libraryID?: number,
  ): Promise<Zotero.Item | undefined> {
    const lib = libraryID ?? Zotero.Libraries.userLibraryID;
    await this.ensure(lib);
    let id: number | undefined;
    if (ref.identifiers.DOI) {
      id = this.byDOI.get(identifierKey("DOI", ref.identifiers.DOI));
    }
    if (!id && ref.identifiers.arXiv) {
      id = this.byArXiv.get(identifierKey("arXiv", ref.identifiers.arXiv));
    }
    if (!id && ref.identifiers.PMID) {
      id = this.byPMID.get(identifierKey("PMID", ref.identifiers.PMID));
    }
    if (!id) {
      const title = normalizeTitle(ref.title || ref.text);
      const refYear = Number(ref.year) || 0;
      const refAuthor = authorKey(ref.authors?.[0]);
      const accepts = (
        candidateID: number,
        itemYear: number,
        prefix = false,
      ) => {
        if (prefix && (!refYear || !itemYear)) return false;
        // Online and in print can be a year apart (kit/names).
        const apart = refYear && itemYear ? Math.abs(refYear - itemYear) : 0;
        if (apart > (prefix || title.length < LibraryIndex.START ? 0 : 1))
          return false;
        try {
          const candidate = Zotero.Items.get(candidateID) as
            Zotero.Item | undefined;
          const creator = candidate
            ?.getCreatorsJSON?.()
            .find((creator) => creator.creatorType === "author");
          const { lastName = "", firstName = "", name } = creator ?? {};
          const itemAuthors = [nameKey(lastName || name)];
          // A Chinese name can be kept in two parts.
          if (isHan(lastName)) itemAuthors.push(nameKey(lastName + firstName));
          return (
            !!candidate &&
            candidate.libraryID === lib &&
            !candidate.deleted &&
            !(
              refAuthor &&
              itemAuthors[0] &&
              !itemAuthors.includes(refAuthor)
            ) &&
            !identifiersConflict(ref.identifiers, hostIdentifiers(candidate))
          );
        } catch {
          this.dirty = true;
          return false;
        }
      };
      if (title.length >= 6) {
        for (const [candidateID, year] of this.byTitle.get(title) || []) {
          if (!accepts(candidateID, year)) continue;
          if (id !== undefined) return undefined; // More than one exact candidate.
          id = candidateID;
        }
        // Prefix-only fallback for subtitle truncation ("Title" vs
        // "Title: subtitle"). Mid-string containment is forbidden: a
        // library item "Small-cell lung cancer" must never match a ref
        // titled "… in patients with non-small-cell lung cancer".
        if (!id && title.length >= LibraryIndex.START) {
          let ambiguous = false;
          let scanned = 0;
          const alike = this.byStart.get(title.slice(0, LibraryIndex.START));
          for (const [t, candidates] of alike || []) {
            if (t.length === title.length) continue; // = handled by map
            const [short, long] =
              t.length < title.length ? [t, title] : [title, t];
            if (!long.startsWith(short)) continue;
            for (const [tid, itemYear] of candidates) {
              // A single shared-title bucket may contain many items too.
              // Never accept a candidate from an incompletely scanned set.
              if (++scanned > LibraryIndex.MAX_SCAN) return undefined;
              if (!accepts(tid, itemYear, true)) continue;
              if (id !== undefined && id !== tid) {
                ambiguous = true;
                break;
              }
              id = tid;
            }
            if (ambiguous) break;
          }
          if (ambiguous) id = undefined;
        }
      }
    }
    if (!id) return undefined;
    let item: Zotero.Item | undefined;
    let itemIds;
    try {
      item = (Zotero.Items.get(id) || undefined) as Zotero.Item | undefined;
      itemIds = item ? hostIdentifiers(item) : undefined;
    } catch {
      this.dirty = true;
      return undefined;
    }
    if (item) {
      if (item.libraryID !== lib || item.deleted) return undefined;
      if (identifiersConflict(ref.identifiers, itemIds!)) return undefined;
      ref.libItemID = id;
      // backfill identifiers from the local item
      const doi = itemIds?.DOI;
      if (doi && !ref.identifiers.DOI) ref.identifiers.DOI = doi;
    }
    return item;
  }
}

export const libraryIndex = new LibraryIndex();

/** Is refItem already a "related item" of item? */
export function isRelated(item: Zotero.Item, refItem?: Zotero.Item): boolean {
  if (!item || !refItem) return false;
  return (
    item.relatedItems.includes(refItem.key) &&
    refItem.relatedItems.includes(item.key)
  );
}
