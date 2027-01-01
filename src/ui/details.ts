import { abstractParagraphs } from "../core/abstractText";
import { authorFamilyName } from "../core/authorNames";
import { popupLinks } from "../core/popupMetadata";
import { cleanText } from "../core/text";
import type { RefItem } from "../core/types";
import { holdingOf } from "../model/holdings";
import { tell } from "../model/list";
import { infoOf, watchPaper } from "../model/paperInfo";
import type { PaperInfo, PaperTag } from "../model/paperInfo";
import { numberText } from "../utils/format";
import { getString } from "../utils/locale";
import { clearTimeout, setTimeout } from "../utils/window";
import {
  addPapers,
  canEdit,
  copyPapers,
  copyWords,
  findEntry,
  hasPDF,
  isLocated,
  openPage,
  openPaper,
  paperMenu,
  revealPaper,
  run,
} from "./actions";
import type { Place } from "./actions";
import { button } from "./buttons";
import type { ButtonOptions } from "./buttons";
import { el, isCommand, selectedIn, take } from "./dom";
import type { Child } from "./dom";
import { icon } from "./icons";
import { label, statusMark } from "./marks";
import { openMenu, shortcut } from "./menu";
import { slotOf } from "./paperRow";
import { Part } from "./part";
import { printedOf, sourceName, titleOf } from "./paperText";
import { canTranslate, Translation } from "./translation";
import {
  annotationsOf,
  journalLabels,
  readingOf,
  showInZest,
  zestShows,
} from "./zest";

/**
 * One paper with everything that is known about it, for the card beside a
 * list and the right column of the workbench. It is there at once with what
 * the list knows, and grows as the sources answer.
 */
export interface DetailsOptions {
  place: Place;
  /** Put it away. A column stays where it is and has no button for that. */
  close?(): void;
  /** It may be higher or lower than before. */
  resized?(): void;
}

/** Authors named in the first line. The rest are only said to exist. */
const NAMED = 3;
/** The user's tags shown; more would push the abstract out of sight. */
const TAGS = 6;

export class Details {
  readonly element: HTMLElement;
  private readonly title: Part;
  private readonly byline: Part;
  private readonly facts: Part;
  private readonly reason: Part;
  private readonly text: Part;
  private readonly links: Part;
  private readonly actions: Part;
  private readonly heading = new Translation(() => this.update());
  private readonly abstract = new Translation(() => this.update());
  private readonly copy: HTMLButtonElement;
  private readonly stop: () => void;
  private copied?: number;

  constructor(
    private readonly doc: Document,
    readonly ref: RefItem,
    private readonly options: DetailsOptions,
  ) {
    const { place, close } = options;
    const part = (tag: "div" | "h3", name: string) =>
      new Part(el(doc, tag, `refs-details-${name}`));
    this.title = part("h3", "title");
    this.byline = part("div", "byline");
    this.facts = part("div", "facts");
    this.reason = part("div", "reason");
    this.text = part("div", "text");
    this.links = part("div", "links");
    this.actions = part("div", "actions");
    this.copy = button(doc, {
      icon: "copy",
      name: getString("row-copy"),
      run: () => this.copyCitation(),
    });
    const tools = el(doc, "div", "refs-details-tools", this.copy);
    if (close)
      tools.append(
        button(doc, { icon: "close", name: getString("close"), run: close }),
      );
    this.element = el(
      doc,
      "div",
      "refs-details",
      el(doc, "div", "refs-details-head", this.title.element, tools),
      // Only this part scrolls: what can be done stays in sight.
      el(
        doc,
        "div",
        "refs-details-body",
        this.byline.element,
        this.facts.element,
        this.reason.element,
        this.text.element,
      ),
      this.links.element,
      this.actions.element,
    );
    this.title.element.addEventListener("click", (event: MouseEvent) => {
      if (!isCommand(event)) return;
      take(event);
      void this.heading.toggle();
    });
    this.element.addEventListener("contextmenu", (event: MouseEvent) => {
      take(event);
      const words = selectedIn(this.element);
      const copy = {
        label: getString("do-copy-words"),
        icon: "copy" as const,
        run: () => copyWords(words),
      };
      openMenu(
        doc,
        [...(words ? [copy, null] : []), ...paperMenu(place, [ref])],
        event,
      );
    });
    this.stop = watchPaper(ref, (news) => {
      this.update();
      if (news) tell(place.list, "facts");
    });
    this.update();
  }

  dispose() {
    this.stop();
    clearTimeout(this.copied);
  }

  /** Bring it up to what is known by now. */
  update() {
    const known = infoOf(this.ref);
    this.showTitle(known);
    this.showAuthors(known);
    this.showFacts(known);
    this.showText(known);
    this.showLinks(known);
    this.showActions();
    this.options.resized?.();
  }

  /** The citation goes to the clipboard, and the button says so. */
  copyCitation() {
    const { doc, copy } = this;
    copyPapers(this.options.place, [this.ref]);
    copy.replaceChildren(icon(doc, "check"));
    clearTimeout(this.copied);
    this.copied = setTimeout(
      () => copy.replaceChildren(icon(doc, "copy")),
      1400,
    );
  }

  // ---------- the parts ----------

  private showTitle({ info }: PaperInfo) {
    const { heading, title } = this;
    const known = titleOf(info);
    heading.use(known ?? printedOf(this.ref), scopeOf(this.ref, "title"));
    title.element.classList.toggle("is-printed", !known);
    title.element.title = canTranslate()
      ? getString("card-translate-tip", {
          args: { key: Zotero.isMac ? "⌘" : "Ctrl" },
        })
      : "";
    title.show(heading.text, () => [heading.text]);
  }

  private showAuthors(known: PaperInfo) {
    const { authors } = known.info;
    const lines = [bylineOf(known.info), rolesOf(known)].filter(Boolean);
    this.byline.element.title =
      authors.length > NAMED ? authors.join(", ") : "";
    this.byline.show(lines, () =>
      lines.map((line) => el(this.doc, "div", "", line)),
    );
  }

  private showFacts(known: PaperInfo) {
    const { info, citationSource, referenceSource, tags } = known;
    const { doc } = this;
    const { retracted, citationCount, referenceCount } = info;
    const ranks = journalLabels(info);
    const item = holdingOf(this.ref)?.item;
    const reading = item && readingOf(item);
    const notes = item ? annotationsOf(item) : 0;
    const { place } = this.options;
    const mentions = place.mentions?.(this.ref) ?? 0;
    const within = place.within?.(this.ref) ?? 0;
    this.facts.show(
      {
        retracted,
        ranks,
        cited: [citationCount, citationSource],
        references: [referenceCount, referenceSource],
        tags,
        reading,
        opens: zestShows(),
        notes,
        mentions,
        within,
      },
      () => [
        retracted &&
          label(doc, {
            text: getString("retracted-badge"),
            tip: getString("retracted-tip"),
            hue: "red",
          }),
        ...ranks.map((rank) => label(doc, rank)),
        this.figure("cited", citationCount, citationSource),
        this.figure("references", referenceCount, referenceSource),
        this.figure("mentions", mentions || undefined),
        this.figure("within", within || undefined),
        reading &&
          this.zest(
            "reading",
            item!,
            statusMark(doc, reading),
            getString(`reading-${reading.state}`),
          ),
        notes > 0 &&
          this.zest(
            "annotations",
            item!,
            getString("card-notes", { args: { count: notes } }),
          ),
        ...tags.slice(0, TAGS).map((tag) => this.tag(tag)),
        tags.length > TAGS &&
          label(doc, {
            text: `+${tags.length - TAGS}`,
            tip: tags
              .slice(TAGS)
              .map(({ text }) => text)
              .join(", "),
            hue: "gray",
          }),
      ],
    );
    const why = this.options.place.reason?.(this.ref);
    this.reason.show(why, () => [why]);
  }

  private figure(
    unit: "cited" | "references" | "mentions" | "within",
    count: number | undefined,
    source = "",
  ) {
    if (count === undefined) return undefined;
    const { doc } = this;
    const figure = el(
      doc,
      "span",
      "refs-figure",
      el(doc, "b", "", numberText(count)),
      el(doc, "span", "", getString(`card-${unit}`, { args: { count } })),
    );
    figure.title =
      unit === "mentions" || unit === "within"
        ? getString(`row-${unit}`, { args: { count } })
        : getString(unit === "cited" ? "tag-cited-tip" : "tag-refcount-tip", {
            args: { source: sourceName(source) },
          });
    return figure;
  }

  /** What Zest knows about the paper, and the way to it. */
  private zest(
    section: "reading" | "annotations",
    { id }: Zotero.Item,
    ...content: Child[]
  ) {
    const { doc } = this;
    const opens = zestShows();
    const mark = el(
      doc,
      opens ? "button" : "span",
      `refs-zest${opens ? " refs-link" : ""}`,
      ...content,
    );
    mark.dataset.key = section;
    if (opens)
      mark.addEventListener("click", (event: MouseEvent) => {
        take(event);
        this.options.close?.();
        void showInZest(id, section);
      });
    return mark;
  }

  private tag({ text, color }: PaperTag) {
    const { doc } = this;
    const tag = label(doc, { text, hue: "gray" });
    if (color) {
      // The colour the user gave it, exactly.
      const dot = el(doc, "span", "refs-dot");
      dot.style.backgroundColor = color;
      tag.prepend(dot);
    }
    return tag;
  }

  /** The abstract, or what the paper prints as long as there is none. */
  private showText({ info, abstractSource, asking }: PaperInfo) {
    const { doc, abstract } = this;
    abstract.use(
      abstractParagraphs(info.abstract ?? "", { plainText: true })
        .map(asLines)
        .join("\n\n"),
      scopeOf(this.ref, "abstract"),
    );
    const { text, on, busy, failed } = abstract;
    const printed =
      !text && !asking && this.ref.text && titleOf(info)
        ? printedOf(this.ref)
        : "";
    const translates = !!text && canTranslate();
    this.text.show(
      {
        text,
        printed,
        asking: asking && !text,
        abstractSource,
        translates,
        on,
        busy,
        failed,
      },
      () => {
        const copy = this.link("copy", getString("popup-copy"), () =>
          copyWords(text || printed),
        );
        if (printed)
          return [
            this.section("popup-citation-label", copy),
            el(doc, "p", "", printed),
          ];
        if (!text)
          return [
            asking &&
              this.section("popup-abstract-label", getString("card-asking")),
          ];
        const translate =
          translates &&
          this.link(
            "translate",
            getString(
              busy
                ? "popup-translating"
                : on
                  ? "popup-original"
                  : "popup-translate",
            ),
            () => void abstract.toggle(),
          );
        if (translate) translate.disabled = busy;
        return [
          this.section(
            "popup-abstract-label",
            failed
              ? getString("popup-translate-failed")
              : abstractSource &&
                  getString("card-from", {
                    args: { source: sourceName(abstractSource) },
                  }),
            copy,
            translate,
          ),
          ...abstractParagraphs(text, { plainText: true }).map(
            ({ heading, text }) =>
              el(
                doc,
                "p",
                "",
                heading && el(doc, "strong", "", heading),
                heading && " ",
                text,
              ),
          ),
        ];
      },
    );
  }

  private section(
    title: "popup-abstract-label" | "popup-citation-label",
    ...end: Child[]
  ) {
    const { doc } = this;
    return el(
      doc,
      "div",
      "refs-details-section",
      el(doc, "b", "", getString(title)),
      el(doc, "span", "refs-space"),
      ...end.map((child) =>
        typeof child === "string" && child ? el(doc, "span", "", child) : child,
      ),
    );
  }

  private link(key: string, label: string, run: () => void) {
    return button(this.doc, { kind: "link", key, label, run });
  }

  private showLinks({ info }: PaperInfo) {
    const links = popupLinks(info);
    this.links.show(links, () =>
      links.map(({ kind, url }) => {
        const link = this.link(kind, getString(`popup-link-${kind}`), () =>
          Zotero.launchURL(url),
        );
        link.title = url;
        return link;
      }),
    );
  }

  private showActions() {
    const { doc, ref } = this;
    const { place } = this.options;
    const { follow, list } = place;
    const holding = holdingOf(ref);
    const item = holding?.item;
    const { kind } = slotOf(ref, {
      // It can be the paper in view itself.
      linkable: !!list.subject.item && list.subject.item !== item,
      editable: canEdit(list.subject.libraryID),
    });
    const pdf = !!item && hasPDF(item);
    const page = isLocated(place, ref) ? ref.page! + 1 : 0;
    const facts = [!!holding, item?.id, kind, pdf, page, !!follow];
    this.actions.show(facts, () => {
      const go = (action: () => Promise<void>) => () => run(place, action());
      const step = (key: string, options: ButtonOptions) =>
        button(doc, { ...options, key });
      const add = go(() => addPapers(place, [ref]));
      // What comes first depends on what the library says about the paper.
      const first: ButtonOptions = pdf
        ? {
            icon: "book",
            label: getString("do-open-pdf"),
            run: go(() => openPaper(place, ref)),
          }
        : item
          ? {
              icon: "reveal",
              label: getString("do-reveal"),
              run: go(() => revealPaper(place, ref)),
            }
          : kind === "unknown"
            ? {
                icon: "web",
                label: getString("do-open-page"),
                run: go(() => openPage(place, ref)),
              }
            : {
                icon: "plus",
                label: getString("do-add", { args: { count: 1 } }),
                run: add,
              };
      return [
        holding &&
          step("main", {
            ...first,
            kind: "main",
            disabled: kind === "working",
          }),
        kind === "link" &&
          step("link", {
            kind: "soft",
            icon: "link",
            label: getString("card-link"),
            tip: getString("row-link"),
            run: add,
          }),
        follow &&
          step("follow", {
            kind: "soft",
            icon: "next",
            label: getString("do-follow"),
            run: () => follow(ref),
          }),
        el(doc, "span", "refs-space"),
        page > 0 &&
          step("page", {
            icon: "page",
            label: getString("card-page", { args: { page } }),
            tip: getString("do-find-entry", {
              args: { number: place.number?.(ref) ?? "" },
            }),
            run: go(() => findEntry(place, ref)),
          }),
      ];
    });
  }
}

// ---------- words ----------

/** Names a text of a paper for good, whatever is learned about the paper. */
function scopeOf(ref: RefItem, kind: "title" | "abstract"): string {
  const { DOI, PMID, arXiv } = ref.identifiers;
  const id = DOI?.toLowerCase() || PMID || arXiv || ref.title || ref.text;
  return JSON.stringify([id, ref.year, kind]);
}

const asLines = ({ heading, text }: { heading?: string; text: string }) =>
  heading ? `${heading}: ${text}` : text;

const isHan = (name: string) => /^[\p{Script=Han}·\s]+$/u.test(name);

const listOf = (names: string[]) =>
  names.join(names.every(isHan) ? "、" : ", ");

/** "Reck, Rodríguez-Abreu, Robinson et al. · 2016 · NEJM" */
function bylineOf(info: RefItem): string {
  const { authors, authorsTruncated, year, primaryVenue } = info;
  const names = listOf(
    authors
      .slice(0, NAMED)
      .map((author) => authorFamilyName(author) || cleanText(author)),
  );
  const more = authors.length > NAMED || authorsTruncated;
  return [
    names && more ? getString("card-authors", { args: { names } }) : names,
    year,
    primaryVenue,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Who answers for the work, as far as a source or the byline tells. */
function rolesOf(known: PaperInfo): string {
  const { info, firstAuthors, correspondingAuthors, lastAuthors } = known;
  const role = (
    label:
      | "popup-cofirst-authors-label"
      | "popup-corresponding-authors-label"
      | "popup-last-listed-author-label",
    names: string[],
  ) => `${getString(label)} ${listOf(names)}`;
  return [
    !known.firstAuthorsByOrder &&
      firstAuthors.length > 1 &&
      role("popup-cofirst-authors-label", firstAuthors),
    correspondingAuthors.length
      ? role("popup-corresponding-authors-label", correspondingAuthors)
      : // Up to three authors are all named in the line above.
        lastAuthors.length > 0 &&
        info.authors.length > NAMED &&
        role("popup-last-listed-author-label", lastAuthors),
  ]
    .filter(Boolean)
    .join(" · ");
}

export const detailsCSS = `
.refs-details {
  display: flex;
  flex-direction: column;
  min-height: 0;
  color: var(--fill-primary);
  font-size: var(--zotero-font-size, 13px);
  line-height: 1.46;
  overflow-wrap: anywhere;
}
.refs-details [hidden] { display: none; }
.refs-details-head { display: flex; flex: none; align-items: flex-start; gap: 6px; }
.refs-details-title {
  flex: 1;
  min-width: 0;
  max-height: 9.8em;
  margin: 0;
  overflow: hidden auto;
  font-size: calc(var(--zotero-font-size, 13px) * 1.077);
  font-weight: 600;
  line-height: 1.4;
}
.refs-details-title.is-printed { font-weight: 400; }
.refs-details-tools { display: flex; flex: none; margin-block-start: -3px; margin-inline-end: -6px; }
/* Text that goes on below the edge fades out instead of being cut in half. */
.refs-details-body {
  flex: 0 1 auto;
  min-height: 0;
  margin-inline-end: -11px;
  padding-block-end: 9px;
  padding-inline-end: 11px;
  overflow: hidden auto;
  mask-image: linear-gradient(to top, transparent, #000 10px);
}
.refs-details :is(.refs-details-title, .refs-details-byline, p) { user-select: text; cursor: text; }
.refs-details-byline { margin-block-start: 3px; color: var(--refs-note); font-size: var(--refs-font-small); }
.refs-details-facts { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin: 8px 0 9px; }
.refs-details-facts .refs-dot { margin-inline-end: 5px; }
.refs-figure { display: inline-flex; align-items: baseline; gap: 4px; margin-inline-end: 7px; }
.refs-figure:not(:first-child) { margin-inline-start: 5px; }
.refs-figure > b { font-size: calc(var(--zotero-font-size, 13px) * 1.154); line-height: 18px; font-variant-numeric: tabular-nums; }
.refs-figure > span { color: var(--refs-note); font-size: var(--refs-font-small); }
.refs-zest { display: inline-flex; align-items: center; gap: 5px; margin-inline-end: 7px; font-size: var(--refs-font-small); }
.refs-details-reason { margin-block-end: 7px; color: var(--refs-note); font-size: var(--refs-font-small); }
.refs-details-section {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 22px;
  margin-block-start: 7px;
  color: var(--refs-note);
  font-size: var(--refs-font-small);
}
.refs-details p { margin: 0; line-height: 1.6; }
.refs-details p + p { margin-block-start: 5px; }
.refs-details-links { display: flex; flex: none; flex-wrap: wrap; gap: 2px 12px; font-size: var(--refs-font-control); }
.refs-details-actions {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-height: 24px;
  margin-block-start: 10px;
  padding-block-start: 10px;
  border-block-start: 1px solid var(--fill-quinary);
}
`;
