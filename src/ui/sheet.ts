import { formatReferences } from "../core/refExport";
import type { ExportFormat } from "../core/refExport";
import type { Subject } from "../core/subject";
import type { RefItem } from "../core/types";
import { keysOf, workOf } from "../core/workKeys";
import { arrange } from "../model/arrange";
import type { Arrangement, Knowledge, Only, Order } from "../model/arrange";
import {
  citationsKnown,
  citedWithin,
  onCitedWithin,
} from "../model/citedWithin";
import { holdingOf, takeStock } from "../model/holdings";
import { isDue } from "../model/list";
import type { Change, ListView, PaperList, Relation } from "../model/list";
import { isWithin } from "../model/years";
import type { Years } from "../model/years";
import { roughWidth } from "../utils/format";
import { getString } from "../utils/locale";
import {
  addPapers,
  canEdit,
  copyPapers,
  copyWords,
  findEntry,
  isAdding,
  looseOf,
  nextStep,
  openPaper,
  paperMenu,
  run,
} from "./actions";
import type { Place } from "./actions";
import { el, isCommand } from "./dom";
import type { IconName } from "./icons";
import { ListBox } from "./listbox";
import type { Chooser, Position, RowView } from "./listbox";
import { openMenu } from "./menu";
import type { MenuEntry } from "./menu";
import type { Notice, NoticeStack } from "./notices";
import { flashCopied } from "./paperRow";
import { citedText, searchText } from "./paperText";

export type { Relation };

export interface Step {
  label: string;
  icon?: IconName;
  disabled?: boolean;
  run(): void;
}

/** The line below the rows. */
export interface Foot {
  text: string;
  tip?: string;
  step?: Step;
}

/** Why there is no row to see, and the one step that changes that. */
export interface Blank {
  title: string;
  hint?: string;
  step?: Step & { main?: boolean };
}

/** Where sheets are shown: the side pane or the workbench. */
export interface SheetHost {
  readonly doc: Document;
  /** Papers are opened in the window and the library tab of this. */
  readonly element: HTMLElement;
  /** What scrolls, with the rows of the open sheet inside. */
  readonly scroller: HTMLElement;
  readonly notices: NoticeStack;
  /** Could the user see it at this moment? */
  visible(): boolean;
  row(ref: RefItem, place: Place): RowView;
  turnTo(sheet: Sheet): void;
  /** What is said about a sheet may be different now. */
  changed(sheet: Sheet): void;
  choose(ref: RefItem, by: Chooser): void;
  hover?(ref?: RefItem): void;
  /** Something else comes in front: put away what floats here. */
  clear?(): void;
  key?(event: KeyboardEvent): boolean;
  follow?(ref: RefItem): void;
  /** Let the user enter an identifier for the paper in view. */
  identify?(): void;
  /** The window of Zotero to open papers in, where that isn't this one. */
  main?(): _ZoteroTypes.MainWindow;
  /** All lists are wanted, not only the open one. */
  readonly eager?: boolean;
  /** Only papers of these years. */
  years?(): Years | undefined;
  /** Papers of all years again. */
  unlimited?(): void;
}

/** Is a paper of the list one of these, too? */
function isAmong(papers: readonly RefItem[], ref: RefItem): boolean {
  const item = holdingOf(ref)?.item;
  if (item) return papers.some(({ libItemID }) => libItemID === item.id);
  const keys = new Set(keysOf(workOf(ref)));
  return papers.some((paper) =>
    keysOf(workOf(paper)).some((key) => keys.has(key)),
  );
}

/** Where a list was when it was last on screen. */
const positions = new WeakMap<PaperList, Position<RefItem>>();

/** What the user put away above a list, until something else is to be said. */
const putAway = new WeakMap<PaperList, string>();

/**
 * One relation of the paper in view as the user has arranged it: the rows,
 * what is said about them and what can be done with them. The papers belong
 * to the model. The side pane and the workbench have sheets of their own,
 * which go from paper to paper and keep the order the user has chosen.
 */
export abstract class Sheet<L extends PaperList = PaperList> {
  readonly box: ListBox<RefItem>;
  /** The papers on screen, in that order. */
  rows: RefItem[] = [];
  /** What the user can do with them. */
  place?: Place;
  /** Is this the sheet on top? */
  open = false;
  order: Order;
  only: Only = "all";
  words = "";
  protected data?: L;
  protected view?: ListView;
  private deaf?: () => void;
  /** What was last said, or that there was nothing to say. */
  private warned = "";
  /** What a search goes through, as long as nothing new is known. */
  private readonly texts = new Map<RefItem, string>();
  /**
   * What the library had when the user chose to see only a part. A paper
   * that is added from here keeps its row: it can be seen to be done.
   */
  private readonly held = new Map<RefItem, boolean>();

  constructor(
    protected readonly host: SheetHost,
    readonly relation: Relation,
    /** The orders it can be in, the usual one first. */
    readonly orders: readonly Order[],
  ) {
    this.order = orders[0];
    this.box = new ListBox<RefItem>(
      host.doc,
      getString(`tab-${relation}`),
      {
        draw: (ref) => host.row(ref, this.place!),
        choose: (by, ref) => host.choose(ref, by),
        open: (ref) => this.openPaper(ref),
        act: (name, ref) => this.act(name, ref),
        menu: (at) => this.menu(at),
        hover: (ref) => host.hover?.(ref),
        key: (event) => this.key(event),
      },
      host.scroller,
    );
  }

  // ---------- one paper after another ----------

  protected abstract find(subject: Subject): L;
  /** Show the list in this view; load it where that is due. */
  protected abstract begin(data: L, view: ListView): void;
  protected abstract end(data: L, view: ListView): void;
  /** The user turned to this sheet. */
  protected abstract opened(data: L, view: ListView): void;
  /** The user turned to another one. */
  protected closed(_data: L, _view: ListView) {}

  /** More is known about who in the library cites what. */
  protected recounted(_data: L) {
    this.update("facts");
  }

  /** News about the list, before anything is drawn. */
  protected heard(_data: L, _change: Change) {}

  /** May the list be loaded for this view? */
  protected live(): boolean {
    return this.host.element.isConnected;
  }

  /** A paper came into view, or the same one once more. */
  show(subject: Subject) {
    const data = this.find(subject);
    const other = data !== this.data;
    if (other) {
      this.leave();
      this.data = data;
      const view: ListView = {
        live: () => this.view === view && this.live(),
        update: (change) => this.update(change),
      };
      this.view = view;
      this.place = this.placeOf(data);
      const counted = () => {
        if (this.view === view) this.recounted(data);
      };
      this.deaf = onCitedWithin(counted);
      void citationsKnown(data.subject.libraryID).then(counted);
    }
    this.begin(data, this.view!);
    if (other && this.open) this.box.position = positions.get(data);
  }

  leave() {
    const { data, view } = this;
    if (!data || !view) return;
    this.remember();
    this.deaf?.();
    this.data = this.view = this.deaf = undefined;
    this.only = "all";
    this.words = this.warned = "";
    this.held.clear();
    this.texts.clear();
    this.put([]);
    this.place = undefined;
    this.end(data, view);
  }

  turn(open: boolean) {
    if (open === this.open) return;
    if (!open) this.remember();
    this.open = open;
    this.warned = "";
    const { data, view } = this;
    if (!data || !view) return;
    if (!open) return this.closed(data, view);
    this.opened(data, view);
    this.box.position = positions.get(data);
  }

  /** The place came in front of the user, or went out of sight. */
  sighted() {}

  dispose() {
    this.leave();
    this.box.dispose();
  }

  private remember() {
    if (!this.open || !this.data) return;
    const { position } = this.box;
    if (position) positions.set(this.data, position);
  }

  private update(change: Change) {
    const { data } = this;
    if (!data) return;
    if (change !== "status") this.texts.clear();
    this.heard(data, change);
    // Nobody sees the rows of a sheet that lies under another one.
    if (this.open && change !== "status") this.arrange(true);
    if ((this.open || this.host.eager) && change === "rows")
      void takeStock(data);
    if (this.open) this.warn(data);
    this.host.changed(this);
  }

  // ---------- the rows ----------

  /** Its place in the printed list. */
  protected number(_ref: RefItem): string {
    return "";
  }

  /** How often the paper in view mentions this one. */
  protected mentions(_ref: RefItem): number | undefined {
    return undefined;
  }

  /** Papers that are shown before the list itself. */
  protected ahead(_data: L): readonly RefItem[] {
    return [];
  }

  /** Headings before some of the rows. */
  protected heads(_rows: RefItem[]): Map<RefItem, HTMLElement> | undefined {
    return undefined;
  }

  /** What has to be done here; a source may have sorted the list already. */
  protected task(): Arrangement {
    const { order, only, words } = this;
    return { order, only, words };
  }

  private arrange(news: boolean) {
    const { data } = this;
    if (!data) return;
    const ahead = this.ahead(data);
    const known: Knowledge = {
      held: (ref) => {
        const known = this.held.get(ref);
        const holding = holdingOf(ref);
        if (known !== undefined || !holding) return known;
        this.held.set(ref, !!holding.item);
        return !!holding.item;
      },
      mentions: (ref) => this.mentions(ref),
      text: (ref) => {
        const known = this.texts.get(ref);
        if (known !== undefined) return known;
        const text = searchText(ref, this.number(ref));
        this.texts.set(ref, text);
        return text;
      },
    };
    const { order, only, words } = this;
    const others = ahead.length
      ? data.refs.filter((ref) => !isAmong(ahead, ref))
      : data.refs;
    const years = this.host.years?.();
    this.put(
      [
        ...arrange(ahead, { order, only, words }, known),
        ...arrange(others, this.task(), known),
      ].filter((ref) => !years || isWithin(ref, years)),
      news,
    );
  }

  private put(rows: RefItem[], news = true) {
    const { element } = this.box;
    this.rows = rows;
    const digits = Math.max(0, ...rows.map((ref) => this.number(ref).length));
    element.classList.toggle("is-unnumbered", !digits);
    element.style.setProperty(
      "--refs-number-width",
      `${Math.max(1.7, 0.6 + 0.53 * digits)}em`,
    );
    const cited = Math.max(0, ...rows.map((ref) => ref.citationCount ?? 0));
    element.style.setProperty(
      "--refs-cited-width",
      roughWidth(citedText({ citationCount: cited })).toFixed(1),
    );
    this.box.show(rows, this.heads(rows), news);
  }

  protected group(text: string) {
    return el(this.host.doc, "div", "refs-group", text);
  }

  /** The paper that goes by one of these names (core/workKeys). */
  named(names: string[]): RefItem | undefined {
    const { data } = this;
    return [...(data?.own ?? []), ...(data?.refs ?? [])].find((ref) =>
      keysOf(workOf(ref)).some((key) => names.includes(key)),
    );
  }

  /** Bring papers into view and choose them, whatever is shown now. */
  reveal(refs: RefItem[]) {
    this.host.turnTo(this);
    if (refs.some((ref) => !this.rows.includes(ref))) this.clear();
    this.box.select(...refs.filter((ref) => this.rows.includes(ref)));
  }

  // ---------- sort and narrow ----------

  /** Does the menu leave some of the papers out? */
  get filtered(): boolean {
    return this.only !== "all";
  }

  /** Is only a part of the list on screen? */
  get narrowed(): boolean {
    return this.filtered || !!this.words || !!this.host.years?.();
  }

  sort(order: Order) {
    this.order = order;
    this.again();
  }

  narrow(only: Only) {
    this.only = only;
    this.held.clear();
    this.again();
  }

  search(words: string) {
    if (words === this.words) return;
    this.words = words;
    this.again();
  }

  /** Show everything there is. */
  clear() {
    this.only = "all";
    this.words = "";
    this.host.unlimited?.();
    this.again();
  }

  /** Other years are wanted now. */
  limited() {
    if (!this.data) return;
    this.arrange(false);
    this.box.position = undefined;
    this.host.changed(this);
  }

  /** Everything that is known to be in it, whatever is on screen. */
  get papers(): readonly RefItem[] {
    const { data } = this;
    if (!data) return [];
    const ahead = this.ahead(data);
    return ahead.length
      ? [...ahead, ...data.refs.filter((ref) => !isAmong(ahead, ref))]
      : data.refs;
  }

  /** The user wants to see it in another way: from the top. */
  protected again() {
    if (!this.data) return;
    this.arrange(false);
    this.box.position = undefined;
    this.host.changed(this);
  }

  sortMenu(): MenuEntry[] {
    const only = (part: Only): MenuEntry => ({
      label: getString(`only-${part as "absent" | "held"}`),
      checked: this.only === part,
      run: () => this.narrow(this.only === part ? "all" : part),
    });
    return [
      ...this.orders
        .filter((order) => this.sorts(order))
        .map((order) => ({
          label: this.orderName(order),
          checked: order === this.order,
          run: () => this.sort(order),
        })),
      null,
      only("absent"),
      only("held"),
      ...this.filters(),
    ];
  }

  /** Is enough known for this order? */
  private sorts(order: Order): boolean {
    return (
      order !== "mentioned" ||
      order === this.order ||
      !!this.data?.refs.some((ref) => this.mentions(ref) !== undefined)
    );
  }

  protected orderName(order: Order): string {
    return getString(`order-${order}`);
  }

  /** Filters only this relation has. */
  protected filters(): MenuEntry[] {
    return [];
  }

  // ---------- what is said about it ----------

  /** How many papers there are, as far as anyone knows. */
  abstract count(): number | undefined;
  abstract foot(): Foot;
  abstract blank(): Blank;
  /** What a search in it goes through. */
  abstract searchHint(): string;
  protected abstract warning(data: L): Notice | undefined;

  get busy(): boolean {
    return !!this.data?.loading;
  }

  /** Is it loading, or will it be in a moment? */
  get coming(): boolean {
    return this.busy || (!!this.view && isDue(this.view));
  }

  /** A warning that was put away isn't repeated, also not after another list. */
  private warn(data: L) {
    const notice = this.warning(data);
    const said = notice ? `${notice.kind} ${notice.text}` : "none";
    if (said === this.warned) return;
    this.warned = said;
    const { notices } = this.host;
    if (putAway.get(data) !== said) putAway.delete(data);
    if (!notice || putAway.has(data)) return notices.hide("list");
    notices.show("list", {
      ...notice,
      closable: true,
      closed: () => putAway.set(data, said),
    });
  }

  /** A part of what is here, and the way back to all of it. */
  protected part(total: number): Foot {
    // With nothing left the place of the rows says so, and offers the same.
    if (!this.rows.length) return { text: "" };
    return {
      text: getString("foot-shown", {
        args: { shown: this.rows.length, total },
      }),
      step: { label: getString("show-all"), run: () => this.clear() },
    };
  }

  /** Nothing here matches what the user looks for. */
  protected unmatched(count: number): Blank {
    const { words, only } = this;
    return {
      title: getString("blank-unmatched"),
      hint: words
        ? getString("blank-unmatched-words", { args: { count, words } })
        : only === "all"
          ? getString("blank-years", { args: { count } })
          : getString(
              only === "held" ? "blank-only-held" : "blank-only-absent",
              {
                args: { count },
              },
            ),
      step: { label: getString("clear-filter"), run: () => this.clear() },
    };
  }

  protected retry(): Step {
    return {
      label: getString("retry"),
      icon: "refresh",
      run: () => this.refresh(),
    };
  }

  /** What is missing for the sources to know the paper. */
  protected fillIn(): Step | undefined {
    const { host, data } = this;
    if (!host.identify || !data?.subject.item) return undefined;
    return {
      label: getString("fill-in-doi"),
      icon: "edit",
      run: () => host.identify!(),
    };
  }

  // ---------- what can be done ----------

  /** Ask everyone again, past what is saved. */
  abstract refresh(): void;

  /** What else can be done to load the list. */
  protected readings(): MenuEntry[] {
    return [];
  }

  moreMenu(): MenuEntry[] {
    const { data, place, rows } = this;
    if (!data || !place) return [];
    const loose = looseOf(place, rows);
    const add: MenuEntry = {
      label: getString("do-add-all", { args: { count: loose.length } }),
      icon: "plus",
      disabled: !loose.length || data.loading || isAdding(data),
      run: () => this.start((place) => addPapers(place, loose, { all: true })),
    };
    return [
      ...(canEdit(data.subject.libraryID) ? [add] : []),
      {
        label: this.narrowed
          ? getString("do-copy-shown", { args: { count: rows.length } })
          : getString("do-copy-list"),
        icon: "copy",
        disabled: !rows.length,
        lines: () =>
          (["text", "markdown", "csv"] as const).map((format) => ({
            label: getString(`copy-${format}`),
            run: () => this.copyAll(format),
          })),
      },
      null,
      {
        label: getString(`do-reread-${this.relation}`),
        icon: "refresh",
        disabled: data.loading,
        run: () => this.refresh(),
      },
      ...this.readings(),
    ];
  }

  private copyAll(format: ExportFormat) {
    const { rows } = this;
    copyWords(formatReferences(rows, format, (ref) => this.number(ref)));
    this.host.notices.show("done", {
      kind: "done",
      text: getString("done-copied", { args: { count: rows.length } }),
      passing: true,
    });
  }

  protected placeOf(data: L): Place {
    const { host } = this;
    return {
      list: data,
      element: host.element,
      notices: host.notices,
      current: () => this.data === data,
      shown: () => this.rows,
      point: (refs) => this.reveal(refs),
      copied: (refs) => {
        for (const ref of refs) {
          const row = this.box.viewOf(ref);
          if (row) flashCopied(row.element);
        }
      },
      number: (ref) => this.number(ref),
      mentions: (ref) => this.mentions(ref),
      within: (ref) => citedWithin(ref, data.subject.libraryID),
      follow: host.follow?.bind(host),
      main: host.main?.bind(host),
    };
  }

  private start(action: (place: Place) => Promise<void>) {
    const { place } = this;
    if (place) run(place, action(place));
  }

  openPaper(ref: RefItem) {
    this.host.clear?.();
    this.start((place) => openPaper(place, ref));
  }

  /** One of the small buttons in a row. */
  private act(name: string, ref: RefItem) {
    if (name === "number") this.start((place) => findEntry(place, ref));
    else if (name === "slot") this.start((place) => nextStep(place, ref));
    else if (name === "copy" && this.place) copyPapers(this.place, [ref]);
    else if (name === "more") {
      if (!this.box.selection.has(ref)) this.box.select(ref);
      const more = this.box
        .viewOf(ref)
        ?.element.querySelector("[data-act=more]");
      if (more) this.menu(more, "end");
    }
  }

  /** What can be done with the papers that are chosen. */
  menu(at: MouseEvent | Element, align: "start" | "end" = "start") {
    if (!this.place) return;
    this.host.clear?.();
    openMenu(
      this.host.doc,
      paperMenu(this.place, this.box.selection.all()),
      at,
      align,
    );
  }

  private key(event: KeyboardEvent): boolean {
    const { place } = this;
    const { active } = this.box.selection;
    if (!place) return false;
    if (event.key === "F2" && active) {
      place.correct?.(active);
      return true;
    }
    if (event.key.toLowerCase() === "c" && isCommand(event)) {
      const chosen = this.box.selection.all();
      copyPapers(place, chosen.length || !active ? chosen : [active]);
      return true;
    }
    return !!this.host.key?.(event);
  }
}
