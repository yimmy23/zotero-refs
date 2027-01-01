import {
  openTranslation,
  requestTranslation,
  translationAvailable,
} from "../core/popupTranslation";
import type { TranslationEntry } from "../core/popupTranslation";
import { getPref } from "../utils/prefs";

/** Translate for Zotero is there, and the user wants it here. */
export const canTranslate = () =>
  !!getPref("ctrlClickTranslate") && translationAvailable();

/**
 * One text that can be read as it is or translated. Nothing is translated
 * before the user asks. What they asked for is there again when the same
 * text of the same paper comes back.
 */
export class Translation {
  /** The last try brought nothing. */
  failed = false;
  private source = "";
  private entry?: TranslationEntry;

  constructor(private readonly changed: () => void) {}

  get busy() {
    return !!this.entry?.pending;
  }

  /** Is the translation what is being read? */
  get on() {
    return !!(this.entry?.visible && this.entry.text);
  }

  get text() {
    return this.on ? this.entry!.text! : this.source;
  }

  /** The text from now on; `paper` tells equal texts apart. */
  use(source: string, paper: string) {
    if (source !== this.source) this.failed = false;
    this.source = source;
    // Asked again each time: another service gives another translation.
    const entry = canTranslate() ? openTranslation(source, paper) : undefined;
    if (entry === this.entry) return;
    this.entry = entry;
    if (entry?.pending) void this.wait(entry, entry.pending);
  }

  async toggle() {
    const { entry } = this;
    if (!entry || entry.pending) return;
    if (entry.text) {
      entry.visible = !entry.visible;
      this.changed();
      return;
    }
    this.failed = false;
    const pending = requestTranslation(entry);
    this.changed();
    await this.wait(entry, pending);
  }

  private async wait(entry: TranslationEntry, pending: Promise<unknown>) {
    await pending;
    // Another text by now, or another service.
    if (entry !== this.entry) return;
    this.failed = !entry.text;
    this.changed();
  }
}
