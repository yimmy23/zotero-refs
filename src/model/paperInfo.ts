import {
  mergePopupMetadata,
  mergePopupSource,
  samePopupPaper,
} from "../core/popupMetadata";
import type { PopupCandidate, PopupMetadata } from "../core/popupMetadata";
import { itemAuthors } from "../core/subject";
import { hostIdentifiers } from "../core/text";
import type { RefItem } from "../core/types";
import { infoCandidates } from "../sources";
import { cachedAbstract, fetchAbstract } from "../sources/abstract";
import { setTimeout } from "../utils/window";
import { holdingOf } from "./holdings";

/**
 * Everything that is known about one paper: what its list says, what the
 * library says, and what the online sources add one after another. They are
 * asked while someone looks at the paper. Their answers are kept for as long
 * as the list is, so a second look starts with all of them.
 */
export interface PaperInfo extends PopupMetadata {
  /** The user's own tags, if the library has the paper. */
  tags: PaperTag[];
  /** Someone was asked and has not answered yet. */
  asking: boolean;
}

export interface PaperTag {
  text: string;
  color?: string;
}

/** `news` is true if the row of the paper may look different now. */
type Watcher = (news: boolean) => void;

interface Known {
  /** One for each source. */
  answers: RefItem[];
  watchers: Set<Watcher>;
  /** Questions without an answer yet. */
  open: number;
  /** What the abstract was looked for by; each way is tried once. */
  sought: Set<string>;
  news: boolean;
  timer?: number;
}

const papers = new WeakMap<RefItem, Known>();

/** Without an identifier only the very same title is the same paper. */
const byTitle = ({ identifiers: { arXiv, DOI, PMID } }: RefItem) =>
  !(arXiv || DOI || PMID);

export function infoOf(ref: RefItem): PaperInfo {
  const known = papers.get(ref);
  const candidates: PopupCandidate[] = (known?.answers ?? []).map((info) => ({
    info,
    kind: "remote",
  }));
  const local = localInfo(ref);
  if (local) candidates.push({ info: local, kind: "library" });
  const cached = cachedAbstract(ref);
  if (cached && !candidates.some(({ info }) => info.source === cached.source))
    candidates.push({ info: cached, kind: "remote" });
  return {
    ...mergePopupMetadata(ref, candidates, byTitle(ref)),
    tags: local ? ownTags(holdingOf(ref)!.item!) : [],
    asking: !!known?.open,
  };
}

/** Look a paper up for as long as someone is interested in it. */
export function watchPaper(ref: RefItem, watcher: Watcher): () => void {
  let known = papers.get(ref);
  if (!known) {
    known = {
      answers: [],
      watchers: new Set(),
      open: 0,
      sought: new Set(),
      news: false,
    };
    papers.set(ref, known);
  }
  const { watchers } = known;
  watchers.add(watcher);
  // What was answered before is answered from memory, and what failed gets
  // another chance.
  if (!known.open) {
    known.sought.clear();
    for (const question of infoCandidates(ref).thunks)
      void hear(ref, known, question);
    seekAbstract(ref, known);
  }
  return () => {
    watchers.delete(watcher);
  };
}

async function hear(
  ref: RefItem,
  known: Known,
  question: () => Promise<RefItem | null>,
) {
  known.open++;
  try {
    const answer = await question();
    if (answer) accept(ref, known, answer);
  } catch (error) {
    ztoolkit.log("[paperInfo] a source failed", error);
  }
  known.open--;
  // The answer may name the paper better than its list does.
  seekAbstract(ref, known);
  if (!known.open) teach(ref, known);
  tellSoon(known);
}

function accept(ref: RefItem, known: Known, answer: RefItem) {
  if (!samePopupPaper(ref, answer, byTitle(ref))) return;
  const { answers } = known;
  const at = answers.findIndex(({ source }) => source === answer.source);
  if (at < 0) answers.push(answer);
  // An abstract alone and the full record of the same source can arrive in
  // either order: keep what each of them has.
  else
    answers[at] = samePopupPaper(answers[at], answer)
      ? mergePopupSource(answers[at], answer)
      : answer;
  if (answer.retracted && !ref.retracted) {
    // Adding it asks first from now on, wherever that is started.
    ref.retracted = true;
    known.news = true;
  }
}

/** The list keeps the count, once it is clear which one that is. */
function teach(ref: RefItem, known: Known) {
  if (ref.citationCount !== undefined) return;
  const { info, citationSource } = infoOf(ref);
  if (info.citationCount === undefined) return;
  ref.citationCount = info.citationCount;
  ref.countedBy = citationSource as RefItem["countedBy"];
  known.news = true;
}

/** Many sources have a record of a paper but not its abstract. */
function seekAbstract(ref: RefItem, known: Known) {
  if (!known.watchers.size) return;
  const { info } = infoOf(ref);
  if (info.abstract) return;
  const { DOI, PMID } = info.identifiers;
  const key = JSON.stringify([
    DOI,
    PMID,
    info.title,
    info.year,
    info.authors[0],
  ]);
  if (known.sought.has(key)) return;
  known.sought.add(key);
  void hear(ref, known, () => fetchAbstract(info));
}

/** Sources that answer at the same time are worth only one repaint. */
function tellSoon(known: Known) {
  known.timer ??= setTimeout(() => {
    known.timer = undefined;
    const { news } = known;
    known.news = false;
    for (const watcher of [...known.watchers]) watcher(news);
  }, 16);
}

// ---------- the library ----------

/** Some of an item may not be loaded yet, or not be there for its type. */
function attempt<T>(read: () => T): T | undefined {
  try {
    return read();
  } catch {
    return undefined;
  }
}

function localInfo(ref: RefItem): RefItem | undefined {
  const item = holdingOf(ref)?.item;
  if (!item || item.deleted) return undefined;
  const field = (key: string) =>
    String(attempt(() => item.getField(key as any)) || "");
  const info: RefItem = {
    identifiers: attempt(() => hostIdentifiers(item)) ?? {},
    authors: attempt(() => itemAuthors(item)) ?? [],
    title: field("title"),
    year: field("year"),
    publishDate: field("date"),
    issn: field("ISSN"),
    primaryVenue: field("publicationTitle"),
    abstract: field("abstractNote"),
    url: field("url"),
    source: "zotero",
    libItemID: item.id,
  };
  // It may have been edited into another paper since it was found.
  return samePopupPaper(ref, info) ? info : undefined;
}

/** Coloured ones first. Those that came with an import say little. */
function ownTags(item: Zotero.Item): PaperTag[] {
  const all = attempt(() => item.getTags()) ?? [];
  const tags = all.flatMap(({ tag, type }): PaperTag[] => {
    // The colours of a library may not be loaded yet.
    const assigned = attempt(() => Zotero.Tags.getColor(item.libraryID, tag));
    const { color } = (assigned || {}) as { color?: string };
    return color || type !== 1 ? [{ text: tag, color }] : [];
  });
  return [
    ...tags.filter(({ color }) => color),
    ...tags.filter(({ color }) => !color),
  ];
}
