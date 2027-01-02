import { abstractParagraphs } from "../core/abstractText";
import { isRunning } from "../kit/translate";
import type { Job } from "../kit/translate";
import { getString } from "../utils/locale";
import { getPref, setPref } from "../utils/prefs";
import { copyWords } from "./actions";
import { button } from "./buttons";
import { el, selectedIn } from "./dom";
import type { Child } from "./dom";
import { Part } from "./part";
import { sourceName } from "./paperText";
import {
  canSwitch,
  endingText,
  jobFor,
  progressText,
  serviceName,
  swappedText,
  switchButton,
  translator,
} from "./translation";

/** However little room there is, so much of an abstract can be seen. */
const FEWEST = 7;

export interface Described {
  abstract: string;
  source?: string;
  /** What the paper prints, where there is no abstract. */
  printed?: string;
  asking: boolean;
  /** Why there is none, where that is known. */
  reason?: string;
}

/**
 * The abstract, as it is or translated. What is read stays where it is while
 * more of a translation arrives: only the lines that change are drawn.
 */
export class AbstractView {
  readonly element: HTMLElement;
  private readonly head: Part;
  private readonly note: Part;
  private readonly prose: HTMLElement;
  /** Stays while the seconds go on, and so does the button beside it. */
  private readonly words: HTMLElement;
  private readonly more: HTMLButtonElement;
  private job?: Job;
  private unwatch?: () => void;
  private shown: Described = { abstract: "", asking: false };
  /** How high all of the card may be. Without that nothing is folded. */
  private most?: number;
  private folded = false;

  constructor(
    private readonly doc: Document,
    /** It may be higher or lower now. */
    private readonly resized: () => void,
  ) {
    this.head = new Part(el(doc, "div", "refs-details-section"));
    this.note = new Part(el(doc, "div", "refs-details-progress"));
    this.prose = el(doc, "div", "refs-details-prose");
    this.words = el(doc, "span", "");
    this.more = button(doc, {
      kind: "link",
      key: "more",
      label: " ",
      run: () => this.turn(this.folded),
    });
    this.more.classList.add("refs-details-more");
    this.more.hidden = true;
    this.element = el(
      doc,
      "div",
      "refs-details-text",
      this.head.element,
      this.note.element,
      this.prose,
      this.more,
    );
    this.prose.addEventListener("click", () => {
      // Whoever selects words wants them, not more of them.
      if (this.folded && !selectedIn(this.prose)) this.turn(true);
    });
  }

  use(described: Described) {
    this.shown = described;
    const { abstract } = described;
    const job = jobFor(abstract, "abstract");
    if (job !== this.job) {
      this.unwatch?.();
      this.job = job;
      this.unwatch = job && translator.watch(job, () => this.told());
    }
    this.paint();
  }

  dispose() {
    this.unwatch?.();
    this.unwatch = this.job = undefined;
  }

  /** What is read at the moment, for the clipboard. */
  get text() {
    const { job, shown } = this;
    return job?.state === "done" && job.shown
      ? job.text
      : shown.abstract || (shown.printed ?? "");
  }

  private told() {
    this.paint();
    // A translation can be longer, and the card has to stay in the window.
    this.resized();
  }

  private paint() {
    const { doc, job, shown, prose } = this;
    const { abstract, printed, asking, source, reason } = shown;
    const running = !!job && isRunning(job);
    const translated = job?.state === "done" && job.shown;
    const partial = running ? job.partial : "";
    // What is below stays where it is while the first words come in.
    if (!partial) prose.style.minHeight = "";
    else if (!prose.style.minHeight)
      prose.style.minHeight = `${prose.getBoundingClientRect().height}px`;
    const any = !!(abstract || printed || asking);
    this.element.hidden = !any && !reason;
    const link = (key: string, label: string, run: () => void) =>
      button(doc, { kind: "link", key, label, run });
    const service = translated ? serviceName(job.service) : "";
    this.head.show(
      [
        !!abstract,
        !!printed,
        asking,
        source,
        !!job,
        running,
        translated,
      ].concat(service),
      () => {
        if (!any) return [];
        const label = el(
          doc,
          "b",
          "",
          getString(
            abstract || asking
              ? "popup-abstract-label"
              : "popup-citation-label",
          ),
        );
        if (abstract && source)
          label.title = getString("card-from", {
            args: { source: sourceName(source) },
          });
        const end: Child[] =
          abstract || printed
            ? [
                service && el(doc, "span", "", service),
                el(doc, "span", "refs-space"),
                translated &&
                  link(
                    "again",
                    getString("translate-again"),
                    () => void translator.start(job, { again: true }),
                  ),
                job &&
                  link(
                    "translate",
                    getString(
                      running
                        ? "translate-stop"
                        : translated
                          ? "popup-original"
                          : "popup-translate",
                    ),
                    () => this.press(job),
                  ),
                link("copy", getString("popup-copy"), () =>
                  copyWords(this.text),
                ),
              ]
            : [el(doc, "span", "", getString("card-asking"))];
        return [label, ...end];
      },
    );
    const words = job ? (running ? progressText(job) : endingText(job)) : "";
    const other = !!job && canSwitch(job);
    const swapped = running && job.swapped;
    // A count that changes every second is not read out each time.
    if (running) this.note.element.removeAttribute("role");
    else this.note.element.setAttribute("role", "status");
    this.note.show([!!words, other, reason], () => [
      words ? this.words : reason && el(doc, "span", "", reason),
      other && switchButton(doc, job!),
    ]);
    this.words.textContent = swapped ? `${swappedText(job)} ${words}` : words;
    prose.lang = translated || partial ? job!.direction.to : "";
    if (!abstract) fill(prose, printed ? [el(doc, "p", "", printed)] : []);
    else
      fill(
        prose,
        paragraphs(doc, partial || this.text, !!(translated || partial)),
      );
  }

  private press(job: Job) {
    if (isRunning(job)) translator.stop(job);
    else if (job.state === "done") translator.show(job, !job.shown);
    else void translator.start(job);
  }

  // ---------- as much as there is room for ----------

  private turn(open: boolean) {
    setPref("abstractOpen", open);
    this.resized();
    if (!open && this.element.parentElement)
      this.element.parentElement.scrollTop = 0;
  }

  /**
   * Show whole lines only, as many as a card of this height has room for, and
   * say how many there are beyond them.
   */
  fold(most: number) {
    this.most = most;
    const { prose, more, element } = this;
    const card = element.closest(".refs-card") as HTMLElement | null;
    const body = element.parentElement;
    if (!card || !body) return;
    const { scrollTop } = body;
    prose.style.maxHeight = "";
    this.folded = false;
    more.hidden = true;
    const ends = this.shown.abstract ? linesOf(prose) : [];
    if (ends.length > FEWEST) {
      prose.hidden = true;
      const room = most - card.offsetHeight;
      const whole = ends.at(-1)!;
      if (whole > room) {
        more.hidden = false;
        const left = most - card.offsetHeight;
        const fits = ends.filter((end) => end <= left).length;
        const count = Math.max(FEWEST, fits);
        this.folded = !getPref("abstractOpen") && count < ends.length;
        if (this.folded) prose.style.maxHeight = `${ends[count - 1]}px`;
        more.lastElementChild!.textContent = this.folded
          ? getString("card-unfold", { args: { count: ends.length - count } })
          : getString("card-fold");
        more.setAttribute("aria-expanded", String(!this.folded));
      }
      prose.hidden = false;
    }
    prose.classList.toggle("is-folded", this.folded);
    body.scrollTop = scrollTop;
  }
}

/** Where each line of the text ends, counted from its top. */
function linesOf(prose: HTMLElement): number[] {
  const doc = prose.ownerDocument!;
  const { top } = prose.getBoundingClientRect();
  const walker = doc.createTreeWalker(prose, 4 /* text */);
  const range = doc.createRange();
  const ends: number[] = [];
  while (walker.nextNode()) {
    range.selectNodeContents(walker.currentNode);
    for (const { bottom, height } of range.getClientRects?.() ?? []) {
      // The space between the lines belongs half to each of them.
      const end = bottom - top + height * 0.15;
      const last = ends.at(-1);
      if (!height) continue;
      if (last === undefined || end > last + height / 2) ends.push(end);
      else ends[ends.length - 1] = Math.max(last, end);
    }
  }
  return ends;
}

/** Models like to print words in bold; an abstract with two stars has them. */
const paragraphs = (doc: Document, text: string, translated: boolean) =>
  abstractParagraphs(
    translated ? text.replace(/\*\*([^*\n]+)\*\*/g, "$1") : text,
    { plainText: true },
  ).map(({ heading, text }) =>
    el(
      doc,
      "p",
      "",
      heading && el(doc, "strong", "", heading),
      heading && " ",
      text,
    ),
  );

/** Paragraphs that are the same as before stay, with what is selected there. */
function fill(target: HTMLElement, fresh: HTMLElement[]) {
  const old = [...target.children];
  let at = 0;
  while (old[at] && fresh[at]?.isEqualNode(old[at])) at++;
  for (const node of old.slice(at)) node.remove();
  target.append(...fresh.slice(at));
}

export const abstractCSS = `
.refs-details-section {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 22px;
  margin-block-start: 8px;
  color: var(--refs-note);
  font-size: var(--refs-font-small);
}
.refs-details-section > b { flex: none; }
.refs-details-section > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.refs-details-section > .refs-link { flex: none; }
.refs-details-progress { margin-block-end: 3px; color: var(--refs-note); font-size: var(--refs-font-small); font-variant-numeric: tabular-nums; }
.refs-details-progress > .refs-link { margin-inline-start: 9px; }
.refs-details-prose.is-folded { overflow: hidden; }
.refs-details-more { margin-block-start: 3px; font-size: var(--refs-font-small); }
`;
