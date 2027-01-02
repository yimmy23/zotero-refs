import { config } from "../../package.json";
import { itemSubject } from "../core/subject";
import type { Subject } from "../core/subject";
import type { RefItem } from "../core/types";
import { openTrail } from "./trailPage";
import type { Years } from "../model/years";
import { stayPut } from "../kit/sections";
import { numberText, shortNumber } from "../utils/format";
import { captureLibrarySelection } from "../utils/window";
import { guard, guardAsync } from "../utils/guard";
import { getLocaleID, getString } from "../utils/locale";
import { getPref, setPref } from "../utils/prefs";
import { applyAccent } from "./accent";
import { canEdit } from "./actions";
import type { Place } from "./actions";
import { button, searchField, tabs } from "./buttons";
import { Card } from "./card";
import { el, freshID } from "./dom";
import { iconFile } from "./icons";
import { registerItemSection } from "./itemSection";
import type { Chooser } from "./listbox";
import { openMenu } from "./menu";
import type { MenuEntry } from "./menu";
import { NoticeStack } from "./notices";
import { paperRow } from "./paperRow";
import { Part } from "./part";
import type { Relation, Sheet, SheetHost, Step } from "./sheet";
import { CitationsSheet, ReferencesSheet, RelatedSheet } from "./sheets";

/** No side pane that somebody looks at is as low as this, in px. */
const FOLDED = 60;

/** The header of the section is Zotero's own; this is what it can be told. */
type Header = Pick<
  _ZoteroTypes.ItemPaneManagerSection.UIHookArgs,
  "setSectionSummary" | "setSectionButtonStatus"
>;

/** A page of its own around the lists, instead of Zotero's side pane. */
export interface Frame {
  main(): _ZoteroTypes.MainWindow;
  follow(ref: RefItem): void;
  /** One paper was chosen, or none or several. */
  choose(ref?: RefItem): void;
  /** The pointer is on a row, or on none. */
  hover(ref?: RefItem): void;
  /** Something is different in one of the lists. */
  changed(): void;
  years(): Years | undefined;
  unlimited(): void;
  identify(): void;
}

/**
 * What the paper in view cites, who cites it and what else is worth reading,
 * in Zotero's side pane. One of the three lists is open at a time. The pane
 * goes from paper to paper with its user: which list is open and how it is
 * sorted stays the same.
 */
export class Pane implements SheetHost {
  readonly element: HTMLElement;
  readonly scroller: HTMLElement;
  readonly notices: NoticeStack;
  header?: Header;
  private readonly sheets: readonly Sheet[];
  private sheet: Sheet;
  private readonly card: Card;
  private readonly tabs;
  private readonly find: HTMLButtonElement;
  private readonly sort: HTMLButtonElement;
  private readonly field;
  private readonly blank: Part;
  private readonly foot: Part;
  /** The search field was opened. */
  private searching = false;
  private subject?: Subject;
  private room?: ResizeObserver;

  readonly eager: boolean;
  readonly main?: Frame["main"];
  readonly follow?: Frame["follow"];
  readonly years?: Frame["years"];
  readonly unlimited?: Frame["unlimited"];

  constructor(
    readonly doc: Document,
    private readonly frame?: Frame,
  ) {
    this.eager = !!frame;
    this.main = frame?.main;
    this.follow = frame?.follow;
    this.years = frame?.years;
    this.unlimited = frame?.unlimited;
    const scroller = (this.scroller = el(doc, "div", "refs-scroller"));
    scroller.id = freshID("panel");
    scroller.setAttribute("role", "tabpanel");
    this.notices = new NoticeStack(doc, scroller);
    this.tabs = tabs<Relation>(doc, getString("trail"), (relation) => {
      const sheet = this.sheets.find((one) => one.relation === relation);
      if (sheet) this.turnTo(sheet);
    });
    this.find = button(doc, {
      icon: "search",
      name: getString("search"),
      run: () => (this.field.element.hidden ? this.search() : this.unsearch()),
    });
    this.sort = button(doc, {
      icon: "sort",
      name: getString("sort"),
      run: () => openMenu(doc, this.sheet.sortMenu(), this.sort),
    });
    this.sort.setAttribute("aria-haspopup", "menu");
    this.field = searchField(doc, {
      label: getString("search"),
      change: (words) => this.sheet.search(words),
      leave: () => this.unsearch(),
      enter: () => this.focus(),
    });
    const more: HTMLButtonElement = button(doc, {
      icon: "more",
      name: getString("row-more"),
      run: () => this.openMore(more),
    });
    this.blank = new Part(el(doc, "div", "refs-blank"));
    this.foot = new Part(el(doc, "div", "refs-foot"));
    this.element = el(
      doc,
      "div",
      "refs-ui refs-pane",
      el(
        doc,
        "div",
        "refs-pane-bar",
        this.tabs.element,
        el(doc, "span", "refs-space"),
        this.find,
        this.sort,
        // In the side pane it is in the head of the section.
        frame &&
          button(doc, {
            icon: "refresh",
            name: getString("retry"),
            run: () => this.refresh(),
          }),
        frame && more,
      ),
      el(doc, "div", "refs-busy"),
      this.field.element,
      this.notices.element,
      scroller,
      this.foot.element,
    );
    this.sheets = [
      new ReferencesSheet(this),
      new CitationsSheet(this),
      new RelatedSheet(this),
    ];
    this.sheet = this.sheets[0];
    this.sheet.open = true;
    scroller.append(this.sheet.box.element, this.blank.element);
    this.card = new Card(doc, {
      element: this.element,
      place: () => this.sheet.place,
      rowOf: (ref) => this.sheet.box.viewOf(ref)?.element,
      back: () => this.focus(),
    });
    this.paint();
  }

  // ---------- from paper to paper ----------

  show(subject: Subject) {
    applyAccent(this.doc);
    this.measure();
    if (subject.key !== this.subject?.key) this.leave();
    this.subject = subject;
    for (const sheet of this.sheets) sheet.show(subject);
    this.paint();
  }

  /** Nothing of the last paper may be left when another one comes. */
  leave() {
    this.card.close();
    this.subject = undefined;
    this.searching = false;
    for (const sheet of this.sheets) sheet.leave();
    this.notices.clear();
    this.paint();
  }

  dispose() {
    this.leave();
    this.room?.disconnect();
    for (const sheet of this.sheets) sheet.dispose();
  }

  /** The section was opened or closed. */
  sighted() {
    if (!this.visible()) this.card.close();
    for (const sheet of this.sheets) sheet.sighted();
  }

  /** Is this the paper in view, where the user can see it? */
  shows(itemID: number): boolean {
    return (
      this.subject?.item?.id === itemID &&
      this.element.getClientRects().length > 0
    );
  }

  /** Turn to a list, and to one of its papers as soon as it is there. */
  async turn(
    relation: Relation,
    entry: string | string[] = [],
  ): Promise<boolean> {
    const sheet = this.sheets.find((one) => one.relation === relation);
    const { subject } = this;
    if (!sheet || !subject) return false;
    const section = this.element.closest("collapsible-section") as
      (Element & { open?: boolean }) | null;
    if (section) section.open = true;
    this.turnTo(sheet);
    const names = [entry].flat();
    if (!names.length) return true;
    const found = await until(() =>
      this.subject === subject ? sheet.named(names) : undefined,
    );
    if (found && this.subject === subject) {
      sheet.reveal([found]);
      this.settle();
    }
    return !!found;
  }

  get place(): Place | undefined {
    return this.sheet.place;
  }

  /** What is in the three lists, and how many there are altogether. */
  lists() {
    return this.sheets.map((sheet) => ({
      relation: sheet.relation,
      refs: sheet.papers,
      total: sheet.count(),
      /** More of it may come in a moment. */
      coming: sheet.coming,
    }));
  }

  /** Turn to one paper of a list. */
  point(relation: Relation, ref: RefItem) {
    this.sheets.find((one) => one.relation === relation)?.reveal([ref]);
    this.settle();
  }

  /** Choose nothing any more. */
  unpoint() {
    this.sheet.box.select();
    this.settle();
  }

  /** Open a paper of the list in front. */
  openPaper(ref: RefItem) {
    this.sheet.openPaper(ref);
  }

  /** The menu of the papers that are chosen. */
  menu(at: MouseEvent) {
    this.sheet.menu(at);
  }

  /** The page shows the one paper that is chosen, however that came about. */
  private settle() {
    const { frame, sheet } = this;
    const { selection } = sheet.box;
    if (frame)
      frame.choose(selection.size === 1 ? selection.all()[0] : undefined);
  }

  /** Other years are wanted now. */
  limited() {
    this.sheet.limited();
  }

  visible() {
    const { element } = this;
    const section = element.closest("collapsible-section") as
      (Element & { open?: boolean }) | null;
    return element.isConnected && section?.open !== false;
  }

  /** The list may be as high as the side pane, and no higher. */
  private measure() {
    const view = this.element.closest(".zotero-view-item");
    const Observer = this.doc.defaultView?.ResizeObserver;
    if (!view || !Observer || this.room) return;
    const room = new Observer(() => {
      const { clientHeight } = view;
      // Behind another tab the pane is a few pixels high. A list that shrank
      // there would grow again on return and move everything.
      if (clientHeight > FOLDED)
        this.element.style.setProperty("--refs-room", `${clientHeight}px`);
    });
    room.observe(view);
    this.room = room;
  }

  // ---------- the three lists ----------

  turnTo(sheet: Sheet) {
    const last = this.sheet;
    if (sheet === last) return;
    this.card.close();
    this.sheet = sheet;
    last.turn(false);
    last.box.element.replaceWith(sheet.box.element);
    sheet.turn(true);
    this.paint();
  }

  changed(sheet: Sheet) {
    if (sheet !== this.sheet) return this.count();
    this.paint();
    // What was added or linked isn't offered again.
    this.card.update();
  }

  row(ref: RefItem, { list: { subject }, number, mentions, within }: Place) {
    return paperRow(this.doc, ref, {
      mentions,
      within,
      number: (ref) => number?.(ref) ?? "",
      linkable: !!subject.item,
      editable: canEdit(subject.libraryID),
    });
  }

  refresh() {
    this.sheet.refresh();
  }

  openTrail() {
    const item = this.subject?.item;
    const win = this.doc.defaultView;
    if (item && win) void openTrail(win, item);
  }

  openMore(at: Element) {
    this.clear();
    openMenu(this.doc, this.moreMenu(), at);
  }

  private moreMenu(): MenuEntry[] {
    // A page is always wide enough for the table.
    const compact: MenuEntry = {
      label: getString("compact"),
      checked: getPref("compactList") !== false,
      run: () => {
        setPref("compactList", getPref("compactList") === false);
        this.paint();
      },
    };
    return [
      ...this.sheet.moreMenu(),
      null,
      ...(this.frame ? [] : [compact]),
      { label: getString("how-to"), icon: "info", run: () => this.help() },
      { label: getString("settings"), icon: "gear", run: openSettings },
    ];
  }

  private help() {
    const { scroller } = this;
    const atStart = !scroller.scrollTop;
    setPref("rowHelpSeen", true);
    this.notices.show("help", {
      kind: "info",
      text: getString("how-to-text"),
      closable: true,
    });
    // It comes with the first rows, and those are to be read along with it.
    if (atStart) scroller.scrollTop = 0;
  }

  // ---------- the card ----------

  choose(ref: RefItem, by: Chooser) {
    const { card, sheet } = this;
    if (this.frame) this.settle();
    else if (by === "menu" || sheet.box.selection.size !== 1) card.close();
    else if (by === "pointer") card.toggle(ref);
    else card.follow(ref);
  }

  hover(ref?: RefItem) {
    if (this.frame) this.frame.hover(ref);
    else this.card.hover(ref);
  }

  clear() {
    this.card.close();
  }

  key(event: KeyboardEvent): boolean {
    const { card } = this;
    const { active } = this.sheet.box.selection;
    if (this.frame) {
      if (event.key === "/") this.search();
      return event.key === "/";
    }
    switch (event.key) {
      case " ":
        if (active) card.toggle(active);
        return true;
      case "Escape":
        return card.close();
      case "Tab":
        return !event.shiftKey && card.enter();
      case "/":
        this.search();
        return true;
    }
    return false;
  }

  focus() {
    this.sheet.box.element.focus({ preventScroll: true });
  }

  // ---------- search ----------

  private search() {
    this.searching = true;
    this.paint();
    this.field.input.focus();
  }

  private unsearch() {
    this.searching = false;
    this.sheet.search("");
    this.paint();
    this.focus();
  }

  // ---------- an identifier for the paper ----------

  /** Zotero's own field for it is in the same side pane. */
  identify() {
    if (this.frame) return this.frame.identify();
    const details = this.element.closest("item-details") as
      (Element & { scrollToPane?(id: string, how: string): void }) | null;
    details?.scrollToPane?.("info", "instant");
    const info = details?.querySelector("info-box");
    const field =
      info?.querySelector('[fieldname="DOI"]') ??
      info?.querySelector('[fieldname="extra"]');
    (field as HTMLElement | null | undefined)?.focus();
  }

  // ---------- what is said about the lists ----------

  /** How many papers each list has, on its tab and on the closed section. */
  private count() {
    const counted: string[] = [];
    const tabs = this.sheets.map((sheet) => {
      const label = getString(`tab-${sheet.relation}`);
      const count = sheet.count();
      const known = count === undefined ? "" : numberText(count);
      const tip = [label, known].filter(Boolean).join(" ");
      if (known) counted.push(tip);
      const short = known && shortNumber(count!);
      return { value: sheet.relation, label, count: short, tip };
    });
    this.tabs.show(tabs, this.sheet.relation);
    this.header?.setSectionSummary(counted.join(" · "));
    this.frame?.changed();
  }

  private paint() {
    this.settle();
    const { sheet, field, scroller, element } = this;
    this.count();
    element.classList.toggle("is-busy", sheet.busy);
    element.classList.toggle(
      "is-compact",
      !!this.frame || getPref("compactList") !== false,
    );
    this.header?.setSectionButtonStatus("refresh", { disabled: sheet.busy });
    scroller.setAttribute("aria-busy", String(sheet.busy));
    scroller.setAttribute("aria-label", getString(`tab-${sheet.relation}`));

    const sorted = sheet.filtered || sheet.order !== sheet.orders[0];
    this.sort.setAttribute("aria-pressed", String(sorted));
    const hint = sheet.searchHint();
    field.input.placeholder = hint;
    field.input.setAttribute("aria-label", hint);
    // Other words than the user's own: the list was cleared, or another one.
    if (field.input.value.trim() !== sheet.words) field.set(sheet.words);
    field.element.hidden = !this.searching && !sheet.words;
    this.find.setAttribute("aria-pressed", String(!field.element.hidden));

    const blank = sheet.rows.length ? undefined : sheet.blank();
    sheet.box.element.hidden = !!blank;
    this.blank.show(blank && [blank, blank.step?.label], () =>
      blank?.title
        ? [
            el(this.doc, "b", "", blank.title),
            blank.hint && el(this.doc, "p", "", blank.hint),
            blank.step &&
              this.step(
                blank.step,
                () => sheet.blank().step,
                blank.step.main ? "main" : "soft",
              ),
          ]
        : [],
    );
    const foot = sheet.foot();
    this.foot.show([foot, foot.step?.label], () => {
      if (!foot.text) return [];
      const text = el(this.doc, "span", "refs-foot-text", foot.text);
      text.title = foot.tip ?? foot.text;
      return [
        text,
        el(this.doc, "span", "refs-space"),
        foot.step && this.step(foot.step, () => sheet.foot().step, "link"),
      ];
    });
    if (sheet.rows.length && getPref("rowHelpSeen") === false) this.help();
  }

  /** The button stays while what it does may become something else. */
  private step(
    { label, icon, disabled }: Step,
    latest: () => Step | undefined,
    kind: "main" | "soft" | "link",
  ) {
    return button(this.doc, {
      kind,
      label,
      icon,
      disabled,
      key: "step",
      run: () => latest()?.run(),
    });
  }
}

function openSettings() {
  const pane = Zotero.PreferencePanes.pluginPanes.find(
    ({ pluginID }) => pluginID === config.addonID,
  );
  if (pane?.id) Zotero.Utilities.Internal.openPreferences(pane.id);
}

// ---------- the section in Zotero's side pane ----------

/** The library and every reader tab have a side pane of their own. */
const panes = new Map<HTMLElement, Pane>();
let paneID: string | false = false;

export function forgetPanes() {
  for (const pane of panes.values()) pane.dispose();
  panes.clear();
}

/**
 * These tabs come to the front again. Zotero draws the side pane of a reader
 * anew each time and scrolls it to the top, so who went to see a paper in the
 * library had to look for their place in a long list. Zotero can come back to
 * where it was, as it does after a refresh; it only has to be told.
 */
export const keepPlaces = guard("pane.keepPlaces", (tabIDs: string[]) => {
  for (const { element } of panes.values()) {
    const details = element.closest("item-details") as
      (Element & { tabID?: string; _lastScrollTop?: unknown }) | null;
    const scroller = element.closest(".zotero-view-item");
    if (
      details?.tabID &&
      scroller &&
      tabIDs.includes(details.tabID) &&
      typeof details._lastScrollTop === "number"
    )
      details._lastScrollTop = scroller.scrollTop;
  }
});

/** What another place can ask the side pane to show. */
export interface Target {
  list?: Relation;
  /** One of the keys of a paper in that list (core/workKeys). */
  entry?: string | string[];
}

/** Zotero draws a section when it comes into view, and lists are read first. */
const PATIENCE = 6000;

async function until<T>(look: () => T | undefined): Promise<T | undefined> {
  const end = Date.now() + PATIENCE;
  for (;;) {
    if (!addon.data.alive) return undefined;
    const found = look();
    if (found || Date.now() > end) return found;
    await Zotero.Promise.delay(60);
  }
}

/** Show what is known about the references of an item. False if it can't be. */
export async function showPaper(
  win: _ZoteroTypes.MainWindow,
  item: Zotero.Item,
  { list = "references", entry }: Target,
): Promise<boolean> {
  const { ZoteroPane } = win as any;
  const itemPane = ZoteroPane?.itemPane;
  if (!itemPane || !paneID || !item.isRegularItem()) return false;
  const chosen = ZoteroPane.getSelectedItems?.(true) ?? [];
  const inFront = String((win as any).Zotero_Tabs?.selectedType ?? "library");
  if (
    !inFront.startsWith("library") ||
    chosen.length !== 1 ||
    chosen[0] !== item.id
  )
    await captureLibrarySelection(win.document)(item.id);
  itemPane.collapsed = false;
  // It is drawn only once it can be seen.
  const scroll = () => {
    for (const details of win.document.querySelectorAll("item-details"))
      if (details.getClientRects().length)
        void (details as any).scrollToPane?.(paneID, "instant");
  };
  scroll();
  const pane = await until(() =>
    [...panes.values()].find(
      (one) => one.doc === win.document && one.shows(item.id),
    ),
  );
  if (!pane) return false;
  scroll();
  return pane.turn(list, entry);
}

function paneIn(body: HTMLElement): Pane {
  let pane = panes.get(body);
  if (!pane) {
    pane = new Pane(body.ownerDocument!);
    panes.set(body, pane);
  }
  if (!pane.element.isConnected) body.replaceChildren(pane.element);
  return pane;
}

export function registerPane() {
  paneID = registerItemSection({
    paneID: "references",
    pluginID: config.addonID,
    header: {
      l10nID: getLocaleID("item-section-trail-head-text"),
      icon: iconFile("quote.svg"),
    },
    sidenav: {
      l10nID: getLocaleID("item-section-trail-sidenav-tooltip"),
      icon: iconFile("20/quote.svg"),
    },
    sectionButtons: [
      {
        type: "trail",
        icon: iconFile("trail.svg"),
        l10nID: getLocaleID("section-trail"),
        onClick: guard("pane.trail", ({ body }) =>
          panes.get(body)?.openTrail(),
        ),
      },
      {
        type: "refresh",
        icon: iconFile("refresh.svg"),
        l10nID: getLocaleID("section-refresh"),
        onClick: guard("pane.refresh", ({ body }) =>
          panes.get(body)?.refresh(),
        ),
      },
      {
        type: "more",
        icon: iconFile("more.svg"),
        l10nID: getLocaleID("section-more"),
        onClick: guard("pane.more", ({ body, event }) =>
          panes.get(body)?.openMore(event.target as Element),
        ),
      },
    ],
    onItemChange: guard(
      "pane.onItemChange",
      ({ body, item, setEnabled, setSectionSummary }) => {
        setEnabled(!!item?.isRegularItem?.());
        panes.get(body)?.leave();
        setSectionSummary("");
      },
    ),
    onRender: () => {},
    onAsyncRender: guardAsync("pane.onAsyncRender", async (props) => {
      const { body, item } = props;
      if (!item?.isRegularItem?.()) return;
      const pane = paneIn(body);
      pane.header = props;
      pane.show(itemSubject(item));
    }),
    onToggle: guard("pane.onToggle", ({ body }) => {
      stayPut(body);
      panes.get(body)?.sighted();
    }),
    onDestroy: guard("pane.onDestroy", ({ body }) => {
      panes.get(body)?.dispose();
      panes.delete(body);
    }),
  });
}

export const paneCSS = `
.refs-pane {
  box-sizing: border-box;
  padding: 4px 8px 6px;
  container-type: inline-size;
  color: var(--fill-primary);
  font-size: var(--zotero-font-size, 13px);
  line-height: 1.46;
}
.refs-pane [hidden] { display: none; }
.refs-pane-bar { display: flex; align-items: center; margin-block-end: 5px; margin-inline-end: -5px; }
.refs-busy { height: 2px; margin-block: -3px 1px; }
.refs-pane.is-busy .refs-busy {
  background: linear-gradient(var(--refs-accent), var(--refs-accent)) no-repeat 0 0 / 40% 100%;
  animation: refs-pass 1.4s ease-in-out infinite;
}
@keyframes refs-pass { from { background-position-x: -67%; } to { background-position-x: 167%; } }
.refs-pane > .refs-search { margin-block-end: 5px; }
.refs-scroller {
  max-height: max(220px, calc(var(--refs-room, 60vh) - 112px));
  margin-inline: -6px;
  overflow: hidden auto;
}
.refs-blank { padding: 10px 8px 12px; overflow-wrap: anywhere; }
.refs-blank > b { display: block; font-weight: 600; }
.refs-blank > p { margin: 2px 0 0; color: var(--refs-note); }
.refs-blank > .refs-button { margin-block-start: 10px; }
.refs-foot {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 26px;
  color: var(--refs-note);
  font-size: var(--refs-font-small);
}
.refs-foot-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.refs-foot > .refs-space { margin-inline: -5px; }
.refs-foot > .refs-link { flex: none; }
`;
