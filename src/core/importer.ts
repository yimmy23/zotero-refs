import {
  hostIdentifiers,
  identifierKey,
  identifiersConflict,
  isChinese,
  isHttpUrl,
} from "./text";
import { libraryIndex, isRelated } from "./libmatch";
import type { Identifiers, RefItem } from "./types";
import { getString } from "../utils/locale";
import { resolveDOIByTitle, sources } from "../sources";
import { findInCNKI, importCNKIItem } from "../sources/cnki";
import { parseAuthorName } from "./authorNames";
import { itemStateKey } from "./storage";

/**
 * Import references into the library and manage bidirectional
 * related-item links.
 */

/** Where papers go, and the paper they are linked to. */
export interface ImportTarget {
  libraryID: number;
  /** Missing while following a paper that is not in the library itself. */
  host?: Zotero.Item;
}

export interface ImportOptions {
  /**
   * Undefined: a new item goes where the host is, and an item that is
   * already in the library keeps its filing.
   */
  collections?: number[];
  onStatus?: (message: string) => void;
  shouldContinue?: () => boolean;
  /** The user was already told that it is retracted and wants it anyway. */
  retractionAccepted?: boolean;
  /** One of a whole list: NCPSSD, which forbids reading in bulk, is left out. */
  bulk?: boolean;
  /** Someone tries again: CNKI is asked although it wanted a captcha. */
  again?: boolean;
}

/** What an import did, in enough detail to take it back. */
export interface ImportOutcome {
  item: Zotero.Item;
  /** False when an existing library item satisfied the import. */
  created: boolean;
  /** The collections it was put in. */
  filed: number[];
}

type Imported = Pick<ImportOutcome, "item" | "created">;
type PendingImport = {
  identifiers: Identifiers;
  keys: Set<string>;
  promise: Promise<Imported | null>;
};
// Public host methods present in Zotero 7–10, omitted by zotero-types 4.1.3.
type RelationIndexUpdate = (
  type: "item",
  id: number,
  predicate: string,
  object: string,
) => void;
type HostRelationIndex = {
  register: RelationIndexUpdate;
  unregister: RelationIndexUpdate;
};
const pendingImports = new Map<string, PendingImport>();
// Mutate the shared Zotero objects only once their write is ready to start.
// This also keeps rollback/reload ahead of another plugin write to an item.
let itemWrites: Promise<unknown> = Promise.resolve();
function writeItems<T>(run: () => Promise<T>): Promise<T> {
  const result = itemWrites.then(run);
  itemWrites = result.catch(() => {});
  return result;
}

function importKeys(ids: Identifiers, libraryID: number): string[] {
  return (["DOI", "arXiv", "PMID"] as const).flatMap((kind) => {
    const id = identifierKey(kind, ids[kind] || "");
    if (!id) return [];
    return [JSON.stringify([libraryID, kind, id])];
  });
}

/** Share only validated/printed identifiers, never a title search key. */
function shareImport(
  ids: Identifiers,
  libraryID: number,
  create: () => Promise<Imported | null>,
): Promise<Imported | null> {
  const keys = importKeys(ids, libraryID);
  const matches = [
    ...new Set(
      keys.flatMap((key) => {
        const pending = pendingImports.get(key);
        return pending ? [pending] : [];
      }),
    ),
  ];
  // Validate every matching task before publishing aliases. The DOI and PMID
  // may already point at conflicting tasks; selecting the first hides that.
  for (let i = 0; i < matches.length; i++) {
    if (
      identifiersConflict(ids, matches[i].identifiers) ||
      matches
        .slice(i + 1)
        .some((other) =>
          identifiersConflict(matches[i].identifiers, other.identifiers),
        )
    ) {
      return Promise.reject(
        new Error("Conflicting identifiers for pending import"),
      );
    }
  }
  if (matches.length) {
    const pending = matches[0];
    for (const alias of keys) {
      // A caller can corroborate an additional DOI/PMID/arXiv alias while
      // creation is pending. Make that alias visible to later entry points.
      if (!pendingImports.has(alias)) {
        pendingImports.set(alias, pending);
        pending.keys.add(alias);
      }
    }
    pending.identifiers = { ...pending.identifiers, ...ids };
    return pending.promise;
  }
  const pending: PendingImport = {
    identifiers: { ...ids },
    keys: new Set(keys),
    promise: Promise.resolve()
      .then(create)
      .finally(() => {
        for (const key of pending.keys) {
          if (pendingImports.get(key) === pending) pendingImports.delete(key);
        }
      }),
  };
  for (const key of keys) pendingImports.set(key, pending);
  return pending.promise;
}

/** Lets Zotero look the paper up, as its own "Add Item by Identifier" does. */
export async function createItemByIdentifier(
  identifiers: { DOI?: string; arXiv?: string; PMID?: string },
  collections: number[],
  libraryID: number = Zotero.Libraries.userLibraryID,
): Promise<Zotero.Item | null> {
  const search = new Zotero.Translate.Search();
  search.setIdentifier(identifiers as any);
  const able = await search.getTranslators();
  if (!able?.length) return null;
  search.setTranslator(able);
  const [found = null] =
    (await search.translate({
      libraryID,
      collections,
      saveAttachments: true,
    })) ?? [];
  return found;
}

/** create an item by directly filling fields from source metadata */
export async function createItemFromInfo(
  info: RefItem,
  collections: number[],
  libraryID?: number,
): Promise<Zotero.Item> {
  const item = new Zotero.Item((info.type as any) || "journalArticle");
  item.libraryID = libraryID ?? Zotero.Libraries.userLibraryID;
  if (info.title) item.setField("title", info.title);
  if (info.year) item.setField("date", String(info.year));
  if (info.publishDate) item.setField("date", String(info.publishDate));
  const typeID = item.itemTypeID;
  const validField = (field: string) => {
    try {
      return Zotero.ItemFields.isValidForType(
        Zotero.ItemFields.getID(field),
        typeID,
      );
    } catch {
      return false;
    }
  };
  // Chapters and conference papers keep the venue in their own field
  // (bookTitle, proceedingsTitle), which Zotero maps from this base field.
  const venueField =
    Zotero.ItemFields.getFieldIDFromTypeAndBase(typeID, "publicationTitle") ||
    (validField("publicationTitle") && "publicationTitle") ||
    // What a thesis has in its place.
    (validField("university") && "university");
  if (info.primaryVenue && venueField)
    item.setField(venueField as any, info.primaryVenue);
  for (const field of ["volume", "issue", "pages"] as const)
    if (info[field] && validField(field)) item.setField(field, info[field]);
  if (info.abstract) item.setField("abstractNote", info.abstract);
  if (isHttpUrl(info.url)) item.setField("url", info.url);
  const extraLines: string[] = [];
  if (info.identifiers.DOI) {
    // preprint / conferencePaper also carry DOI fields in Zotero 7+
    if (validField("DOI")) {
      item.setField("DOI", info.identifiers.DOI);
    } else {
      extraLines.push(`DOI: ${info.identifiers.DOI}`);
    }
  }
  // keep PMID / arXiv so the item can be re-matched by identifier later
  // (otherwise a second import creates a duplicate)
  if (info.identifiers.PMID) extraLines.push(`PMID: ${info.identifiers.PMID}`);
  if (info.identifiers.arXiv)
    extraLines.push(`arXiv: ${info.identifiers.arXiv}`);
  if (extraLines.length) {
    const extra = (item.getField("extra") as string) || "";
    item.setField("extra", [extra, ...extraLines].filter(Boolean).join("\n"));
  }
  const creators: any[] = [];
  for (const name of info.authors || []) {
    if (!name) continue;
    const parsed = parseAuthorName(name);
    if (parsed) creators.push({ creatorType: "author", ...parsed });
  }
  if (creators.length) item.setCreators(creators);
  for (const collectionID of collections) {
    item.addToCollection(collectionID);
  }
  await item.saveTx();
  return item;
}

/**
 * Full import pipeline for one paper:
 * local match -> CNKI (Chinese) -> identifier translate ->
 * DOI resolution by title / direct metadata creation (non-Chinese).
 */
export async function importPaper(
  { libraryID, host }: ImportTarget,
  ref: RefItem,
  options: ImportOptions = {},
): Promise<ImportOutcome | null> {
  const { collections, onStatus, shouldContinue = () => true } = options;
  if (
    ref.retracted &&
    !options.retractionAccepted &&
    !Services.prompt.confirm(
      Zotero.getMainWindow() as any,
      getString("retracted-badge"),
      getString("retracted-import-confirm"),
    )
  ) {
    return null;
  }
  const identity = host && itemStateKey(host);
  // The host's collections file only items this import creates. An item
  // already in the library keeps its filing unless collections were chosen.
  const explicit = collections !== undefined;
  const cols = [...(collections ?? host?.getCollections() ?? [])];
  const active = () =>
    shouldContinue() &&
    (!host || (!host.deleted && itemStateKey(host) === identity));
  if (!active()) return null;
  const hasIdentity = importKeys(ref.identifiers, libraryID).length > 0;
  const create = async () => {
    const outcome = await importReferenceItem(
      libraryID,
      ref,
      onStatus,
      hasIdentity,
      options,
    );
    // A translator can resolve before the add notification reaches us.
    if (outcome?.created) libraryIndex.updateItem(outcome.item.id);
    return outcome;
  };
  const outcome = hasIdentity
    ? await shareImport(ref.identifiers, libraryID, create)
    : await create();
  if (!outcome || !active()) return null;
  const { item, created } = outcome;
  const targetIdentity = itemStateKey(item);
  // Each subscriber keeps its own collection/cancellation intent. No caller's
  // collections are committed by the shared translator before it completes.
  return writeItems(async () => {
    if (!active()) return null;
    const current = Zotero.Items.get(item.id) as Zotero.Item | undefined;
    if (
      !current ||
      current.deleted ||
      current.libraryID !== libraryID ||
      !current.isRegularItem() ||
      // What this import created is there, whatever became of it since. Called
      // a failure, it would be created once more by the next try.
      (!created &&
        (itemStateKey(current) !== targetIdentity ||
          identifiersConflict(ref.identifiers, hostIdentifiers(current))))
    )
      return null;
    const existing = new Set(current.getCollections());
    const added =
      created || explicit ? cols.filter((id) => !existing.has(id)) : [];
    if (added.length) {
      for (const id of added) current.addToCollection(id);
      await current.saveTx();
    }
    return { item: current, created, filed: added };
  });
}

/** The same for a paper of the library, without how it came about. */
export async function importReference(
  host: Zotero.Item,
  ref: RefItem,
  collections?: number[],
  onStatus?: (message: string) => void,
  shouldContinue?: () => boolean,
): Promise<Zotero.Item | null> {
  const outcome = await importPaper({ libraryID: host.libraryID, host }, ref, {
    collections,
    onStatus,
    shouldContinue,
  });
  return outcome?.item ?? null;
}

async function importReferenceItem(
  libraryID: number,
  ref: RefItem,
  onStatus: ((msg: string) => void) | undefined,
  identityAlreadyShared: boolean,
  { bulk = false, again }: ImportOptions,
): Promise<Imported | null> {
  const cols: number[] = [];
  const created = (item: Zotero.Item | null | undefined) =>
    item ? { item, created: true } : null;

  // 1. already in library?
  let refItem: Zotero.Item | null | undefined = await libraryIndex.match(
    ref,
    libraryID,
  );
  if (refItem) return { item: refItem, created: false };

  const cited = { ...ref, title: ref.title || ref.text || "" };
  const chinese = isChinese(cited.title);
  // 2. Chinese reference -> CNKI: search, then import through Zotero's own
  //    CNKI web translator (full metadata). Else NCPSSD, which has volume and
  //    pages, and last what the result page of CNKI says.
  if (chinese) {
    onStatus?.(`CNKI: ${cited.title}`);
    const row = await findInCNKI(cited, {
      bulk,
      cachePolicy: again ? "refresh" : undefined,
    });
    refItem = row && (await importCNKIItem(row, libraryID, cols, bulk));
    if (refItem) return created(refItem);
    const info =
      (!bulk && (await sources.ncpssd.getInfoByReference!(cited))) ||
      (row && (await sources.cnki.getInfoByReference!(cited, { bulk })));
    if (info) {
      refItem = await createItemFromInfo(
        {
          ...ref,
          ...info,
          identifiers: { ...ref.identifiers, ...info.identifiers },
        },
        cols,
        libraryID,
      );
      return created(refItem);
    }
    // A miss there does not invalidate identifiers printed in the citation.
    // Keep the existing no-identifier path conservative: an unverified
    // Chinese citation should not become a metadata-only library item.
    if (
      !ref.identifiers.DOI &&
      !ref.identifiers.arXiv &&
      !ref.identifiers.PMID
    ) {
      return null;
    }
  }

  // 3. identifiers -> Zotero translators
  let ids: { DOI?: string; arXiv?: string; PMID?: string } = {};
  if (ref.identifiers.DOI) ids = { DOI: ref.identifiers.DOI };
  else if (ref.identifiers.arXiv) ids = { arXiv: ref.identifiers.arXiv };
  else if (ref.identifiers.PMID) ids = { PMID: ref.identifiers.PMID };
  if (!Object.keys(ids).length && ref.title) {
    onStatus?.(`${getString("importer-search-doi")}: ${ref.title}`);
    const DOI = await resolveDOIByTitle(ref);
    if (DOI) {
      ref.identifiers.DOI = DOI;
      ids = { DOI };
    }
  }
  const create = async (): Promise<Imported | null> => {
    if (Object.keys(ids).length) {
      // The resolver may finish after another entry point imported this DOI.
      const existing = await libraryIndex.match(
        { ...ref, identifiers: ids },
        libraryID,
      );
      if (existing) return { item: existing, created: false };
      onStatus?.(
        `${getString("importer-importing")}: ${Object.values(ids)[0]}`,
      );
      try {
        refItem = await createItemByIdentifier(ids, cols, libraryID);
      } catch (e) {
        ztoolkit.log("[importer] translate failed", e);
        refItem = null;
      }
      if (refItem) return created(refItem);
    }

    if (chinese) return null;

    // 4. last resort: create from whatever metadata we have
    if (ref.title && (ref.authors?.length || ref.year)) {
      onStatus?.(`${getString("importer-create")}: ${ref.title}`);
      refItem = await createItemFromInfo(ref, cols, libraryID);
      return created(refItem);
    }
    return null;
  };
  return Object.keys(ids).length && !identityAlreadyShared
    ? shareImport(ids, libraryID, create)
    : create();
}

export async function addRelation(
  item: Zotero.Item,
  refItem: Zotero.Item,
): Promise<void> {
  return changeRelation(item, refItem, true);
}

export async function removeRelation(
  item: Zotero.Item,
  refItem: Zotero.Item,
): Promise<void> {
  return changeRelation(item, refItem, false);
}

function changeRelation(
  item: Zotero.Item,
  refItem: Zotero.Item,
  add: boolean,
): Promise<void> {
  const itemIdentity = itemStateKey(item);
  const refIdentity = itemStateKey(refItem);
  return writeItems(async () => {
    if (item.id === refItem.id) return;
    const originals = new Map<
      Zotero.Item,
      ReturnType<Zotero.Item["getRelations"]>
    >();
    const changed = new Map<
      Zotero.Item,
      ReturnType<Zotero.Item["getRelations"]>
    >();
    try {
      await Zotero.DB.executeTransaction(async () => {
        if (
          item.deleted ||
          refItem.deleted ||
          item.libraryID !== refItem.libraryID ||
          itemStateKey(item) !== itemIdentity ||
          itemStateKey(refItem) !== refIdentity
        ) {
          throw new Error(
            "Related items must retain their identities in the same library",
          );
        }
        for (const target of [item, refItem]) {
          const relations = target.getRelations();
          originals.set(target, {
            ...relations,
            ...Object.fromEntries(
              Object.entries(relations).map(([key, values]) => [
                key,
                Array.isArray(values) ? [...values] : values,
              ]),
            ),
          });
        }
        if (add) {
          item.addRelatedItem(refItem);
          refItem.addRelatedItem(item);
        } else {
          await item.removeRelatedItem(refItem);
          await refItem.removeRelatedItem(item);
        }
        for (const target of [item, refItem])
          changed.set(target, target.getRelations());
        // saveTx starts a NEW transaction and waits for the outer one. Host
        // save() participates in the existing transaction instead.
        await item.save();
        await refItem.save();
      });
    } catch (error) {
      // A successful first save has already cleared that object's change
      // tracking. Reload after DB rollback, then preserve any original
      // unsaved relation edits rather than erasing unrelated user intent.
      for (const [target, relations] of originals) {
        try {
          const attempted = changed.get(target) || target.getRelations();
          await target.reload(["relations"], true);
          const persisted = target.getRelations();
          const relationIndex = (
            Zotero as unknown as { Relations: HostRelationIndex }
          ).Relations;
          // save() calls DataObject._postSave even inside an outer transaction,
          // updating Zotero.Relations before SQL commit. reload() does not undo
          // that reverse index. Reconcile only this subject's affected pairs
          // against the rolled-back database, not its possibly unsaved edits.
          for (const snapshot of [relations, attempted, persisted]) {
            for (const [predicate, values] of Object.entries(snapshot)) {
              for (const value of Array.isArray(values) ? values : [values])
                relationIndex.unregister("item", target.id, predicate, value);
            }
          }
          for (const [predicate, values] of Object.entries(persisted)) {
            for (const value of Array.isArray(values) ? values : [values])
              relationIndex.register("item", target.id, predicate, value);
          }
          target.setRelations(relations);
        } catch (reloadError) {
          ztoolkit.log(
            "[importer] relation rollback reload failed",
            reloadError,
          );
        }
      }
      throw error;
    }
  });
}

/** One paper of a batch that is in the library now. */
export interface Added extends ImportOutcome {
  ref: RefItem;
  /** The link to the host is new. */
  linked: boolean;
}

export interface BatchResult {
  added: Added[];
  failed: RefItem[];
  /** Not tried any more. */
  left: RefItem[];
}

/**
 * Import papers one after another and link them to the host.
 * `shouldStop` ends the batch between two papers: the one in progress is
 * finished and counted, so it never stays in the library unlinked and
 * unreported. `canFinish` turning false abandons that one as well.
 */
export async function importPapers(
  target: ImportTarget,
  refs: readonly RefItem[],
  options: Pick<
    ImportOptions,
    "collections" | "retractionAccepted" | "bulk" | "again"
  > & {
    /** Before each paper, and once more at the end. */
    onProgress?: (done: number) => void;
    shouldStop?: () => boolean;
    canFinish?: () => boolean;
  } = {},
): Promise<BatchResult> {
  const { onProgress, shouldStop, canFinish, ...rest } = options;
  const { host } = target;
  const identity = host && itemStateKey(host);
  const abandoned = () =>
    canFinish?.() === false ||
    (!!host && (host.deleted || itemStateKey(host) !== identity));
  const result: BatchResult = { added: [], failed: [], left: [] };
  for (const [done, ref] of refs.entries()) {
    if (shouldStop?.() || abandoned()) {
      result.left = refs.slice(done);
      return result;
    }
    onProgress?.(done);
    try {
      const outcome = await importPaper(target, ref, {
        bulk: refs.length > 1,
        ...rest,
        shouldContinue: () => !abandoned(),
      });
      // A translator may finish after the host record was edited into
      // another paper. Keep its newly created library item,
      // but never attach the old bibliography to the changed host.
      if (abandoned()) {
        result.left = refs.slice(done);
        return result;
      }
      if (!outcome) {
        result.failed.push(ref);
        continue;
      }
      const linked = !!host && !isRelated(host, outcome.item);
      if (linked) await addRelation(host, outcome.item);
      ref.libItemID = outcome.item.id;
      result.added.push({ ...outcome, ref, linked });
    } catch (error) {
      ztoolkit.log("[importer] could not import", ref.title || ref.text, error);
      result.failed.push(ref);
    }
  }
  onProgress?.(refs.length);
  return result;
}

/** Take back what a batch did: links, filing, and the items it created. */
export async function undoImport(
  { host }: ImportTarget,
  added: readonly Added[],
): Promise<void> {
  const created: number[] = [];
  for (const { item, linked, filed, ...outcome } of added) {
    if (item.deleted) continue;
    if (host && linked && !host.deleted && isRelated(host, item))
      await removeRelation(host, item);
    if (outcome.created) created.push(item.id);
    else if (filed.length)
      await writeItems(async () => {
        for (const id of filed) item.removeFromCollection(id);
        await item.saveTx();
      });
  }
  // Into the trash, where everything can still be found.
  if (created.length) await Zotero.Items.trashTx(created);
}

/** A batch for a paper of the library, reported line by line. */
export async function importAll(
  hostItem: Zotero.Item,
  refs: RefItem[],
  collections: number[] | undefined,
  onProgress: (
    done: number,
    total: number,
    msg: string,
    failed?: string,
  ) => void,
  shouldStop?: () => boolean,
  canFinish?: () => boolean,
): Promise<{ ok: number; fail: number; stopped: number }> {
  let ok = 0;
  let fail = 0;
  const identity = itemStateKey(hostItem);
  for (const [index, ref] of refs.entries()) {
    const label = ref.title || ref.text || `#${index + 1}`;
    const { added, left } = await importPapers(
      { libraryID: hostItem.libraryID, host: hostItem },
      [ref],
      {
        collections,
        bulk: true,
        shouldStop,
        canFinish: () =>
          canFinish?.() !== false && itemStateKey(hostItem) === identity,
      },
    );
    if (left.length) return { ok, fail, stopped: refs.length - index };
    if (added.length) ok++;
    else fail++;
    onProgress(
      index + 1,
      refs.length,
      `${added.length ? "✓" : "✗"} ${label}`,
      added.length ? undefined : label,
    );
  }
  return { ok, fail, stopped: 0 };
}
