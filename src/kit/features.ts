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
  private readonly windows = new Map<
    _ZoteroTypes.MainWindow,
    Array<[string, Stop]>
  >();
  private started = false;
  private ended = false;

  constructor(
    private readonly list: readonly Feature[],
    private readonly report: Report,
  ) {}

  /** False when it was ended meanwhile. */
  async start(): Promise<boolean> {
    for (const { id, start, registered } of this.list) {
      if (this.ended) return false;
      await this.attempt(`${id} can't be registered`, () => registered?.());
      const stop = await this.attempt(`${id} can't start`, () => start?.());
      // It took its time, and the plugin was switched off in between.
      if (this.ended) await this.attempt(`${id} can't end`, () => stop?.());
      else if (stop) this.ends.push([id, stop]);
    }
    this.started = !this.ended;
    return this.started;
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
    if (!this.started || this.ended) return;
    for (const { id, registered } of this.list)
      if (registered)
        await this.attempt(`${id} can't be registered again`, registered);
  }

  async end() {
    if (this.ended) return;
    this.ended = true;
    for (const win of [...this.windows.keys()].reverse()) this.closeWindow(win);
    for (const [id, stop] of this.ends.splice(0).reverse())
      await this.attempt(`${id} can't end`, () => stop?.());
  }

  async quit() {
    for (const { id, quit } of this.list)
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
