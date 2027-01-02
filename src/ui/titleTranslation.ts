import { isRunning, needsTranslation } from "../kit/translate";
import type { Job } from "../kit/translate";
import { getString } from "../utils/locale";
import { clearTimeout, setTimeout } from "../utils/window";
import { button } from "./buttons";
import { el } from "./dom";
import { Part } from "./part";
import {
  canSwitch,
  canTranslate,
  endingText,
  progressText,
  serviceName,
  switchButton,
  tidy,
  translatesAlone,
  translator,
} from "./translation";

/** Who only passes with the arrow keys or the pointer asks for nothing. */
const REST = 200;
/** Most titles are there before this; until then no service is named. */
const MOMENT = 2;

export interface Titled {
  text: string;
  /** It is the title itself, not a whole citation as printed. */
  known: boolean;
  /** The translation that the library item has already. */
  own?: string;
}

/**
 * The line below a title: what it says in the reader's language, or how far
 * that has come. The title itself is never replaced.
 */
export class TitleTranslation {
  readonly element: HTMLElement;
  private readonly part: Part;
  private job?: Job;
  private own = "";
  /** What is kept in the library can be put away as well. */
  private ownShown = true;
  private unwatch?: () => void;
  private timer?: number;
  /** It will begin in a moment. */
  private soon = false;
  private tried?: Job;

  constructor(
    private readonly doc: Document,
    private readonly options: {
      /** The titles the reader will probably come to next. */
      next(): string[];
      /** The line came, went or has another length. */
      resized(): void;
    },
  ) {
    this.element = el(doc, "div", "refs-details-translation");
    this.part = new Part(this.element);
  }

  use({ text, known, own = "" }: Titled) {
    const job = canTranslate("title")
      ? translator.job(text, "title")
      : undefined;
    this.own = canTranslate("title") ? own : "";
    if (job !== this.job) {
      this.leave();
      this.job = job;
      if (job) this.unwatch = translator.watch(job, () => this.paint(true));
    }
    if (
      job &&
      known &&
      !this.own &&
      job !== this.tried &&
      job.state === "idle" &&
      translatesAlone(job)
    ) {
      this.tried = job;
      this.soon = true;
      this.timer = setTimeout(() => void this.begin(job), REST);
    }
    this.paint();
  }

  /** Is there something to ask for, or to put away again? */
  get offers() {
    return !!this.job;
  }

  toggle() {
    const { job } = this;
    if (!job) return;
    if (this.own) {
      this.ownShown = !this.ownShown;
      this.paint(true);
    } else if (job.state === "done") translator.show(job, !job.shown);
    else if (!isRunning(job)) void translator.start(job);
  }

  dispose() {
    this.leave();
    this.job = undefined;
  }

  private leave() {
    clearTimeout(this.timer);
    this.soon = false;
    this.unwatch?.();
    this.unwatch = undefined;
  }

  private async begin(job: Job) {
    await translator.startAlone(job, this.options.next());
    if (job !== this.job) return;
    // It may have been left out, after too many that failed.
    this.soon = false;
    this.paint(true);
  }

  private paint(told = false) {
    const { doc, job, own } = this;
    const before = `${this.element.hidden}${this.element.textContent!.length}`;
    if (own) this.part.show(["own", this.ownShown], () => this.words(own));
    else if (job) this.showJob(job);
    else this.part.show("", () => []);
    this.element.title =
      !own && job?.state === "done"
        ? tidy(
            getString("card-translated-by", {
              args: { source: serviceName(job.service) },
            }),
          )
        : "";
    this.element.lang = job && doc ? job.direction.to : "";
    const after = `${this.element.hidden}${this.element.textContent!.length}`;
    if (told && before !== after) this.options.resized();
  }

  private words(text: string) {
    return [this.ownShown && el(this.doc, "span", "", text)];
  }

  private showJob(job: Job) {
    const { doc } = this;
    const { state, text, partial } = job;
    const quiet = (words: string) => el(doc, "span", "refs-quiet", words);
    const link = (key: string, label: string, run: () => void) =>
      button(doc, { kind: "link", key, label, run });
    if (state === "done")
      return this.part.show([text, job.shown], () => [
        job.shown && el(doc, "span", "", text),
      ]);
    if (partial)
      return this.part.show([partial], () => [el(doc, "span", "", partial)]);
    if (isRunning(job) || (state === "idle" && this.soon)) {
      const words =
        state === "idle" || job.seconds < MOMENT
          ? getString("card-translating-title")
          : progressText(job);
      const stops = words !== getString("card-translating-title");
      const other = canSwitch(job);
      return this.part.show([words, stops, other], () => [
        quiet(words),
        stops &&
          link("stop", getString("translate-stop"), () => translator.stop(job)),
        other && switchButton(doc, job),
      ]);
    }
    const ask = (label: string) =>
      link("title", label, () => void translator.start(job));
    if (state === "failed" || state === "busy" || state === "stopped") {
      const words = endingText(job);
      return this.part.show([words], () => [
        quiet(words),
        ask(getString("translate-again")),
      ]);
    }
    // Nobody is told that a title is in their language already.
    const offered = state === "idle" && needsTranslation(job) === "yes";
    this.part.show([offered], () => [
      offered && ask(getString("card-translate-title")),
    ]);
  }
}

export const titleTranslationCSS = `
.refs-details-translation { margin-block-start: 2px; line-height: 1.5; }
.refs-details-translation > :not(:last-child) { margin-inline-end: 9px; }
.refs-details-translation .refs-link, .refs-quiet { font-size: var(--refs-font-small); }
.refs-quiet { color: var(--refs-note); font-variant-numeric: tabular-nums; }
`;
