import { withoutOthers } from "./core/authorNames";
import { libraryIndex } from "./core/libmatch";
import { cleanText } from "./core/text";
import type { RefItem } from "./core/types";
import { identify, keysOf, yearOf } from "./core/workKeys";
import type { Work } from "./core/workKeys";
import {
  citationsKnown,
  citingItems,
  entryFor,
  papersRead,
} from "./model/citedWithin";
import {
  knownReferences,
  onReferences,
  readReferences,
  sourcesOf,
} from "./model/references";
import type { KnownList } from "./model/references";
import { showPaper } from "./ui/pane";
import { describePage } from "./ui/trailPage";
import { numberOf, titleOf } from "./ui/paperText";
import { setTimeout } from "./utils/window";

/**
 * `Zotero.Refs.api`: the reference lists that Refs has read, for other
 * plugins. docs/api.md describes it to them, so the two change together.
 * What is there keeps its name and its meaning; what is added raises the
 * version. Nothing throws, and everything that is handed out is a plain copy.
 */
export interface RefsAPI {
  readonly version: 2;
  /** What Refs has already. Asks nobody and reads no PDF. */
  savedReferences(itemIDs: number[]): Promise<Array<List | null>>;
  /** Reads papers that have no list yet: only when the user asked for it. */
  readReferences(
    itemIDs: number[],
    options?: ReadOptions,
  ): Promise<Array<List | null>>;
  /** The names of a work that was found elsewhere, as entries have them. */
  keysOf(work: Work): string[];
  /**
   * How many papers of its own library cite each of these items, as far as
   * their lists have been read. Null where no list of that library was read.
   */
  citedWithin(itemIDs: number[]): Promise<Array<number | null>>;
  /** Which papers those are, and under which key their lists have the item. */
  citingItems(itemID: number): Promise<Citing[]>;
  /** How many papers of a library have a list, and how many there are. */
  coverage(libraryID: number): Promise<{ read: number; papers: number }>;
  /** Turns to a list of a paper in the side pane. False if it can't. */
  show(place: Place): Promise<boolean>;
  /** Pages that can be shown in a frame. docs/api.md has the messages. */
  pages(): Page[];
  /** Tells which papers have a different list now. Returns what stops it. */
  onChange(listener: (itemIDs: number[]) => void): () => void;
}

export interface ReadOptions {
  onProgress?(done: number, total: number): void;
  signal?: { readonly aborted: boolean } & Partial<
    Pick<AbortSignal, "addEventListener">
  >;
}

export interface Citing {
  itemID: number;
  /** For `show`, to turn to that entry. */
  entry: string;
}

export interface Place {
  itemID: number;
  list?: "references" | "citations" | "related";
  /** One of the keys of an entry, or several names of one work. */
  entry?: string | string[];
}

export interface Page {
  id: string;
  title: string;
  /** An SVG that takes its colour from `context-stroke`. */
  icon: string;
  url: string;
}

export interface List {
  /** When it was read, in ms. */
  at: number;
  complete: boolean;
  fromPDF: boolean;
  sources: string[];
  refs: Ref[];
}

export interface Ref {
  keys: string[];
  doi?: string;
  openAlex?: string;
  pmid?: string;
  arxiv?: string;
  itemID?: number;
  title?: string;
  authors: string[];
  moreAuthors?: true;
  year?: number;
  venue?: string;
  issn?: string;
  type?: string;
  inPDF: boolean;
  number?: number;
  /** From 1. */
  page?: number;
  text?: string;
  citedBy?: number;
  countedBy?: string;
  retracted?: true;
}

const VERSION = 2;

const isRunning = () => addon.data.alive;

// ---------- one paper ----------

/** An attachment, a note or an annotation stands for its paper. */
function paperOf(id: number): Zotero.Item | undefined {
  let item = Zotero.Items.get(id) || undefined;
  while (item && !item.isRegularItem()) item = item.parentItem || undefined;
  return item?.deleted ? undefined : item;
}

/** Without what is not known. */
const plain = <T extends object>(fields: T) =>
  Object.fromEntries(
    Object.entries(fields).filter(([, value]) => value !== undefined),
  ) as T;

function describe(ref: RefItem, index: number, itemID?: number): Ref {
  const { DOI, openAlex, PMID, arXiv } = ref.identifiers;
  const authors = ref.authors.map(withoutOthers);
  const fields = {
    ...identify({ doi: DOI, openAlex, pmid: PMID, arxiv: arXiv }),
    itemID,
    title: titleOf(ref),
    authors: authors.filter(Boolean),
    moreAuthors:
      ref.authorsTruncated ||
      authors.some((name, at) => name !== ref.authors[at])
        ? (true as const)
        : undefined,
    year: yearOf(ref.year),
    venue: ref.primaryVenue || undefined,
    issn: ref.issn || undefined,
    type: ref.type || undefined,
    inPDF: ref.page !== undefined,
    number: Number(numberOf(ref, index)) || undefined,
    page: ref.page === undefined ? undefined : ref.page + 1,
    text: cleanText(ref.text) || undefined,
    citedBy: ref.citationCount,
    countedBy:
      ref.citationCount === undefined
        ? undefined
        : (ref.countedBy ?? ref.source)?.toLowerCase(),
    retracted: ref.retracted ? (true as const) : undefined,
  };
  return plain({ keys: keysOf(fields), ...fields });
}

/** Let Zotero do its own work every few milliseconds. */
function breather(limit = 8) {
  let since = Date.now();
  return async () => {
    if (Date.now() - since < limit) return;
    await Zotero.Promise.delay(0);
    since = Date.now();
  };
}

async function describeList(
  { refs, readAt = 0, complete }: KnownList,
  libraryID: number,
  rest: () => Promise<void>,
): Promise<List> {
  const described: Ref[] = [];
  for (const [index, ref] of [...refs].entries()) {
    // The library adds a DOI it knows, and that is not for the list of Refs.
    const own = { ...ref, identifiers: { ...ref.identifiers } };
    const item = await libraryIndex.match(own, libraryID);
    described.push(describe(own, index, item?.id));
    await rest();
  }
  return {
    at: readAt,
    complete,
    fromPDF: described.some(({ inPDF }) => inPDF),
    sources: [...new Set(sourcesOf(refs).map((id) => id.toLowerCase()))],
    refs: described,
  };
}

// ---------- many papers ----------

type Papers = Array<Zotero.Item | undefined>;

const papersOf = (itemIDs: number[]): Papers =>
  [...itemIDs].map((id) => {
    try {
      return paperOf(id);
    } catch {
      return undefined;
    }
  });

async function savedLists(papers: Papers): Promise<Array<List | null>> {
  const lists: Array<List | null> = papers.map(() => null);
  const rest = breather();
  // Matching knows one library at a time and would start over with each other.
  const order = [...papers.entries()]
    .filter((entry): entry is [number, Zotero.Item] => !!entry[1])
    .sort(([, a], [, b]) => a.libraryID - b.libraryID);
  for (const [at, paper] of order) {
    if (!isRunning()) return papers.map(() => null);
    try {
      const known = await knownReferences(paper);
      if (known) lists[at] = await describeList(known, paper.libraryID, rest);
    } catch (error) {
      ztoolkit.log("[api] a saved list could not be handed out", error);
    }
    await rest();
  }
  return lists;
}

/** The sources spread their own requests; more at once would only wait. */
const AT_ONCE = 3;

/** If nobody answers for the first papers, the others aren't tried. */
const HOPELESS = 6;

const unreached = (): List => ({
  at: Date.now(),
  complete: false,
  fromPDF: false,
  sources: [],
  refs: [],
});

async function readLists(
  papers: Papers,
  { onProgress, signal }: ReadOptions,
): Promise<Array<List | null>> {
  const lists = await savedLists(papers);
  const waiting = [...papers.entries()].filter(
    (entry): entry is [number, Zotero.Item] => !!entry[1] && !lists[entry[0]],
  );
  const total = waiting.length;
  const stopped = () => !isRunning() || !!signal?.aborted;
  const rest = breather();
  let done = 0;
  let missed = 0;
  const work = async () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      const [at, paper] = next;
      if (stopped()) return;
      if (missed >= HOPELESS && missed === done) {
        lists[at] = unreached();
        continue;
      }
      try {
        const read = await readReferences(paper, stopped);
        if (stopped()) return;
        if (read === "offline") {
          missed++;
          lists[at] = unreached();
        } else if (read)
          lists[at] = await describeList(read, paper.libraryID, rest);
      } catch (error) {
        ztoolkit.log("[api] a list could not be read", error);
      }
      done++;
      onProgress?.(done, total);
    }
  };
  // A request that is under way can take its time to end.
  const aborted = new Promise<void>((resolve) =>
    signal?.addEventListener?.("abort", () => resolve(), { once: true }),
  );
  await Promise.race([
    Promise.all(Array.from({ length: AT_ONCE }, work)),
    aborted,
  ]);
  return [...lists];
}

// ---------- who cites whom in the library ----------

async function countCiting(papers: Papers): Promise<Array<number | null>> {
  for (const id of new Set(papers.map((paper) => paper?.libraryID)))
    if (id !== undefined) await citationsKnown(id);
  const rest = breather();
  const read = new Map<number, number>();
  const counts: Array<number | null> = [];
  for (const paper of papers) {
    let count: number | null = null;
    try {
      if (paper && isRunning()) {
        const { libraryID } = paper;
        if (!read.has(libraryID)) read.set(libraryID, papersRead(libraryID));
        if (read.get(libraryID)) count = citingItems(paper).length;
      }
    } catch (error) {
      ztoolkit.log("[api] a paper could not be counted", error);
    }
    counts.push(count);
    await rest();
  }
  return counts;
}

async function describeCiting(itemID: number): Promise<Citing[]> {
  const paper = papersOf([itemID])[0];
  if (paper) await citationsKnown(paper.libraryID);
  if (!paper || !isRunning()) return [];
  const found: Citing[] = [];
  for (const id of citingItems(paper)) {
    const item = paperOf(id);
    const list = item && (await knownReferences(item));
    const entry = list && entryFor(paper, list.refs);
    if (entry) found.push({ itemID: id, entry });
  }
  return found;
}

async function countPapers(libraryID: number) {
  await citationsKnown(libraryID);
  const count = await Zotero.DB.valueQueryAsync(
    `SELECT COUNT(*) FROM items WHERE libraryID = ?
     AND itemID NOT IN (SELECT itemID FROM deletedItems)
     AND itemID NOT IN (SELECT itemID FROM itemAttachments)
     AND itemID NOT IN (SELECT itemID FROM itemNotes)
     AND itemID NOT IN (SELECT itemID FROM itemAnnotations)`,
    [libraryID],
  );
  return { read: papersRead(libraryID), papers: Number(count) || 0 };
}

async function show({ itemID, list, entry }: Place): Promise<boolean> {
  const paper = papersOf([itemID])[0];
  const win = Zotero.getMainWindow();
  if (!paper || !win || !isRunning()) return false;
  return showPaper(win, paper, { list, entry });
}

/** What goes wrong here is no business of another plugin. */
const or = <T>(other: T, answer: Promise<T>): Promise<T> =>
  answer.catch((error) => {
    ztoolkit.log("[api] no answer", error);
    return other;
  });

// ---------- changes ----------

/** Lists are read, completed and counted in quick succession. */
const SETTLE = 300;

const listeners = new Set<(itemIDs: number[]) => void>();
const changed = new Set<number>();
let timer: number | undefined;

onReferences(({ id }) => {
  if (!listeners.size) return;
  changed.add(id);
  timer ??= setTimeout(() => {
    timer = undefined;
    const itemIDs = [...changed];
    changed.clear();
    for (const listener of [...listeners])
      try {
        listener([...itemIDs]);
      } catch (error) {
        // The plugin that wanted to know was unloaded without a word.
        if (Components.utils.isDeadWrapper(listener))
          listeners.delete(listener);
        else ztoolkit.log("[api] a listener failed", error);
      }
  }, SETTLE);
});

const api: RefsAPI = Object.freeze({
  version: VERSION,
  savedReferences: async (itemIDs: number[]) => savedLists(papersOf(itemIDs)),
  readReferences: async (itemIDs: number[], options: ReadOptions = {}) =>
    readLists(papersOf(itemIDs), options),
  citedWithin: (itemIDs: number[]) => {
    const papers = papersOf(itemIDs);
    return or(
      papers.map(() => null),
      countCiting(papers),
    );
  },
  citingItems: (itemID: number) => or([], describeCiting(itemID)),
  coverage: (libraryID: number) =>
    or({ read: 0, papers: 0 }, countPapers(libraryID)),
  show: (place: Place) => or(false, show(place)),
  pages() {
    try {
      return isRunning() ? [describePage()] : [];
    } catch {
      return [];
    }
  },
  keysOf(work: Work) {
    try {
      return keysOf(work);
    } catch {
      return [];
    }
  },
  onChange(listener: (itemIDs: number[]) => void) {
    if (isRunning()) listeners.add(listener);
    return () => void listeners.delete(listener);
  },
});

/** It is there for as long as Refs can answer. */
export function openAPI() {
  addon.api = api;
}

export function closeAPI() {
  delete addon.api;
  listeners.clear();
}
