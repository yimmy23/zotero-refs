import { config } from "../../package.json";
import { itemCacheKey, itemStateKey, refStorage } from "../core/storage";
import { itemAuthors } from "../core/subject";
import { hostIdentifiers } from "../core/text";
import type { RefItem } from "../core/types";
import { keysOf, workOf } from "../core/workKeys";
import type { Work } from "../core/workKeys";
import { clearTimeout, setTimeout } from "../utils/window";
import { knownReferences, onReferences } from "./references";

/**
 * Which papers of the library cite which works, as far as their reference
 * lists have been read. It is made from the saved lists, so it can be thrown
 * away at any time. Nobody is asked and no PDF is read for it, and it isn't
 * there before someone wants to know.
 *
 * A work is held under every name it has. The names are numbers here: a
 * library with thousands of lists has hundreds of thousands of them.
 */
interface Citing {
  id: number;
  libraryID: number;
  /** The paper as it was when its list was read (itemStateKey). */
  identity: string;
  names: number[];
  /** The list on disk this was made from: when that was written. */
  saved?: number;
}

const VERSION = 1;
/** Written again at most this often. */
const PAUSE = 60_000;

const papers = new Map<string, Citing>();
const keyOfItem = new Map<number, string>();
/** name → the item or the items whose lists have it */
const citing = new Map<number, number | number[]>();
const listeners = new Set<() => void>();

/**
 * Each library is gone through when someone asks about it. Zotero loads a
 * group only when it is opened, and then it can be a long while after the
 * first question about another library.
 */
interface Library {
  known: Promise<void>;
  ready: boolean;
}
const libraries = new Map<number, Library>();
type Saved = Record<string, [saved: number, identity: string, number[]]>;
/** What was known when Zotero was last closed. */
let before: Promise<Saved> | undefined;
let stale = false;
let timer: number | undefined;
let stop: (() => void) | undefined;

// ---------- names ----------

/** A text as a number of 53 bits, which is enough to tell them apart. */
function numbered(text: string): number {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let at = 0; at < text.length; at++) {
    const code = text.charCodeAt(at);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a =
    Math.imul(a ^ (a >>> 16), 2246822507) ^
    Math.imul(b ^ (b >>> 13), 3266489909);
  b =
    Math.imul(b ^ (b >>> 16), 2246822507) ^
    Math.imul(a ^ (a >>> 13), 3266489909);
  return 4294967296 * (2097151 & b) + (a >>> 0);
}

/**
 * What a list says about a work. Where it gives a DOI, the title is marked:
 * a preprint and its paper have one title and two DOIs, and they are two
 * publications.
 */
function namesIn(libraryID: number, work: Work): number[] {
  const keys = keysOf(work);
  const known = keys[0]?.startsWith("doi:") ? "+" : "";
  return keys.map((key) =>
    numbered(`${libraryID} ${key.startsWith("title:") ? known : ""}${key}`),
  );
}

/** What to look for. In print and online can be a year apart. */
function namesFor(libraryID: number, work: Work): number[] {
  const keys = keysOf(work);
  const marks = keys[0]?.startsWith("doi:") ? [""] : ["", "+"];
  return keys
    .flatMap((key) => {
      const [, year, rest] = key.match(/^title:(\d+)(:.*)$/) ?? [];
      if (!year) return [key];
      return [-1, 0, 1].flatMap((more) =>
        marks.map((mark) => `${mark}title:${Number(year) + more}${rest}`),
      );
    })
    .map((key) => numbered(`${libraryID} ${key}`));
}

// ---------- the index ----------

function take(key: string) {
  const paper = papers.get(key);
  if (!paper) return;
  papers.delete(key);
  keyOfItem.delete(paper.id);
  for (const name of paper.names) {
    const known = citing.get(name);
    if (known === paper.id) citing.delete(name);
    else if (Array.isArray(known)) {
      const left = known.filter((id) => id !== paper.id);
      if (left.length) citing.set(name, left.length > 1 ? left : left[0]);
      else citing.delete(name);
    }
  }
}

function put(key: string, paper: Citing) {
  take(key);
  papers.set(key, paper);
  keyOfItem.set(paper.id, key);
  for (const name of paper.names) {
    const known = citing.get(name);
    if (known === undefined) citing.set(name, paper.id);
    else if (Array.isArray(known)) known.push(paper.id);
    else citing.set(name, [known, paper.id]);
  }
}

async function readPaper(item: Zotero.Item, saved?: number) {
  const key = itemCacheKey(item);
  const identity = itemStateKey(item);
  const known = await knownReferences(item);
  if (itemStateKey(item) !== identity) return;
  if (!known?.refs.length) return take(key);
  const { id, libraryID } = item;
  const names = known.refs.flatMap((ref) => namesIn(libraryID, workOf(ref)));
  put(key, { id, libraryID, identity, names: [...new Set(names)], saved });
}

/** Let Zotero do its own work every few milliseconds. */
function breather() {
  let since = Date.now();
  return async () => {
    if (Date.now() - since < 8) return;
    await Zotero.Promise.delay(4);
    since = Date.now();
  };
}

const pathOfIndex = () =>
  PathUtils.join(
    Zotero.DataDirectory.dir,
    `${config.addonRef}-cache`,
    "citing.json",
  );

const readIndex = (): Promise<Saved> =>
  IOUtils.readUTF8(pathOfIndex(), { decompress: true })
    .then(JSON.parse)
    .then(
      (file) => (file?.v === VERSION && file.papers) || {},
      () => ({}),
    );

const libraryOf = (key: string) => Number(key.split("/")[0]);

async function build(libraryID: number, state: Library) {
  const alive = () => addon.data.alive && libraries.get(libraryID) === state;
  const rest = breather();
  const library = Zotero.Libraries.get(libraryID);
  if (!library) return;
  // Its items can't be asked for before. This loads them, if need be.
  await library.waitForDataLoad("item");
  const saves = await before!;
  for (const key of await refStorage.keys()) {
    await rest();
    if (!alive()) return;
    // Its list was read while this was going on.
    if (libraryOf(key) !== libraryID || papers.has(key)) continue;
    try {
      const item = Zotero.Items.getByLibraryAndKey(
        libraryID,
        key.split("/")[1],
      );
      if (!item || item.deleted) continue;
      const saved = await refStorage.writtenAt(key);
      const [time, identity, names] = saves[key] ?? [];
      if (
        saved !== undefined &&
        time === saved &&
        Array.isArray(names) &&
        identity === itemStateKey(item)
      )
        put(key, { id: item.id, libraryID, identity, names, saved });
      else {
        await readPaper(item, saved);
        stale = true;
      }
    } catch (error) {
      ztoolkit.log(`[citedWithin] ${key} is left out`, error);
    }
  }
  if (!alive()) return;
  state.ready = true;
  if (stale) later();
}

/** Everything that was read before in this library is in it once it is done. */
export function citationsKnown(libraryID: number): Promise<void> {
  if (!addon.data.alive) return Promise.resolve();
  stop ??= onReferences((item) => void renew(item));
  before ??= readIndex();
  let state = libraries.get(libraryID);
  if (!state) {
    state = { ready: false, known: Promise.resolve() };
    libraries.set(libraryID, state);
    state.known = build(libraryID, state).catch((error) => {
      ztoolkit.log("[citedWithin] the lists could not be gone through", error);
    });
  }
  return state.known;
}

const isReady = (libraryID: number) => libraries.get(libraryID)?.ready === true;

async function renew(item: Zotero.Item) {
  try {
    await readPaper(item);
  } catch (error) {
    ztoolkit.log("[citedWithin] a list could not be taken in", error);
  }
  stale = true;
  later();
  if (isReady(item.libraryID))
    for (const listener of [...listeners]) listener();
}

/** Hear that the numbers may be different now. */
export function onCitedWithin(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

// ---------- questions ----------

/** The papers whose lists have this work. Empty until everything is known. */
function citersOf(work: Work, libraryID: number): Set<number> {
  const found = new Set<number>();
  if (!isReady(libraryID)) return found;
  for (const name of namesFor(libraryID, work)) {
    const known = citing.get(name);
    if (known === undefined) continue;
    for (const id of Array.isArray(known) ? known : [known]) found.add(id);
  }
  return found;
}

/** An item as a work that others may cite. */
export function itemWork(item: Zotero.Item): Work {
  const { DOI, PMID, arXiv } = hostIdentifiers(item);
  return {
    doi: DOI,
    pmid: PMID,
    arxiv: arXiv,
    title: item.getField("title") as string,
    authors: itemAuthors(item),
    year: item.getField("year") as string,
  };
}

/** The papers of its library that cite an item, as far as they were read. */
export function citingItems(item: Zotero.Item): number[] {
  const found = citersOf(itemWork(item), item.libraryID);
  found.delete(item.id);
  return [...found];
}

/** The papers of a library that cite an entry, as far as they were read. */
export const citingPapers = (ref: RefItem, libraryID: number): number[] => [
  ...citersOf(workOf(ref), libraryID),
];

/** The entry of a list that is this item, by the first of its keys. */
export function entryFor(
  item: Zotero.Item,
  refs: readonly RefItem[],
): string | undefined {
  const { libraryID } = item;
  const wanted = new Set(namesFor(libraryID, itemWork(item)));
  const ref = refs.find((one) =>
    namesIn(libraryID, workOf(one)).some((name) => wanted.has(name)),
  );
  return ref && keysOf(workOf(ref))[0];
}

/** How many papers of a library have this entry in their lists. */
export const citedWithin = (ref: RefItem, libraryID: number) =>
  citersOf(workOf(ref), libraryID).size;

/** How many papers of a library have a list that was read. */
export function papersRead(libraryID: number): number {
  let count = 0;
  for (const paper of papers.values())
    if (paper.libraryID === libraryID) count++;
  return count;
}

// ---------- changes in the library ----------

/** An item can be edited into another paper, and then its list is void. */
export function itemsEdited(ids: readonly number[]) {
  for (const id of ids) {
    const key = keyOfItem.get(id);
    const item = key && Zotero.Items.get(id);
    if (item && papers.get(key)!.identity !== itemStateKey(item))
      void renew(item);
  }
}

export function itemsGone(ids: ReadonlySet<number>) {
  for (const id of ids) {
    const key = keyOfItem.get(id);
    if (key) take(key);
  }
}

// ---------- on disk, so that the next start is quick ----------

function later() {
  if (addon.data.alive) timer ??= setTimeout(() => void write(), PAUSE);
}

async function write() {
  clearTimeout(timer);
  timer = undefined;
  if (!stale || !before) return;
  stale = false;
  const file: Record<string, unknown> = {};
  // Libraries that nobody asked about keep what was known of them.
  for (const [key, known] of Object.entries(await before))
    if (!isReady(libraryOf(key)) && Zotero.Libraries.get(libraryOf(key)))
      file[key] = known;
  for (const [key, paper] of papers) {
    paper.saved ??= await refStorage.writtenAt(key);
    if (paper.saved !== undefined)
      file[key] = [paper.saved, paper.identity, paper.names];
  }
  const path = pathOfIndex();
  try {
    await IOUtils.writeUTF8(
      path,
      JSON.stringify({ v: VERSION, papers: file }),
      { compress: true, tmpPath: `${path}.tmp` },
    );
  } catch (error) {
    ztoolkit.log("[citedWithin] it can't be saved", error);
  }
}

/** Call it after the lists were written. */
export async function closeCitedWithin() {
  stop?.();
  await write();
  clearTimeout(timer);
  timer = stop = before = undefined;
  stale = false;
  libraries.clear();
  papers.clear();
  keyOfItem.clear();
  citing.clear();
  listeners.clear();
}
