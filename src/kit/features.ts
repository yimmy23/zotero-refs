/**
 * The plugin as a list of features. Each says itself how it starts and how it
 * ends, so nothing is switched on in one place and forgotten in another.
 * They start in this order and end in the opposite one. One that fails takes
 * nothing else with it, and only what was started is ended.
 */
export type Stop = (() => unknown) | void;

export interface Feature {
  id: string;
  /** once; what it returns ends it */
  start?(): Stop | Promise<Stop>;
  /** in every main window, also in those that open later */
  window?(win: _ZoteroTypes.MainWindow): Stop;
  /**
   * It is registered with Zotero under the ID of the plugin. When an older
   * copy of the plugin ends, Zotero takes that away from the new one as well,
   * so it has to be registered again.
   */
  registered?(): unknown;
  /** Zotero is closing: only save, take nothing apart */
  quit?(): unknown;
}

type Report = (what: string, error: unknown) => void;

export class Features {
  private readonly ends: Array<[string, Stop]> = [];
  private readonly known: Feature[] = [];
  private readonly windows = new Map<
    _ZoteroTypes.MainWindow,
    Array<[string, Stop]>
  >();
  private starting?: Promise<void>;
  private ended = false;
  private over = false;

  constructor(
    private readonly list: readonly Feature[],
    private readonly report: Report,
  ) {}

  /** False when it was ended meanwhile. */
  async start(): Promise<boolean> {
    await (this.starting ??= this.startAll());
    return !this.ended;
  }

  private async startAll() {
    for (const feature of this.list) {
      if (this.ended) return;
      const { id, start, registered } = feature;
      if (registered) {
        await this.attempt(`${id} can't be registered`, registered);
        this.known.push(feature);
      }
      const stop = await this.attempt(`${id} can't start`, () => start?.());
      // It took longer than anybody waits for.
      if (this.over) await this.attempt(`${id} can't end`, () => stop?.());
      else if (stop) this.ends.push([id, stop]);
    }
  }

  openWindow(win: _ZoteroTypes.MainWindow) {
    if (this.ended || this.windows.has(win)) return;
    const ends: Array<[string, Stop]> = [];
    this.windows.set(win, ends);
    for (const { id, window } of this.list) {
      if (!window) continue;
      try {
        ends.push([id, window(win)]);
      } catch (error) {
        this.report(`${id} can't be added to a window`, error);
      }
    }
  }

  closeWindow(win: _ZoteroTypes.MainWindow) {
    const ends = this.windows.get(win);
    this.windows.delete(win);
    for (const [id, stop] of (ends ?? []).reverse())
      try {
        stop?.();
      } catch (error) {
        this.report(`${id} can't be taken out of a window`, error);
      }
  }

  /** Zotero swept away what is registered under this plugin's ID. */
  async registerAgain() {
    for (const { id, registered } of [...this.known]) {
      if (this.ended) return;
      await this.attempt(`${id} can't be registered again`, registered!);
    }
  }

  /**
   * What is just starting gets until `patience` is over, so that its end
   * doesn't come before its start. Nothing else starts from now on.
   */
  async end(patience: Promise<unknown>) {
    if (this.ended) return;
    this.ended = true;
    await Promise.race([this.starting, patience]);
    this.over = true;
    for (const win of [...this.windows.keys()].reverse()) this.closeWindow(win);
    for (const [id, stop] of this.ends.splice(0).reverse())
      await this.attempt(`${id} can't end`, () => stop?.());
  }

  /** In the opposite order as well: what writes first, then the files. */
  async quit(patience: Promise<unknown>) {
    if (this.ended) return;
    this.ended = true;
    await Promise.race([this.starting, patience]);
    for (const { id, quit } of [...this.list].reverse())
      if (quit) await this.attempt(`${id} can't be saved`, quit);
  }

  private async attempt<T>(what: string, task: () => T | Promise<T>) {
    try {
      return await task();
    } catch (error) {
      this.report(what, error);
      return undefined;
    }
  }
}
