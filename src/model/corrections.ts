import { config } from "../../package.json";
import { itemCacheKey, sanitizeRefs } from "../core/storage";
import { cleanText } from "../core/text";
import type { RefItem } from "../core/types";

/**
 * What the user corrected in reference lists. A list can be read again at any
 * time, a correction can't, so they have a file of their own. Each of them
 * looks for its entry in a new list by itself: one that finds none is kept
 * for the user to decide, and has no effect on the others.
 *
 * A correction is the corrected entry. Its `editBase` says what was printed
 * there, so that is how it finds its place.
 */
const VERSION = 1;

type Papers = Record<string, RefItem[]>;

let reading: Promise<Papers> | undefined;
let writing = Promise.resolve(true);
/** The file is there but this version can't read it: it must stay as it is. */
let locked = false;

export const CORRECTIONS = `${config.addonRef}-corrections.json`;

const pathOf = () => PathUtils.join(Zotero.DataDirectory.dir, CORRECTIONS);

async function read(): Promise<Papers> {
  const path = pathOf();
  for (const one of [path, `${path}.bak`]) {
    try {
      if (!(await IOUtils.exists(one))) continue;
      const file = JSON.parse(await IOUtils.readUTF8(one));
      if (file?.v > VERSION) {
        locked = true;
        ztoolkit.log(`[corrections] ${one} is from a newer version`);
      }
      if (file?.v !== VERSION || !file.papers) continue;
      return Object.fromEntries(
        Object.entries(file.papers as Papers).map(([key, refs]) => [
          key,
          sanitizeRefs(refs).filter((ref) => ref.editBase?.length),
        ]),
      );
    } catch (error) {
      if (!(error instanceof SyntaxError)) locked = true;
      ztoolkit.log(`[corrections] ${one} can't be read`, error);
    }
  }
  return {};
}

const all = () => (reading ??= read());

/** False when it is not on disk. */
function write(papers: Papers): Promise<boolean> {
  writing = writing.then(async () => {
    if (locked) return false;
    const path = pathOf();
    try {
      await IOUtils.writeUTF8(path, JSON.stringify({ v: VERSION, papers }), {
        tmpPath: `${path}.tmp`,
        backupFile: `${path}.bak`,
      });
      return true;
    } catch (error) {
      ztoolkit.log("[corrections] they can't be saved", error);
      return false;
    }
  });
  return writing;
}

const sameEntry = (a: RefItem, b: RefItem) =>
  !!a.editBase?.some((key) => b.editBase?.includes(key));

async function change(item: Zotero.Item, next: (refs: RefItem[]) => RefItem[]) {
  const papers = await all();
  const key = itemCacheKey(item);
  const refs = next(papers[key] ?? []);
  if (refs.length) papers[key] = refs;
  else delete papers[key];
  return write(papers);
}

/** The last correction of an entry counts. False when it can't be kept. */
export const keepCorrection = (item: Zotero.Item, ref: RefItem) =>
  change(item, (refs) => [
    ...refs.filter((one) => !sameEntry(one, ref)),
    ...sanitizeRefs([ref]),
  ]);

export const dropCorrection = (item: Zotero.Item, ref: RefItem) =>
  change(item, (refs) => refs.filter((one) => !sameEntry(one, ref)));

/**
 * All corrections of a paper. Up to now they were only part of its list, and
 * those that are found there are taken over.
 */
export async function correctionsOf(
  item: Zotero.Item | undefined,
  shown: readonly RefItem[],
): Promise<RefItem[]> {
  const inList = shown.filter((ref) => ref.editBase?.length);
  if (!item) return inList;
  const saved = (await all())[itemCacheKey(item)] ?? [];
  const older = inList.filter((ref) => !saved.some((s) => sameEntry(s, ref)));
  if (older.length)
    await change(item, (refs) => [...refs, ...sanitizeRefs(older)]);
  return [
    // The one in the list has learned more since, if it is the same text.
    ...saved.map(
      (one) =>
        inList.find((ref) => sameEntry(one, ref) && ref.text === one.text) ??
        one,
    ),
    ...older,
  ];
}

/** What an entry can be found by again. Exact evidence only. */
export function editKeys(ref: RefItem): string[] {
  const { DOI, PMID, arXiv } = ref.identifiers;
  return [
    DOI &&
      `doi:${DOI.trim()
        .toLowerCase()
        .replace(/^https?:\/\/(?:dx\.)?doi\.org\//, "")}`,
    PMID && `pmid:${PMID}`,
    arXiv && `arxiv:${arXiv.replace(/v\d+$/, "")}`,
    ref.text && `text:${cleanText(ref.text)}`,
    ref.title &&
      `metadata:${JSON.stringify([cleanText(ref.title), ref.authors, ref.year])}`,
  ].filter((key): key is string => !!key);
}

/** A corrected entry has its place from the list it is put into. */
export const placed = (correction: RefItem, at: RefItem): RefItem => ({
  ...correction,
  number: at.number,
  page: at.page,
  x: at.x,
  y: at.y,
});

/** Put every correction in its place. `loose` are those that have none. */
export function applyCorrections(
  fresh: readonly RefItem[],
  corrections: readonly RefItem[],
): { refs: RefItem[]; loose: RefItem[] } {
  const refs = [...fresh];
  const loose: RefItem[] = [];
  const used = new Set<number>();
  const keys = fresh.map((ref) => ref.editBase ?? editKeys(ref));
  for (const correction of corrections) {
    const base = correction.editBase!;
    const matches = keys.flatMap((candidate, index) => {
      const conflict = ["doi:", "pmid:", "arxiv:"].some((prefix) => {
        const before = base.find((key) => key.startsWith(prefix));
        const after = candidate.find((key) => key.startsWith(prefix));
        return before && after && before !== after;
      });
      return !conflict && candidate.some((key) => base.includes(key))
        ? [index]
        : [];
    });
    const [index] = matches;
    if (matches.length !== 1 || used.has(index)) {
      loose.push(correction);
      continue;
    }
    used.add(index);
    refs[index] = placed(correction, fresh[index]);
  }
  return { refs, loose };
}

/** Before the plugin goes away. */
export async function closeCorrections() {
  await writing;
  reading = undefined;
  locked = false;
}
