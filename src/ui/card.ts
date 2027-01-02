import type { RefItem } from "../core/types";
import { getString } from "../utils/locale";
import { getPref } from "../utils/prefs";
import { clearTimeout, setTimeout } from "../utils/window";
import { copyWords } from "./actions";
import type { Place } from "./actions";
import { Details } from "./details";
import { el, isCommand, selectedIn, take } from "./dom";

/**
 * The card beside a list. It comes when the pointer rests on a row and goes
 * when the pointer has left. A click keeps it: its text can be selected, the
 * arrow keys take it from row to row, and it stays until it is put away.
 */
export interface CardHost {
  /** The card is put beside this. */
  readonly element: HTMLElement;
  /** What can be done with the papers of the list, if there is one. */
  place(): Place | undefined;
  /** The row of a paper, as long as the list shows it. */
  rowOf(ref: RefItem): HTMLElement | undefined;
  /** Give the focus back to the list. */
  back(): void;
}

const WIDTH = 380;
/** Where there is less room than this, the card goes above or below. */
const NARROWEST = 300;
const HIGHEST = 640;
/** With less height than this, all of the card scrolls, not only its text. */
const LOW = 280;
/** Between the card and the list or the edge of the window. */
const GAP = 8;

/** On its way to the card the pointer may cross other rows. */
const CROSSING = 150;
/** Nobody reads while an arrow key is held down. */
const PASSING = 120;

/** One for each window: the last one that was opened. */
const open = new Map<Document, Card>();

export class Card {
  private ref?: RefItem;
  private element?: HTMLElement;
  private details?: Details;
  private kept = false;
  /** The row the card was put beside, and where that brought it. */
  private row?: DOMRect;
  private top?: number;
  private timer?: number;

  constructor(
    private readonly doc: Document,
    private readonly host: CardHost,
  ) {}

  /** The pointer is on this row now, or on none. */
  hover(ref?: RefItem) {
    if (this.kept) return;
    clearTimeout(this.timer);
    if (!ref) {
      if (this.element) this.leave();
    } else if (ref !== this.ref && getPref("showPopup"))
      this.timer = setTimeout(
        () => this.show(ref),
        this.element ? CROSSING : delay("popupDelay", 233),
      );
  }

  /** Keep the card of this row; if it was kept already, put it away. */
  toggle(ref: RefItem) {
    if (this.kept && ref === this.ref) this.close();
    else this.keep(ref);
  }

  /** The keyboard went to another row. A card that is kept goes along. */
  follow(ref: RefItem) {
    if (!this.kept) return this.close();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.keep(ref), PASSING);
  }

  /** Take the focus, if there is a card to work in. */
  enter(): boolean {
    const [first] = this.kept ? this.stops() : [];
    first?.focus();
    return !!first;
  }

  /** True if there was one. */
  close(): boolean {
    clearTimeout(this.timer);
    const { doc, element } = this;
    if (!element) return false;
    const focused = element.contains(doc.activeElement);
    this.details?.dispose();
    element.remove();
    doc.removeEventListener("mousedown", this.pressed, true);
    doc.defaultView?.removeEventListener("resize", this.settle);
    this.ref = this.element = this.details = undefined;
    this.kept = false;
    open.delete(doc);
    if (focused) this.host.back();
    return true;
  }

  /** More is known about the papers now. */
  update() {
    this.details?.update();
  }

  private keep(ref: RefItem) {
    clearTimeout(this.timer);
    this.show(ref);
    this.kept = !!this.element;
  }

  private leave() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.close(), delay("popupRemoveDelay", 500));
  }

  private show(ref: RefItem) {
    if (ref === this.ref) return;
    const { doc, host } = this;
    const row = host.rowOf(ref);
    const place = host.place();
    // The list may have become another one in the meantime.
    if (!row?.isConnected || !place) {
      this.close();
      return;
    }
    const last = open.get(doc);
    if (last !== this) last?.close();
    this.element ??= this.draw();
    this.details?.dispose();
    this.ref = ref;
    this.row = row.getBoundingClientRect();
    this.top = undefined;
    this.details = new Details(doc, ref, {
      place,
      close: () => this.close(),
      resized: this.settle,
    });
    this.element.replaceChildren(this.details.element);
    // While it was being made, the card still had the one before in it.
    this.top = undefined;
    this.settle();
  }

  private draw(): HTMLElement {
    const { doc } = this;
    const element = el(doc, "div", "refs-card refs-ui");
    element.tabIndex = -1;
    element.setAttribute("role", "dialog");
    element.setAttribute("aria-label", getString("popup-detail-label"));
    element.addEventListener("mouseenter", () => {
      if (!this.kept) clearTimeout(this.timer);
    });
    element.addEventListener("mouseleave", () => {
      if (!this.kept) this.leave();
    });
    // Whoever presses the mouse in here wants to do something with it.
    element.addEventListener("mousedown", () => {
      clearTimeout(this.timer);
      this.kept = true;
    });
    element.addEventListener("keydown", (event: KeyboardEvent) =>
      this.key(event),
    );
    doc.addEventListener("mousedown", this.pressed, true);
    doc.defaultView?.addEventListener("resize", this.settle);
    doc.documentElement!.append(element);
    open.set(doc, this);
    return element;
  }

  /** Work elsewhere in the window puts the card away, its own list doesn't. */
  private readonly pressed = (event: MouseEvent) => {
    const target = event.target as Element | null;
    if (
      !target?.closest?.(".refs-card, menupopup, panel") &&
      !this.host.element.contains(target)
    )
      this.close();
  };

  /** Beside the pane, level with the row, and all of it inside the window. */
  private readonly settle = () => {
    const { doc, element, row } = this;
    const win = doc.defaultView;
    if (!element || !row || !win) return;
    const pane = this.host.element.getBoundingClientRect();
    const before = pane.left - 2 * GAP;
    const after = win.innerWidth - pane.right - 2 * GAP;
    const { style } = element;
    const put = (left: number, width: number, height: number) => {
      style.left = `${Math.round(left)}px`;
      style.width = `${Math.round(Math.min(width, WIDTH))}px`;
      style.maxHeight = `${Math.round(Math.min(height, HIGHEST))}px`;
      element.classList.toggle("is-low", height < LOW);
      this.details?.fold(Math.min(height, HIGHEST));
    };
    if (Math.max(before, after) >= NARROWEST) {
      if (before >= NARROWEST)
        put(
          pane.left - GAP - Math.min(before, WIDTH),
          before,
          win.innerHeight - 2 * GAP,
        );
      else put(pane.right + GAP, after, win.innerHeight - 2 * GAP);
      // Longer than before: move up. Shorter: stay where the eyes are.
      const lowest = win.innerHeight - GAP - element.offsetHeight;
      this.top = Math.max(GAP, Math.min(this.top ?? row.top, lowest));
      style.top = `${Math.round(this.top)}px`;
      style.bottom = "auto";
      return;
    }
    // The pane is as wide as the window: go where the row leaves more room.
    const above = row.top - 2 * GAP;
    const below = win.innerHeight - row.bottom - 2 * GAP;
    const left = Math.min(row.left + 2 * GAP, win.innerWidth - GAP - WIDTH);
    put(Math.max(GAP, left), win.innerWidth - 2 * GAP, Math.max(above, below));
    style.top = below > above ? `${row.bottom + GAP / 2}px` : "auto";
    style.bottom =
      below > above ? "auto" : `${win.innerHeight - row.top + GAP / 2}px`;
  };

  private stops(): HTMLElement[] {
    return [
      ...(this.element?.querySelectorAll<HTMLElement>(
        "button:not(:disabled, [hidden], [hidden] *)",
      ) ?? []),
    ];
  }

  private key(event: KeyboardEvent) {
    const { doc, element } = this;
    if (event.key === "Escape") {
      take(event);
      this.close();
    } else if (event.key === "Tab") {
      take(event);
      const stops = this.stops();
      const at = stops.indexOf(doc.activeElement as HTMLElement);
      const next = stops[at < 0 ? 0 : at + (event.shiftKey ? -1 : 1)];
      // Past either end is the list that the card belongs to.
      if (next) next.focus();
      else this.host.back();
    } else if (event.key.toLowerCase() === "c" && isCommand(event)) {
      take(event);
      const words = selectedIn(element!);
      if (words) copyWords(words);
      else this.details?.copyCitation();
    }
  }
}

function delay(pref: "popupDelay" | "popupRemoveDelay", usual: number): number {
  const wanted = Number(getPref(pref));
  return Number.isFinite(wanted) && wanted >= 0 ? wanted : usual;
}

/** Before a window or the plugin goes away. */
export function closeCards(win?: Window) {
  for (const [doc, card] of [...open])
    if (!win || doc === win.document) card.close();
}

export const cardCSS = `
.refs-card {
  position: fixed;
  z-index: 10000;
  display: flex;
  box-sizing: border-box;
  flex-direction: column;
  padding: 13px 15px 12px;
  border-radius: 9px;
  outline: 0;
  background-color: var(--refs-card);
  box-shadow: 0 0 0 .5px var(--refs-card-edge), 0 8px 28px var(--refs-card-shadow);
  animation: refs-appear .09s ease-out;
}
.refs-card.is-low { display: block; overflow: hidden auto; }
@keyframes refs-appear { from { opacity: 0; } }
`;
