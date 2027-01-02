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
import { isUnverified } from "../sources/cnki";
import { getFreeCopy } from "../sources/unpaywall";
import { setTimeout } from "../utils/window";
import { keepAnswers, savedAnswers } from "./answers";
import { holdingOf } from "./holdings";

/**
 * Everything that is known about one paper: what its list says, what the
 * library says, and what the online sources add. They are asked one after
 * another while someone looks at the paper, until enough is known. What they
 * answer is kept on disk, so a second look asks nobody.
 */
export interface PaperInfo extends PopupMetadata {
  /** The user's own tags, if the library has the paper. */
  tags: PaperTag[];
  /** What a translation plugin wrote down for the title of the item. */
  titleTranslation?: string;
  /** Someone was asked and has not answered yet. */
  asking: boolean;
  /** CNKI wanted a captcha instead of saying what it knows. */
  unverified: boolean;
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
  /** Somebody goes from source to source for it. */
  running?: boolean;
  /** When all of them had been asked. */
  asked?: number;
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
    titleTranslation: local && translatedTitle(holdingOf(ref)!.item!),
    asking: !!known?.open,
    unverified:
      !known?.answers.some(({ source }) => source === "cnki") &&
      isUnverified(ref),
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
  if (!known.running) void ask(ref, known);
  return () => {
    watchers.delete(watcher);
  };
}

/**
 * What the card and the row show. Who knows it all isn't asked again.
 * Without `counts` it is enough if only the number of citations is missing.
 */
function isEnough(ref: RefItem, counts = true): boolean {
  const { info } = infoOf(ref);
  return !!(
    info.title &&
    info.authors.length &&
    info.abstract &&
    (!counts || info.citationCount !== undefined)
  );
}

/** A source that is slower than this, in ms, is no longer waited for. */
const PATIENCE = 2500;
/** What nobody knew is not asked again for this long. */
const AGAIN = 5 * 60 * 1000;

const patience = () =>
  new Promise<void>((resolve) => setTimeout(resolve, PATIENCE));

/**
 * Go from one source to the next until enough is known, and stop when
 * nobody looks any more. Each of them counts its requests, and the first one
 * mostly has everything.
 */
async function ask(ref: RefItem, known: Known) {
  known.running = true;
  known.open++;
  try {
    const before = known.answers.length ? undefined : await savedAnswers(ref);
    for (const answer of before?.answers ?? []) accept(ref, known, answer);
    if (before) {
      teach(ref, known);
      tellSoon(known);
    }
    const fresh = !before || before.fresh;
    if (fresh && isEnough(ref)) return;
    const { answers, asked = 0 } = known;
    if (fresh && answers.length && Date.now() - asked < AGAIN) return;
    known.sought.clear();
    let first = !fresh;
    for (const question of infoCandidates(ref).thunks) {
      if (!known.watchers.size) break;
      if (!first && isEnough(ref, question.counts)) break;
      first = false;
      await Promise.race([hear(ref, known, question), patience()]);
    }
    if (known.watchers.size) known.asked = Date.now();
    await seekAbstract(ref, known);
    await seekFreeCopy(ref, known);
  } catch (error) {
    ztoolkit.log("[paperInfo] the sources could not be asked", error);
  } finally {
    known.running = false;
    known.open--;
    tellSoon(known);
  }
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
  teach(ref, known);
  tellSoon(known);
  if (known.answers.length) keepAnswers(ref, known.answers);
  // Most sources have a record of a paper but not its abstract, and the
  // answer may name the paper better than its list does.
  if (known.answers.length) await seekAbstract(ref, known);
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

/** Ask those who are known for abstracts, if that is all that is missing. */
async function seekAbstract(ref: RefItem, known: Known) {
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
  await hear(ref, known, () => fetchAbstract(info));
}

/** Ask for a free copy where OpenAlex, which would know of one, was silent. */
async function seekFreeCopy(ref: RefItem, known: Known) {
  const { info } = infoOf(ref);
  const { DOI, openAlex } = info.identifiers;
  if (!known.watchers.size || !DOI || openAlex || info.oaUrl) return;
  if (known.answers.some(({ source }) => source === "unpaywall")) return;
  await hear(ref, known, () => getFreeCopy(DOI));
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

/** Translate for Zotero keeps it in Extra. It is read there, never written. */
function translatedTitle(item: Zotero.Item): string | undefined {
  const extra = String(attempt(() => item.getField("extra")) || "");
  return /^titleTranslation:[ \t]*(\S.*)$/m.exec(extra)?.[1].trim();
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
