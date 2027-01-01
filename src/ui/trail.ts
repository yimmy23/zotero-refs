import { itemSubject, refSubject, subjectTitle } from "../core/subject";
import type { Subject } from "../core/subject";
import type { RefItem } from "../core/types";
import { keysOf, workOf } from "../core/workKeys";
import { citingPapers, entryFor, papersRead } from "../model/citedWithin";
import { itemRef } from "../model/citations";
import { holdingOf, noteHolding } from "../model/holdings";
import { knownReferences } from "../model/references";
import { yearOfPaper } from "../model/timeline";
import type { Dot, Years } from "../model/timeline";
import { numberText } from "../utils/format";
import { guard } from "../utils/guard";
import { getString } from "../utils/locale";
import { captureLibrarySelection } from "../utils/window";
import { button } from "./buttons";
import { Details } from "./details";
import { el, take } from "./dom";
import { hueClass } from "./hues";
import { relationMark, statusMark } from "./marks";
import { Pane } from "./pane";
import { authorYear, journalOf, titleOf } from "./paperText";
import type { Relation } from "./sheet";
import { Timeline, timelineCSS } from "./timeline";
import { readingOf } from "./zest";

/** Papers of the library that are named in the column; more are counted. */
const CITERS = 30;
/** How far back one can go. */
const STEPS = 50;

/**
 * 引文脉络: what a paper builds on, who took it up afterwards and what of all
 * that is missing in the library. The three lists are the ones of the side
 * pane, here as a table below a line of time, with one paper in full beside
 * it. From each paper the trail goes on to the next one.
 */
export class Trail {
  readonly element: HTMLElement;
  private readonly title: HTMLElement;
  private readonly back: HTMLButtonElement;
  private readonly show: HTMLButtonElement;
  private readonly legend: HTMLElement;
  private readonly aside: HTMLElement;
  private readonly empty: HTMLElement;
  private readonly line: Timeline;
  private readonly pane: Pane;
  private details?: Details;
  private subject?: Subject;
  /** The paper itself, as a row of a list would have it. */
  private own?: RefItem;
  private chosen?: RefItem;
  private years?: Years;
  private readonly steps: Subject[] = [];
  private said = "";

  constructor(
    private readonly doc: Document,
    private readonly host: {
      /** Papers are opened and selected in this window of Zotero. */
      main(): _ZoteroTypes.MainWindow;
      /** A paper of the library was chosen here. */
      chose?(item: Zotero.Item): void;
      /** It is about another paper now. */
      titled?(title: string): void;
    },
  ) {
    this.back = button(doc, {
      icon: "back",
      name: getString("trail-back"),
      run: () => this.goBack(),
    });
    this.show = button(doc, {
      icon: "reveal",
      name: getString("do-reveal"),
      run: () => this.reveal(),
    });
    this.title = el(doc, "span", "refs-trail-paper");
    this.legend = el(doc, "div", "refs-trail-legend");
    this.aside = el(doc, "aside", "refs-trail-aside");
    this.empty = el(
      doc,
      "div",
      "refs-blank",
      el(doc, "b", "", getString("trail-empty")),
      el(doc, "p", "", getString("trail-empty-hint")),
    );
    this.line = new Timeline(doc, {
      pick: ({ ref, relation }) => this.pane.point(relation, ref),
      limit: (years) => this.limit(years),
    });
    this.pane = new Pane(doc, {
      main: host.main,
      follow: (ref) => this.follow(ref),
      choose: (ref) => this.choose(ref),
      changed: () => this.paint(),
      years: () => this.years,
      unlimited: () => this.limit(undefined),
      identify: () => this.reveal(),
    });
    this.element = el(
      doc,
      "div",
      "refs-ui refs-trail",
      el(
        doc,
        "header",
        "refs-trail-bar",
        this.back,
        el(doc, "h1", "", getString("trail")),
        this.title,
        this.show,
      ),
      el(
        doc,
        "main",
        "refs-trail-main",
        el(doc, "div", "refs-trail-line", this.line.element, this.legend),
        this.pane.element,
      ),
      this.aside,
      this.empty,
    );
    this.paint();
  }

  // ---------- from paper to paper ----------

  open(item: Zotero.Item, entry?: string) {
    return this.go(itemSubject(item), entry);
  }

  isAbout(item: Zotero.Item) {
    return this.subject?.item?.id === item.id;
  }

  private async go(subject: Subject, entry?: string, back = false) {
    const last = this.subject;
    if (last?.key !== subject.key) {
      if (last && !back) {
        this.steps.push(last);
        if (this.steps.length > STEPS) this.steps.shift();
      }
      this.subject = subject;
      this.own = subject.ref ?? itemRef(subject.item!);
      if (subject.item) noteHolding(this.own, subject.item);
      this.chosen = this.years = undefined;
      this.pane.show(subject);
      this.host.titled?.(subjectTitle(subject));
      if (subject.item) this.host.chose?.(subject.item);
    }
    this.look();
    this.paint();
    if (entry) await this.pane.turn("references", entry);
  }

  private goBack() {
    const before = this.steps.pop();
    if (before) void this.go(before, undefined, true);
  }

  private follow(ref: RefItem) {
    const { subject } = this;
    if (!subject) return;
    const item = holdingOf(ref)?.item;
    const next = item ? itemSubject(item) : refSubject(ref, subject.libraryID);
    if (next) void this.go(next);
  }

  private reveal() {
    const item = this.subject?.item;
    if (!item) return;
    const main = this.host.main();
    void captureLibrarySelection(main.document)(item.id)
      .then(() => main.focus())
      .catch((error: unknown) =>
        ztoolkit.log("[trail] the item can't be shown", error),
      );
  }

  // ---------- the lists ----------

  private choose(ref?: RefItem) {
    if (ref === this.chosen) return;
    this.chosen = ref;
    this.look();
    this.paint();
    const item = ref && holdingOf(ref)?.item;
    if (item) this.host.chose?.(item);
  }

  private limit(years?: Years) {
    if (String(years) === String(this.years)) return;
    this.years = years;
    this.pane.limited();
    this.paint();
  }

  /**
   * One dot for a paper, whichever lists have it: a recommendation is often
   * one of the references, too. The first list that has it gives the colour.
   * `drawn` leads from each row of a later list to the dot that stands for it.
   */
  private dots() {
    const dots: Array<Dot<Relation>> = [];
    const drawn = new Map<RefItem, RefItem>();
    const known = new Map<string, RefItem>();
    for (const { relation, refs } of this.pane.lists()) {
      const fresh: Array<[name: string, ref: RefItem]> = [];
      for (const ref of refs) {
        const item = holdingOf(ref)?.item;
        const names = keysOf(workOf(ref));
        if (item) names.push(`item:${item.id}`);
        const twin = names.map((name) => known.get(name)).find(Boolean);
        if (twin) drawn.set(ref, twin);
        else dots.push({ ref, relation, held: !!item });
        for (const name of names) fresh.push([name, twin ?? ref]);
      }
      // Rows of one list are all drawn, as the table shows them all.
      for (const [name, ref] of fresh)
        if (!known.has(name)) known.set(name, ref);
    }
    return { dots, drawn };
  }

  private paint() {
    // The lists report while they are being made.
    if (!this.pane) return;
    const { doc, subject, own, legend, element } = this;
    element.classList.toggle("is-empty", !subject);
    this.back.hidden = !this.steps.length;
    this.show.hidden = !subject?.item;
    if (!subject || !own) return;
    this.title.textContent = [authorYear(own), journalOf(own)]
      .filter(Boolean)
      .join(" · ");
    this.title.title = titleOf(own) ?? "";
    const { dots, drawn } = this.dots();
    this.line.show({
      dots,
      own: yearOfPaper(own),
      years: this.years,
      chosen: this.chosen && (drawn.get(this.chosen) ?? this.chosen),
    });
    const counts = this.pane.lists().map(({ relation, refs, total }) => {
      const placed = refs.length;
      const dated = refs.filter((ref) => yearOfPaper(ref)).length;
      return { relation, placed, dated, total };
    });
    const said = JSON.stringify([counts, this.years]);
    if (said === this.said) return;
    this.said = said;
    const { years } = this;
    legend.replaceChildren(
      ...counts
        .filter(({ placed }) => placed)
        .map(({ relation, placed, dated, total = 0 }) => {
          const mark = el(
            doc,
            "span",
            "",
            relationMark(doc, relation),
            `${getString(`tab-${relation}`)} `,
            el(
              doc,
              "b",
              "",
              total > placed
                ? `${numberText(placed)} / ${numberText(total)}`
                : numberText(placed),
            ),
          );
          if (dated < placed)
            mark.title = getString("trail-undated", {
              args: { count: placed - dated },
            });
          return mark;
        }),
      el(
        doc,
        "span",
        "",
        el(doc, "span", `refs-dot ${hueClass("gray")}`),
        getString("trail-held"),
      ),
      el(
        doc,
        "span",
        "",
        el(doc, "span", `refs-dot is-hollow ${hueClass("gray")}`),
        getString("trail-absent"),
      ),
      el(doc, "span", "refs-space"),
      years
        ? button(doc, {
            kind: "link",
            label: getString("trail-years", {
              args: {
                years:
                  years[0] === years[1]
                    ? String(years[0])
                    : `${years[0]}–${years[1]}`,
              },
            }),
            run: () => this.limit(undefined),
          })
        : el(doc, "span", "refs-trail-hint", getString("trail-drag")),
    );
  }

  // ---------- one paper in full ----------

  private look() {
    const { doc, aside, own, chosen, pane } = this;
    this.details?.dispose();
    this.details = undefined;
    const ref = chosen ?? own;
    const place = pane.place;
    if (!ref || !place) return aside.replaceChildren();
    this.details = new Details(doc, ref, {
      place: chosen
        ? place
        : // It is the paper in view itself.
          {
            ...place,
            follow: undefined,
            mentions: undefined,
            reason: undefined,
            correct: undefined,
          },
      resized: guard("trail.citers", () => this.citers(ref)),
    });
    aside.replaceChildren(
      this.details.element,
      el(doc, "section", "refs-trail-citers"),
    );
    this.citers(ref);
  }

  /** Who else in the library cites it, and how much of it was read. */
  private citers(ref: RefItem) {
    const { doc, aside, subject } = this;
    const box = aside.querySelector(".refs-trail-citers");
    if (!box || !subject) return;
    const { libraryID } = subject;
    const found = citingPapers(ref, libraryID).filter(
      (id) => id !== holdingOf(ref)?.item?.id,
    );
    const read = papersRead(libraryID);
    const papers = found
      .map((id) => Zotero.Items.get(id) as Zotero.Item | false)
      .flatMap((item) =>
        item && !item.deleted ? [{ item, ref: itemRef(item) }] : [],
      )
      .sort((a, b) => Number(b.ref.year ?? 0) - Number(a.ref.year ?? 0));
    const key = JSON.stringify([read, papers.map(({ item }) => item.id)]);
    if (box.getAttribute("data-key") === key) return;
    box.setAttribute("data-key", key);
    const wanted = new Set(keysOf(workOf(ref)));
    // Without any list that was read there is nothing to say.
    (box as HTMLElement).hidden = !read;
    box.replaceChildren(
      el(
        doc,
        "h3",
        "",
        el(
          doc,
          "b",
          "",
          getString("trail-citers", { args: { count: papers.length } }),
        ),
        el(doc, "span", "", getString("trail-read", { args: { count: read } })),
      ),
      ...papers.slice(0, CITERS).map(({ item, ref: paper }) => {
        const reading = readingOf(item);
        const words = [authorYear(paper), titleOf(paper)]
          .filter(Boolean)
          .join(" · ");
        const line = el(
          doc,
          "button",
          "refs-trail-citer",
          reading
            ? statusMark(doc, reading)
            : el(doc, "span", `refs-status ${hueClass("gray")}`),
          el(doc, "span", "", words),
        );
        line.type = "button";
        line.title = words;
        line.addEventListener("click", (event: MouseEvent) => {
          take(event);
          void this.toCitation(item, ref, wanted);
        });
        return line;
      }),
    );
  }

  /** The paper that cites it, at the entry where it does. */
  private async toCitation(
    item: Zotero.Item,
    ref: RefItem,
    wanted: ReadonlySet<string>,
  ) {
    const own = holdingOf(ref)?.item;
    const list = (await knownReferences(item))?.refs ?? [];
    const entry =
      (own && entryFor(own, list)) ??
      list
        .map((one) => keysOf(workOf(one)))
        .find((keys) => keys.some((key) => wanted.has(key)))?.[0];
    await this.open(item, entry);
  }

  focus() {
    this.pane.focus();
  }

  dispose() {
    this.details?.dispose();
    this.line.dispose();
    this.pane.dispose();
    this.element.remove();
  }
}

export const trailCSS = `
${timelineCSS}.refs-trail {
  display: grid;
  grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) 24.3em;
  height: 100%;
  color: var(--fill-primary);
  font-size: var(--zotero-font-size, 13px);
}
.refs-trail [hidden] { display: none; }
.refs-trail-bar {
  display: flex;
  grid-column: 1 / -1;
  align-items: center;
  gap: 2px;
  min-width: 0;
  min-height: 38px;
  padding: 0 8px 0 14px;
  border-block-end: 1px solid var(--fill-quarternary);
}
.refs-trail-bar > h1 { flex: none; margin: 0 7px 0 0; font-size: 1.077em; font-weight: 600; }
.refs-trail-bar > .refs-button:first-child { margin-inline-start: -7px; }
.refs-trail-paper { min-width: 0; margin-inline-end: 4px; overflow: hidden; color: var(--refs-note); text-overflow: ellipsis; white-space: nowrap; }
.refs-trail-main { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
.refs-trail-line { flex: none; padding: 9px 14px 6px; border-block-end: 1px solid var(--fill-quarternary); }
.refs-trail-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 14px; color: var(--refs-note); font-size: var(--refs-font-small); line-height: 1.42; }
.refs-trail-legend > span > .refs-dot { margin-inline-end: 5px; }
.refs-trail-legend b { color: var(--fill-primary); font-weight: 500; font-variant-numeric: tabular-nums; }
.refs-dot.is-hollow { box-sizing: border-box; border: 1.5px solid var(--refs-mark); background: none; }
.refs-trail .refs-pane { display: flex; flex: 1; flex-direction: column; min-height: 0; padding: 6px 14px; }
.refs-trail .refs-scroller { flex: 1; min-height: 0; max-height: none; }
.refs-trail .refs-pane > :not(.refs-scroller) { flex: none; }
.refs-trail-aside {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 12px 13px;
  border-inline-start: 1px solid var(--fill-quarternary);
  overflow: hidden auto;
}
.refs-trail-aside > .refs-details { flex: none; }
.refs-trail-aside .refs-details-body { overflow: visible; mask-image: none; }
.refs-trail-citers { margin: 12px -13px 0; padding: 9px 13px 0; border-block-start: 1px solid var(--fill-quarternary); }
.refs-trail-citers > h3 { display: flex; gap: 8px; align-items: baseline; margin: 0 0 3px; font-size: inherit; }
.refs-trail-citers > h3 > b { font-weight: 600; }
.refs-trail-citers > h3 > span { margin-inline-start: auto; color: var(--refs-note); font-size: var(--refs-font-small); font-weight: 400; }
.refs-trail-citer {
  appearance: none;
  display: flex;
  align-items: center;
  gap: 7px;
  box-sizing: border-box;
  width: calc(100% + 12px);
  min-height: 25px;
  margin: 0 -6px;
  padding: 0 6px;
  border: 0;
  border-radius: 5px;
  background: none;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: default;
}
.refs-trail-citer:hover { background-color: var(--fill-quinary); }
.refs-trail-citer > span:last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.refs-trail > .refs-blank { grid-column: 1 / -1; padding: 14px; }
.refs-trail.is-empty > :is(.refs-trail-main, .refs-trail-aside), .refs-trail:not(.is-empty) > .refs-blank { display: none; }
@media (max-width: 820px) { .refs-trail { grid-template-columns: minmax(0, 1fr) 17em; } }
`;
