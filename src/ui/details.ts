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
import { abstractCSS, AbstractView } from "./abstractView";
import { button } from "./buttons";
import type { ButtonOptions } from "./buttons";
import { el, isCommand, selectedIn, take } from "./dom";
import type { Child } from "./dom";
import { icon } from "./icons";
import { label, statusMark } from "./marks";
import { openMenu, shortcut } from "./menu";
import { slotOf } from "./paperRow";
import { Part } from "./part";
import {
  citedText,
  journalOf,
  printedOf,
  sourceName,
  titleOf,
} from "./paperText";
import { TitleTranslation, titleTranslationCSS } from "./titleTranslation";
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

/** The user's tags shown; more would push the abstract out of sight. */
const TAGS = 6;
/** First and corresponding authors that are named, and letters for them. */
const NAMED = 2;
const ROOM = 42;
/** Letters of the name of a journal that fit beside the year. */
const JOURNAL = 46;
/** Titles that are translated together with the one in view. */
const NEXT = 24;

export class Details {
  readonly element: HTMLElement;
  private readonly title: Part;
  private readonly byline: Part;
  private readonly venue: Part;
  private readonly facts: Part;
  private readonly reason: Part;
  private readonly mine: Part;
  private readonly links: Part;
  private readonly actions: Part;
  private readonly translation: TitleTranslation;
  private readonly abstract: AbstractView;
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
    this.venue = part("div", "venue");
    this.facts = part("div", "facts");
    this.reason = part("div", "reason");
    this.mine = part("div", "mine");
    this.translation = new TitleTranslation(doc, {
      next: () => this.nextTitles(),
      resized: () => options.resized?.(),
    });
    this.abstract = new AbstractView(doc, () => options.resized?.());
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
        this.translation.element,
        this.byline.element,
        this.venue.element,
        this.facts.element,
        this.mine.element,
        this.reason.element,
        this.abstract.element,
      ),
      el(
        doc,
        "div",
        "refs-details-foot",
        this.actions.element,
        this.links.element,
      ),
    );
    this.title.element.addEventListener("click", (event: MouseEvent) => {
      if (!isCommand(event)) return;
      take(event);
      this.translation.toggle();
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
    this.translation.dispose();
    this.abstract.dispose();
    clearTimeout(this.copied);
  }

  /** Bring it up to what is known by now. */
  update() {
    const known = infoOf(this.ref);
    this.showTitle(known);
    this.showAuthors(known);
    this.showVenue(known);
    this.showFacts(known);
    this.showText(known);
    this.showLinks(known);
    this.showActions();
    this.options.resized?.();
  }

  /** The card may be so high, and no higher. */
  fold(most: number) {
    this.abstract.fold(most);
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

  private showTitle({ info, titleTranslation }: PaperInfo) {
    const { title, translation } = this;
    const known = titleOf(info);
    const text = known ?? printedOf(this.ref);
    translation.use({ text, known: !!known, own: titleTranslation });
    title.element.classList.toggle("is-printed", !known);
    title.element.title = translation.offers
      ? getString("card-translate-tip", {
          args: { key: Zotero.isMac ? "⌘" : "Ctrl" },
        })
      : "";
    title.show(text, () => [text]);
  }

  /** The list is mostly read from top to bottom. */
  private nextTitles(): string[] {
    const { place } = this.options;
    const refs = place.shown?.() ?? place.list.refs;
    const at = refs.indexOf(this.ref);
    return at < 0
      ? []
      : refs.slice(at + 1, at + 1 + NEXT).flatMap((ref) => titleOf(ref) ?? []);
  }

  /**
   * "1st Martin Reck   Corr. Julie Brahmer": who did the work and who answers
   * for it. Everyone else is in the tip.
   */
  private showAuthors(known: PaperInfo) {
    const { doc } = this;
    const { info, firstAuthors, correspondingAuthors, lastAuthors } = known;
    const { authors, authorsTruncated } = info;
    const alone = authors.length === 1 && !authorsTruncated;
    const first = firstAuthors.length ? firstAuthors : authors.slice(0, 1);
    const roles: [label: string, names: string[]][] = [
      [alone ? "" : getString("card-first"), first],
    ];
    const both = first.map(cleanText).join("\n");
    if (alone) {
      // One name says it all.
    } else if (!correspondingAuthors.length)
      roles.push([getString("card-last"), lastAuthors]);
    else if (correspondingAuthors.map(cleanText).join("\n") === both)
      // Who did it also answers for it, and is named once.
      roles[0][0] = `${roles[0][0]} · ${getString("card-corresponding")}`;
    else roles.push([getString("card-corresponding"), correspondingAuthors]);
    const named = roles.filter(([, names]) => names.length);
    // Whole names as long as there is room for them in one line.
    const whole = named.flatMap(([, names]) => names.slice(0, NAMED)).join();
    const short = whole.length > ROOM ? familyOf : cleanText;
    const shown = named.map(([label, names]) => {
      const some = listOf(names.slice(0, NAMED).map(short));
      return [
        label,
        names.length > NAMED
          ? getString("card-authors", { args: { names: some } })
          : some,
      ];
    });
    this.byline.element.title = [listOf(authors), rolesOf(known)]
      .filter(Boolean)
      .join("\n");
    this.byline.show(shown, () =>
      shown.map(([label, names]) =>
        el(
          doc,
          "span",
          "refs-role",
          label && el(doc, "span", "", label),
          el(doc, "b", "", names),
        ),
      ),
    );
  }

  /** The name of a journal can be too long; the year is always there. */
  private showVenue({ info }: PaperInfo) {
    const { doc } = this;
    const { year, primaryVenue = "" } = info;
    // Its usual short form is better than a name that is cut off.
    const journal =
      primaryVenue && primaryVenue.length <= JOURNAL
        ? primaryVenue
        : journalOf(this.ref, info);
    this.venue.element.title = primaryVenue;
    this.venue.show([journal, year], () => [
      journal && el(doc, "span", "", journal),
      year && el(doc, "span", "", year),
    ]);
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
    const tip = (
      id: "tag-cited-tip" | "tag-refcount-tip",
      source: string | undefined,
    ) => getString(id, { args: { source: sourceName(source ?? "") } });
    const figures = [
      citationCount !== undefined && {
        text: citedText({ citationCount }),
        tip: [
          tip("tag-cited-tip", citationSource),
          referenceCount !== undefined &&
            `${tip("tag-refcount-tip", referenceSource)}: ${numberText(referenceCount)}`,
        ]
          .filter(Boolean)
          .join("\n"),
      },
      mentions > 0 && {
        text: getString("card-mentions", { args: { count: mentions } }),
        tip: getString("row-mentions", { args: { count: mentions } }),
      },
      within > 0 && {
        text: getString("card-within", { args: { count: within } }),
        tip: getString("row-within", { args: { count: within } }),
      },
    ].filter((one) => !!one);
    this.facts.show([retracted, ranks, figures], () => [
      retracted &&
        label(doc, {
          text: getString("retracted-badge"),
          tip: getString("retracted-tip"),
          hue: "red",
        }),
      ...ranks.map((rank) => label(doc, rank)),
      figures.length > 0 &&
        el(
          doc,
          "span",
          "refs-figures",
          ...figures.map(({ text, tip }) => {
            // The number is what the eye looks for.
            const [before, number = "", after] =
              text.split(/(\d[\d.,\s]*\d|\d)/);
            const figure = el(
              doc,
              "span",
              "",
              before,
              el(doc, "b", "", number),
              after,
            );
            figure.title = tip;
            return figure;
          }),
        ),
    ]);
    // What the user did with the paper has a line of its own.
    this.mine.show([tags, reading, zestShows(), notes], () => [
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
    ]);
    const why = this.options.place.reason?.(this.ref);
    this.reason.show(why, () => [why]);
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
  private showText({ info, abstractSource, asking, unverified }: PaperInfo) {
    const abstract = abstractParagraphs(info.abstract ?? "", {
      plainText: true,
    })
      .map(asLines)
      .join("\n\n");
    this.abstract.use({
      abstract,
      source: abstractSource,
      printed:
        !abstract && !asking && this.ref.text && titleOf(info)
          ? printedOf(this.ref)
          : "",
      asking: asking && !abstract,
      reason:
        unverified && !abstract && !asking
          ? getString("failed-verification")
          : "",
    });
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
        page > 0 &&
          step("page", {
            icon: "page",
            name: getString("do-find-entry", {
              args: { number: place.number?.(ref) ?? "" },
            }),
            run: go(() => findEntry(place, ref)),
          }),
      ];
    });
  }
}

// ---------- words ----------

const asLines = ({ heading, text }: { heading?: string; text: string }) =>
  heading ? `${heading}: ${text}` : text;

const isHan = (name: string) => /^[\p{Script=Han}·\s]+$/u.test(name);

const listOf = (names: string[]) =>
  names.join(names.every(isHan) ? "、" : ", ");

const familyOf = (author: string) =>
  authorFamilyName(author) || cleanText(author);

/** Who answers for the work, as far as a source or the byline tells. */
function rolesOf(known: PaperInfo): string {
  const { firstAuthors, correspondingAuthors, lastAuthors } = known;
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
    correspondingAuthors.length > 0 &&
      role("popup-corresponding-authors-label", correspondingAuthors),
    lastAuthors.length > 0 &&
      role("popup-last-listed-author-label", lastAuthors),
  ]
    .filter(Boolean)
    .join("\n");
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
.refs-details :is(.refs-details-title, .refs-details-translation > span, .refs-details-byline, .refs-details-venue, p) { user-select: text; cursor: text; }
/* One line for the people, or two where that is too narrow for both. */
.refs-details-byline { display: flex; flex-wrap: wrap; gap: 0 14px; margin-block-start: 7px; line-height: 1.5; white-space: nowrap; }
.refs-role { display: inline-flex; flex: 0 1 auto; align-items: baseline; gap: 5px; min-width: 0; max-width: 100%; }
.refs-role > span { flex: none; color: var(--refs-note); font-size: var(--refs-font-small); }
.refs-role > b { min-width: 0; overflow: hidden; font-size: var(--refs-font-control); font-weight: 500; text-overflow: ellipsis; }
.refs-details-venue { display: flex; gap: 8px; font-size: var(--refs-font-control); line-height: 1.5; white-space: nowrap; }
.refs-details-venue > :first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.refs-details-venue > :nth-child(2) { flex: none; font-variant-numeric: tabular-nums; }
:is(.refs-details-facts, .refs-details-mine) { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 5px; margin-block-start: 6px; }
.refs-details-mine .refs-dot { margin-inline-end: 5px; }
/* The figures stay together, so that none of them is left alone in a line. */
.refs-figures { display: inline-flex; flex-wrap: wrap; gap: 0 10px; color: var(--refs-note); font-size: var(--refs-font-small); line-height: 18px; white-space: nowrap; }
.refs-label:has(+ .refs-figures) { margin-inline-end: 4px; }
.refs-figures b { color: var(--fill-primary); font-weight: 600; font-variant-numeric: tabular-nums; }
.refs-zest { display: inline-flex; align-items: center; gap: 5px; margin-inline-end: 7px; font-size: var(--refs-font-small); }
.refs-details-reason { margin-block-start: 6px; color: var(--refs-note); font-size: var(--refs-font-small); }
.refs-details p { margin: 0; line-height: 1.6; }
.refs-details p + p { margin-block-start: 5px; }
.refs-details-foot {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
  min-height: 24px;
  margin-block-start: 1px;
  padding-block-start: 10px;
  border-block-start: 1px solid var(--fill-quinary);
}
.refs-details-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.refs-details-links { display: flex; flex-wrap: wrap; gap: 2px 12px; margin-inline-start: auto; font-size: var(--refs-font-control); }
${titleTranslationCSS}${abstractCSS}`;
