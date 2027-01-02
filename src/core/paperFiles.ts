import { config } from "../../package.json";
import { clearTimeout, setTimeout } from "../utils/window";
import type { RefItem } from "./types";

export interface SavedList {
  /** when it was saved, in ms */
  t: number;
  /** the paper as it was then (itemStateKey) */
  identity?: string;
  /** Without what Crossref guessed for Chinese entries; not set up to 2.2.0. */
  checked?: true;
  refs: RefItem[];
}

/** What is kept of one paper: its lists by slot, and when one last changed. */
export interface Kept {
  t: number;
  slots: Record<string, SavedList>;
}

/**
 * Bump to discard everything that was saved before. Version 1 had no number
 * and can hold DOIs of wrong papers.
 */
const VERSION = 2;
/** Papers that are kept. With compression one takes some 10 to 40 KB. */
const LIMIT = 5000;
/** Papers that stay in memory although they are written down. */
const AT_HAND = 20;
const MONTH = 30 * 24 * 60 * 60 * 1000;

/** The library and the key of an item, as in `1/ABCD2345`. */
const KEY = /^\d+\/\w+$/;
const FILE = /^(\d+)-(\w+)\.json$/;

type Earlier = Map<string, unknown>;

/** What a file says, nothing if it is damaged. */
function parse(text: string): any {
  try {
    return JSON.parse(text);
  } catch (error) {
    ztoolkit.log("[storage] a damaged file", error);
    return undefined;
  }
}

/**
 * One small file for each paper in `refs-cache` in the data directory, read
 * when somebody wants to know about the paper and written when something
 * about it has changed. So it costs nothing at startup, and a change is as
 * cheap with thousands of papers as with one.
 */
export class PaperFiles {
  /** The one last used is the last. Everyone gets the same object. */
  private readonly atHand = new Map<string, Kept>();
  private readonly opening = new Map<string, Promise<Kept>>();
  /** These differ from what is on disk. */
  private readonly changed = new Set<string>();
  /** These could not be read, so what is on disk may be good. */
  private readonly locked = new Set<string>();
  private listing?: Promise<Set<string>>;
  private earlier?: Promise<Earlier | undefined>;
  private writing = Promise.resolve();
  private timer?: number;
  private cleared = 0;

  /** Nothing in a file is trusted before `clean` has looked at it. */
  constructor(
    private readonly clean: (slots: unknown) => Record<string, SavedList>,
  ) {}

  private get folder() {
    return PathUtils.join(Zotero.DataDirectory.dir, `${config.addonRef}-cache`);
  }

  private pathOf(key: string) {
    return PathUtils.join(this.folder, `${key.replace("/", "-")}.json`);
  }

  /** What is kept of a paper, empty if that is nothing. */
  async open(key: string): Promise<Kept> {
    const here = this.atHand.get(key);
    if (here) {
      this.atHand.delete(key);
      this.atHand.set(key, here);
      return here;
    }
    let opening = this.opening.get(key);
    if (!opening) {
      opening = this.read(key)
        .then(({ kept, moved }) => {
          this.atHand.set(key, kept);
          if (moved) this.due(key);
          this.letGo();
          return kept;
        })
        .finally(() => this.opening.delete(key));
      this.opening.set(key, opening);
    }
    return opening;
  }

  /** Something about this paper is different now. */
  change(key: string, kept: Kept) {
    kept.t = Date.now();
    this.atHand.set(key, kept);
    this.due(key);
  }

  /** Write down whatever has changed. */
  flush(): Promise<void> {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.writing = this.writing.then(() => this.write());
    return this.writing;
  }

  async clear() {
    this.cleared++;
    this.changed.clear();
    await this.flush();
    this.atHand.clear();
    this.changed.clear();
    this.locked.clear();
    this.earlier = Promise.resolve(undefined);
    await IOUtils.remove(this.folder, { recursive: true, ignoreAbsent: true });
    await IOUtils.remove(`${this.folder}.json`, { ignoreAbsent: true });
    (await this.listed()).clear();
  }

  /**
   * The papers something is kept of, as `1/ABCD2345`: written down or not,
   * or still in the one file of an earlier version.
   */
  async keys(): Promise<string[]> {
    const earlier = (await this.fromBefore())?.keys() ?? [];
    return [
      ...new Set([...(await this.listed()), ...this.changed, ...earlier]),
    ];
  }

  /** When the file of a paper was written; undefined if that is still due. */
  async writtenAt(key: string): Promise<number | undefined> {
    if (this.changed.has(key)) return undefined;
    return IOUtils.stat(this.pathOf(key)).then(
      ({ lastModified }) => lastModified,
      () => undefined,
    );
  }

  // ---------- reading ----------

  /** The papers that have a file. */
  private listed() {
    return (this.listing ??= (async () => {
      const found = new Set<string>();
      try {
        if (await IOUtils.exists(this.folder))
          for (const path of await IOUtils.getChildren(this.folder)) {
            const [, library, item] =
              PathUtils.filename(path).match(FILE) ?? [];
            if (item) found.add(`${library}/${item}`);
          }
      } catch (error) {
        ztoolkit.log("[storage] the saved lists can't be read", error);
      }
      return found;
    })());
  }

  private async read(key: string): Promise<{ kept: Kept; moved?: true }> {
    const old = (await this.fromBefore())?.get(key);
    const own = (await this.listed()).has(key)
      ? await this.load(key)
      : undefined;
    if (old) {
      const slots = this.clean(old);
      const t = Math.max(0, ...Object.values(slots).map((list) => list.t));
      // Someone may have gone back to the earlier version for a while.
      if (!own || t > own.t) return { kept: { t, slots }, moved: true };
    }
    return { kept: own ?? { t: 0, slots: this.clean(undefined) } };
  }

  private async load(key: string): Promise<Kept | undefined> {
    const path = this.pathOf(key);
    try {
      const text = await IOUtils.readUTF8(path, { decompress: true });
      const { v, t, slots } = JSON.parse(text);
      if (v === VERSION) return { t: Number(t) || 0, slots: this.clean(slots) };
    } catch (error) {
      ztoolkit.log(`[storage] ${key} can't be read`, error);
      // A file that is damaged can be replaced, one that is locked cannot.
      const damaged = await IOUtils.read(path, { maxBytes: 1 }).then(
        () => true,
        () => false,
      );
      if (!damaged && (await IOUtils.exists(path))) this.locked.add(key);
    }
    return undefined;
  }

  // ---------- writing ----------

  private due(key: string) {
    this.changed.add(key);
    // A list that is read is saved in several steps.
    if (addon.data.alive)
      this.timer ??= setTimeout(() => void this.flush(), 1500);
  }

  private async write() {
    if (!this.changed.size) return;
    const names = await this.listed();
    const failed: string[] = [];
    try {
      await IOUtils.makeDirectory(this.folder);
    } catch (error) {
      ztoolkit.log("[storage] there is no place for the lists", error);
    }
    // One that changes again in the meantime has another turn at the end.
    for (const key of this.changed) {
      this.changed.delete(key);
      const kept = this.atHand.get(key);
      if (!kept || this.locked.has(key)) continue;
      const path = this.pathOf(key);
      try {
        await IOUtils.writeUTF8(
          path,
          JSON.stringify({ v: VERSION, ...kept }),
          // The old file stays whole until the new one is.
          { compress: true, tmpPath: `${path}.tmp` },
        );
        names.add(key);
      } catch (error) {
        ztoolkit.log(`[storage] ${key} can't be saved`, error);
        failed.push(key);
      }
    }
    for (const key of failed) this.changed.add(key);
    this.letGo();
    if (names.size > LIMIT) await this.tidy(names);
  }

  /** What is on disk need not be in memory. */
  private letGo() {
    for (const key of this.atHand.keys()) {
      if (this.atHand.size <= AT_HAND) return;
      if (!this.changed.has(key)) this.atHand.delete(key);
    }
  }

  /** Make room for new papers: those that are gone first, then the oldest. */
  private async tidy(names: Set<string>) {
    const files = await Promise.all(
      [...names].map(async (key) => {
        const [library, item] = key.split("/");
        return {
          key,
          gone:
            Zotero.Items.getIDFromLibraryAndKey(Number(library), item) ===
            false,
          t: await IOUtils.stat(this.pathOf(key)).then(
            ({ lastModified }) => lastModified ?? 0,
            () => 0,
          ),
        };
      }),
    );
    files.sort((a, b) => Number(b.gone) - Number(a.gone) || a.t - b.t);
    // Some more than needed, so that this is seldom.
    let surplus = names.size - LIMIT * 0.95;
    for (const { key, gone } of files) {
      if (surplus <= 0) return;
      if (this.changed.has(key)) continue;
      // What somebody has corrected by hand can't be read again.
      const { slots } = await this.open(key);
      const edited = Object.values(slots).some(({ refs }) =>
        refs.some((ref) => ref.editBase?.length),
      );
      if (edited && !gone) continue;
      try {
        await IOUtils.remove(this.pathOf(key), { ignoreAbsent: true });
        names.delete(key);
        this.atHand.delete(key);
        surplus--;
      } catch (error) {
        ztoolkit.log(`[storage] ${key} can't be removed`, error);
      }
    }
  }

  // ---------- from versions up to 1.5 ----------

  private get mark() {
    return PathUtils.join(this.folder, "moved.json");
  }

  /** What has not moved yet. The file is read once. */
  private fromBefore() {
    return (this.earlier ??= this.readEarlier().catch((error) => {
      ztoolkit.log("[storage] the lists of an earlier version", error);
      return undefined;
    }));
  }

  /**
   * They had all papers in one file. What it says counts until each paper
   * has its own, and once more if someone goes back and changes it. It stays
   * for a month after that.
   */
  private async readEarlier(): Promise<Earlier | undefined> {
    const path = `${this.folder}.json`;
    if (!(await IOUtils.exists(path))) return undefined;
    const { lastModified, size } = await IOUtils.stat(path);
    const moved = await IOUtils.readUTF8(this.mark).then(
      parse,
      () => undefined,
    );
    if (moved?.lastModified === lastModified && moved?.size === size) {
      if (Date.now() - moved.at > MONTH) await IOUtils.remove(path);
      return undefined;
    }
    const file = parse(await IOUtils.readUTF8(path));
    const papers: Earlier = new Map(
      Object.entries(file?.v === VERSION ? (file.items ?? {}) : {}).filter(
        ([key]) => KEY.test(key),
      ),
    );
    const { cleared } = this;
    setTimeout(
      () =>
        void this.move(
          papers,
          { lastModified, size },
          () => !addon.data.alive || cleared !== this.cleared,
        ),
      10_000,
    );
    return papers;
  }

  private async move(papers: Earlier, file: object, stopped: () => boolean) {
    for (const key of papers.keys()) {
      if (stopped()) return;
      await this.open(key);
      if (this.changed.size >= AT_HAND) await this.flush();
    }
    await this.flush();
    if (stopped()) return;
    // If some are left, the next start tries again.
    for (const key of papers.keys())
      if (this.changed.has(key) || this.locked.has(key)) return;
    try {
      await IOUtils.makeDirectory(this.folder);
      await IOUtils.writeUTF8(
        this.mark,
        JSON.stringify({ ...file, at: Date.now() }),
      );
      this.earlier = Promise.resolve(undefined);
    } catch (error) {
      ztoolkit.log("[storage] the lists could not be moved", error);
    }
  }
}
