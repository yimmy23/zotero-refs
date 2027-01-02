import { config } from "../../package.json";
import { sanitizeRefs } from "../core/storage";
import type { RefItem } from "../core/types";
import { citedAmong, keysOf, workOf } from "../core/workKeys";
import { getNumPref } from "../utils/prefs";
import { clearTimeout, setTimeout } from "../utils/window";

/**
 * What the online sources said about single papers, so that nobody is asked
 * twice. It is spread over a few files, and only those that are needed are
 * read. All of it can be looked up again: it may be deleted at any time.
 */
interface Saved {
  t: number;
  answers: RefItem[];
}

/** The folder holds at most FILES × EACH papers, some 10 MB with abstracts. */
const FILES = 32;
const EACH = 200;
const MONTH = 30 * 24 * 60 * 60 * 1000;
const PAUSE = 5000;

type Shelf = Map<string, Saved>;
const shelves = new Map<number, Promise<Shelf>>();
const changed = new Set<number>();
let timer: number | undefined;

const folder = () =>
  PathUtils.join(Zotero.DataDirectory.dir, `${config.addonRef}-answers`);
const pathOf = (at: number) => PathUtils.join(folder(), `${at}.json`);

const nameOf = (ref: RefItem): string | undefined => keysOf(workOf(ref))[0];

function placeOf(name: string): number {
  let sum = 7;
  for (let at = 0; at < name.length; at++)
    sum = (sum * 31 + name.charCodeAt(at)) >>> 0;
  return sum % FILES;
}

/** An abstract isn't part of a saved list, so it is checked here. */
const clean = (answers: unknown): RefItem[] =>
  Array.isArray(answers)
    ? answers.flatMap((raw) => {
        const [ref] = sanitizeRefs([raw]);
        if (!ref) return [];
        const { abstract } = raw as RefItem;
        return typeof abstract === "string" && abstract.length < 50_000
          ? [{ ...ref, abstract }]
          : [ref];
      })
    : [];

async function read(at: number): Promise<Shelf> {
  try {
    const path = pathOf(at);
    if (!(await IOUtils.exists(path))) return new Map();
    const file = JSON.parse(await IOUtils.readUTF8(path, { decompress: true }));
    return new Map(
      (file.papers as [string, Saved][])
        .filter(([, { t }]) => Date.now() - t < MONTH)
        .map(([name, { t, answers }]) => [
          name,
          { t, answers: clean(answers) },
        ]),
    );
  } catch (error) {
    ztoolkit.log("[answers] a file is read anew", error);
    return new Map();
  }
}

function shelf(at: number) {
  let found = shelves.get(at);
  if (!found) shelves.set(at, (found = read(at)));
  return found;
}

/** Up to 2.2.0 the first paper in CNKI with the same title was the answer. */
const isCited = (ref: RefItem, answer: RefItem) =>
  answer.source !== "cnki" || !!citedAmong(ref, [answer]);

/** `fresh` is false once counts and retractions should be looked up again. */
export async function savedAnswers(
  ref: RefItem,
): Promise<{ answers: RefItem[]; fresh: boolean } | undefined> {
  const name = nameOf(ref);
  const saved = name && (await shelf(placeOf(name))).get(name);
  if (!saved) return undefined;
  const age = Date.now() - saved.t;
  return {
    answers: saved.answers
      .filter((answer) => isCited(ref, answer))
      .map((answer) => ({ ...answer })),
    fresh: age < getNumPref("cacheTTLHours", 168) * 60 * 60 * 1000,
  };
}

export async function keepAnswers(ref: RefItem, answers: readonly RefItem[]) {
  const name = nameOf(ref);
  if (!name) return;
  const at = placeOf(name);
  const papers = await shelf(at);
  // The one used last is the last one to go.
  papers.delete(name);
  papers.set(name, { t: Date.now(), answers: [...answers] });
  while (papers.size > EACH) papers.delete(papers.keys().next().value!);
  changed.add(at);
  if (addon.data.alive) timer ??= setTimeout(() => void write(), PAUSE);
}

async function write() {
  clearTimeout(timer);
  timer = undefined;
  const due = [...changed];
  changed.clear();
  if (!due.length) return;
  try {
    await IOUtils.makeDirectory(folder(), { ignoreExisting: true });
    for (const at of due) {
      const path = pathOf(at);
      await IOUtils.writeUTF8(
        path,
        JSON.stringify({ v: 1, papers: [...(await shelf(at))] }),
        { compress: true, tmpPath: `${path}.tmp` },
      );
    }
  } catch (error) {
    ztoolkit.log("[answers] they can't be saved", error);
  }
}

/** Before the plugin goes away. */
export async function closeAnswers() {
  await write();
  shelves.clear();
}
