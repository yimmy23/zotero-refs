import { clearTimeout, setTimeout } from "../utils/window";
import { el, freshID, isCommand, take } from "./dom";
import { Selection } from "./selection";

/** One row on screen. */
export interface RowView {
  readonly element: HTMLElement;
  /** Bring it up to what is known by now. */
  update(): void;
}

export interface ListHandlers<T> {
  /** A row that is still empty; `update` fills it. */
  draw(row: T): RowView;
  /** The user chose other rows, or the same one again. */
  choose?(by: "pointer" | "keyboard", row: T): void;
  open(row: T): void;
  /** One of the small buttons in a row: what its `data-act` says. */
  act(name: string, row: T): void;
  menu(at: MouseEvent | Element): void;
  /** The pointer is on another row, or on none. */
  hover?(row: T | undefined): void;
  /** Any other key. True if it meant something here. */
  key?(event: KeyboardEvent): boolean;
}

/** Drawn at once; the rest of a long list follows in slices. */
const FIRST = 60;

/**
 * A list of rows for pointer and keyboard alike. Rows are known by what they
 * stand for: a list that is sorted, narrowed or longer keeps the elements it
 * has, and with them what is chosen, being edited or scrolled to.
 */
export class ListBox<T extends object> {
  readonly element: HTMLElement;
  readonly selection: Selection<T>;
  private rows: readonly T[] = [];
  private heads: ReadonlyMap<T, HTMLElement> = new Map();
  private views = new Map<T, RowView>();
  private readonly owners = new WeakMap<Element, T>();
  private under?: T;
  private timer?: number;

  constructor(
    private readonly doc: Document,
    label: string,
    private readonly on: ListHandlers<T>,
  ) {
    this.selection = new Selection(() => this.rows);
    const element = (this.element = el(doc, "div", "refs-list"));
    element.tabIndex = 0;
    element.setAttribute("role", "listbox");
    element.setAttribute("aria-multiselectable", "true");
    element.setAttribute("aria-label", label);
    const listen = <E extends Event>(type: string, run: (event: E) => void) =>
      element.addEventListener(type, (event: Event) => {
        // What happens in a field inside a row belongs to that field.
        if (!(event.target as Element).closest?.("textarea, input"))
          run(event as E);
      });
    listen<MouseEvent>("mousedown", (event) => {
      // Keep the focus on the list, and don't start to select words.
      event.preventDefault();
      element.focus({ preventScroll: true });
      this.keyed(false);
    });
    listen<MouseEvent>("click", (event) => this.click(event));
    listen<MouseEvent>("dblclick", (event) => {
      const row = this.rowAt(event.target);
      if (!row || partAt(event)) return;
      take(event);
      this.on.open(row);
    });
    listen<MouseEvent>("contextmenu", (event) => {
      take(event);
      const row = this.rowAt(event.target);
      if (!row) return this.menuHere();
      if (!this.selection.has(row)) this.choose(row, "pointer");
      this.on.menu(event);
    });
    listen<KeyboardEvent>("keydown", (event) => this.key(event));
    listen<MouseEvent>("mouseover", (event) =>
      this.hover(this.rowAt(event.target)),
    );
    element.addEventListener("mouseleave", () => this.hover(undefined));
    element.addEventListener("focus", () => {
      this.keyed(true);
      this.selection.active ??= this.selection.all()[0] ?? this.rows[0];
      this.mark();
    });
  }

  /** Whoever uses the keys has to see which row they are on. */
  private keyed(on: boolean) {
    this.element.classList.toggle("is-keyed", on);
  }

  /**
   * The rows from now on, with a heading before some of them. False if a
   * chosen row is gone.
   */
  show(rows: readonly T[], heads: ReadonlyMap<T, HTMLElement> = new Map()) {
    clearTimeout(this.timer);
    let until = Math.min(FIRST, rows.length);
    const kept = new Map<T, RowView>();
    rows.forEach((row, index) => {
      const view = this.views.get(row);
      if (!view) return;
      kept.set(row, view);
      view.update();
      until = Math.max(until, index + 1);
    });
    this.rows = rows;
    this.heads = heads;
    this.views = kept;
    if (this.under && !kept.has(this.under)) this.hover(undefined);
    const lost = this.selection.prune();
    this.draw(until);
    return !lost;
  }

  /** The same rows, but more is known about them. */
  update() {
    for (const view of this.views.values()) view.update();
  }

  viewOf(row: T): RowView | undefined {
    if (!this.rows.includes(row)) return undefined;
    if (!this.views.has(row)) this.draw(this.rows.length);
    return this.views.get(row);
  }

  /** Choose rows from outside and bring the first one into view. */
  select(...rows: T[]) {
    this.selection.only(...rows);
    this.mark();
    if (rows[0]) this.reveal(rows[0]);
  }

  reveal(row: T) {
    this.viewOf(row)?.element.scrollIntoView({ block: "nearest" });
  }

  get scrollTop() {
    return this.element.scrollTop;
  }

  set scrollTop(top: number) {
    if (top) this.draw(this.rows.length);
    this.element.scrollTop = top;
  }

  dispose() {
    clearTimeout(this.timer);
    this.hover(undefined);
  }

  private draw(until: number) {
    clearTimeout(this.timer);
    const nodes: Element[] = [];
    for (const row of this.rows.slice(0, until)) {
      const head = this.heads.get(row);
      if (head) nodes.push(head);
      let view = this.views.get(row);
      if (!view) {
        view = this.on.draw(row);
        view.update();
        view.element.id = freshID("row");
        view.element.setAttribute("role", "option");
        this.owners.set(view.element, row);
        this.views.set(row, view);
      }
      nodes.push(view.element);
    }
    // Move as little as possible: a row that is moved loses the focus.
    const wanted = new Set(nodes);
    for (const child of [...this.element.children])
      if (!wanted.has(child)) child.remove();
    let at = this.element.firstElementChild;
    for (const node of nodes) {
      if (node === at) at = at.nextElementSibling;
      else this.element.insertBefore(node, at);
    }
    this.mark();
    if (until < this.rows.length)
      this.timer = setTimeout(() => {
        if (this.element.isConnected) this.draw(until + FIRST);
      }, 0);
  }

  private mark() {
    const { selection, element, views } = this;
    for (const [row, view] of views) {
      view.element.setAttribute("aria-selected", String(selection.has(row)));
      view.element.classList.toggle("is-active", row === selection.active);
    }
    const active = selection.active && views.get(selection.active);
    if (active)
      element.setAttribute("aria-activedescendant", active.element.id);
    else element.removeAttribute("aria-activedescendant");
  }

  private rowAt(target: EventTarget | null): T | undefined {
    const element = (target as Element | null)?.closest?.("[role=option]");
    return element ? this.owners.get(element) : undefined;
  }

  private choose(row: T, by: "pointer" | "keyboard") {
    this.selection.only(row);
    this.mark();
    this.on.choose?.(by, row);
  }

  private click(event: MouseEvent) {
    take(event);
    const row = this.rowAt(event.target);
    // On a Mac, a click with Ctrl has already opened the menu.
    if (!row || (Zotero.isMac && event.ctrlKey)) return;
    const part = partAt(event);
    if (part) return this.on.act(part, row);
    if (event.shiftKey) this.selection.extend(row);
    else if (isCommand(event)) this.selection.toggle(row);
    // The second click of a double click has nothing new to say.
    else if (event.detail > 1) return;
    else return this.choose(row, "pointer");
    this.mark();
    this.on.choose?.("pointer", row);
  }

  private hover(row: T | undefined) {
    if (row === this.under) return;
    this.under = row;
    this.on.hover?.(row);
  }

  private menuHere() {
    const { active } = this.selection;
    if (!active) return;
    if (!this.selection.has(active)) this.choose(active, "keyboard");
    this.reveal(active);
    const view = this.viewOf(active);
    if (view) this.on.menu(view.element);
  }

  private key(event: KeyboardEvent) {
    if (event.isComposing) return;
    this.keyed(true);
    const { key } = event;
    const { selection } = this;
    const plain = !event.altKey && !event.ctrlKey && !event.metaKey;
    const steps = plain ? STEPS[key] : undefined;
    if (steps) {
      take(event);
      const row = selection.step(steps);
      if (!row) return;
      if (event.shiftKey) selection.extend(row);
      else selection.only(row);
      this.mark();
      this.reveal(row);
      this.on.choose?.("keyboard", row);
    } else if (key === "Enter" && plain && selection.active) {
      take(event);
      this.on.open(selection.active);
    } else if (key === "ContextMenu" || (key === "F10" && event.shiftKey)) {
      take(event);
      this.menuHere();
    } else if (key.toLowerCase() === "a" && isCommand(event)) {
      take(event);
      selection.everything();
      this.mark();
      if (selection.active) this.on.choose?.("keyboard", selection.active);
    } else if (this.on.key?.(event)) take(event);
  }
}

const STEPS: Record<string, number | undefined> = {
  ArrowDown: 1,
  ArrowUp: -1,
  PageDown: 10,
  PageUp: -10,
  Home: -Infinity,
  End: Infinity,
};

const partAt = (event: Event) =>
  (event.target as Element).closest("[data-act]")?.getAttribute("data-act");

export const listboxCSS = `
.refs-list { position: relative; outline: 0; }
.refs-group {
  padding: 9px 6px 3px;
  color: var(--refs-note);
  font-size: var(--refs-font-small);
  font-weight: 600;
  line-height: 1.42;
}
`;
