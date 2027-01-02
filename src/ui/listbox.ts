import { el, freshID, isCommand, take } from "./dom";
import { Selection } from "./selection";

/** One row on screen. */
export interface RowView {
  readonly element: HTMLElement;
  /** Bring it up to what is known by now. */
  update(): void;
}

/** How a row was chosen; "menu" is on the way to its menu. */
export type Chooser = "pointer" | "keyboard" | "menu";

export interface ListHandlers<T> {
  /** A row that is still empty; `update` fills it. */
  draw(row: T): RowView;
  /** The user chose other rows, or the same one again. */
  choose?(by: Chooser, row: T): void;
  open(row: T): void;
  /** One of the small buttons in a row: what its `data-act` says. */
  act(name: string, row: T): void;
  menu(at: MouseEvent | Element): void;
  /** The pointer is on another row, or on none. */
  hover?(row: T | undefined): void;
  /** Any other key. True if it meant something here. */
  key?(event: KeyboardEvent): boolean;
}

/** Rows are drawn by the chunk, as the user comes near. */
const CHUNK = 10;
/** Closer than this, in px, a chunk is drawn at once. */
const CLOSE = 160;
/** The next one is drawn after this many ms at the latest. */
const LATEST = 80;

interface Chunk<T> {
  element: HTMLElement;
  rows: readonly T[];
  /** Its rows are there. Until then it only takes up their room. */
  drawn: boolean;
  /** More is known about its rows than they show. */
  stale: boolean;
  /** It is on screen, or will be with the next turn of the wheel. */
  close: boolean;
}

/**
 * A list of rows for pointer and keyboard alike. A paper may cite a thousand
 * others, so the rows in view are drawn first and the others in idle time.
 * Rows are known by what they stand for: a list that is sorted, narrowed or
 * longer keeps the elements it has, and with them what is chosen, being
 * edited or scrolled to.
 */
export class ListBox<T extends object> {
  readonly element: HTMLElement;
  readonly selection: Selection<T>;
  private rows: readonly T[] = [];
  /** Where each row is. */
  private places = new Map<T, number>();
  private heads: ReadonlyMap<T, HTMLElement> = new Map();
  private chunks: Chunk<T>[] = [];
  private readonly views = new Map<T, RowView>();
  /** The rows that show all that is known. */
  private readonly current = new Set<T>();
  private readonly owners = new WeakMap<Element, T>();
  private watch?: IntersectionObserver;
  private idle?: number;
  /** The height of a row, a guess until some are on screen. */
  private height = 60;
  /** How much of the list can be seen at once, a guess as well. */
  private room = 800;
  /** It may not be at its start: to find out, everything is laid out. */
  private moved = false;
  private under?: T;

  constructor(
    private readonly doc: Document,
    label: string,
    private readonly on: ListHandlers<T>,
    /** What scrolls, if the rows share it with others. */
    private readonly scroller?: HTMLElement,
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
      if (!this.selection.has(row)) this.choose(row, "menu");
      this.on.menu(event);
    });
    listen<KeyboardEvent>("keydown", (event) => this.key(event));
    // The list can move under a pointer that rests, as when it is scrolled.
    // That is a mouseover as well, but only a hand on the mouse moves it.
    listen<MouseEvent>("mousemove", (event) =>
      this.hover(this.rowAt(event.target)),
    );
    listen<MouseEvent>("mouseover", (event) => {
      if (this.rowAt(event.target) !== this.under) this.hover(undefined);
    });
    element.addEventListener("mouseleave", () => this.hover(undefined));
    this.box.addEventListener("scroll", this.scrolled, { passive: true });
    element.addEventListener("focus", () => {
      this.keyed(true);
      this.selection.active ??= this.selection.all()[0] ?? this.rows[0];
      this.mark();
    });
  }

  private readonly scrolled = () => {
    this.moved = true;
  };

  /** Whoever uses the keys has to see which row they are on. */
  private keyed(on: boolean) {
    this.element.classList.toggle("is-keyed", on);
  }

  /**
   * The rows from now on, with a heading before some of them. Unless there
   * is `news` they are only in another order. False if a chosen row is gone.
   */
  show(
    rows: readonly T[],
    heads: ReadonlyMap<T, HTMLElement> = new Map(),
    news = true,
  ) {
    if (news) this.current.clear();
    this.rows = rows;
    this.heads = heads;
    this.places = new Map(rows.map((row, at) => [row, at]));
    for (const [row, { element }] of this.views) {
      if (this.places.has(row)) continue;
      element.remove();
      // While the user searches, it may be back with the next letter.
      if (!rows.length) this.views.delete(row);
    }
    if (this.under && !this.places.has(this.under)) this.hover(undefined);
    const lost = this.selection.prune();
    this.cut(Math.ceil(rows.length / CHUNK));
    // A list nobody has looked at yet is seen from its start.
    const fresh = !this.chunks.some(({ close }) => close);
    const { activeElement } = this.doc;
    this.chunks.forEach((chunk, index) => {
      const next = rows.slice(index * CHUNK, (index + 1) * CHUNK);
      const same =
        chunk.drawn &&
        next.length === chunk.rows.length &&
        next.every((row, at) => row === chunk.rows[at]);
      chunk.rows = next;
      if (
        chunk.close ||
        (fresh && index * CHUNK * this.height < this.room) ||
        !this.watch ||
        // Someone is at work in it.
        (chunk.drawn && chunk.element.contains(activeElement))
      )
        this.fill(chunk);
      else if (!same) this.empty(chunk);
      else if (news) chunk.stale = true;
    });
    this.mark();
    this.prepare();
    return !lost;
  }

  viewOf(row: T): RowView | undefined {
    const at = this.places.get(row);
    if (at === undefined) return undefined;
    const chunk = this.chunks[Math.floor(at / CHUNK)];
    if (!chunk.drawn) this.fill(chunk);
    return this.views.get(row);
  }

  /** Choose rows from outside and bring the first one into view. */
  select(...rows: T[]) {
    this.selection.only(...rows);
    this.mark();
    if (rows[0]) this.reveal(rows[0]);
  }

  reveal(row: T) {
    this.moved = true;
    this.around(row);
    this.viewOf(row)?.element.scrollIntoView({ block: "nearest" });
  }

  /** What is on top now and how far it is scrolled past, to come back to. */
  get position(): Position<T> | undefined {
    const top = this.box.getBoundingClientRect().top;
    for (const { element, rows, drawn } of this.chunks) {
      if (!drawn || element.getBoundingClientRect().bottom <= top) continue;
      for (const row of rows) {
        const view = this.views.get(row);
        const box = view?.element.getBoundingClientRect();
        if (box && box.bottom > top) return { row, past: top - box.top };
      }
    }
    return undefined;
  }

  /** Without a position, or with one that is gone: from the start. */
  set position(position: Position<T> | undefined) {
    const { box } = this;
    const { row, past = 0 } = position ?? {};
    if (row && this.places.has(row) && (this.places.get(row) || past > 0)) {
      this.moved = true;
      this.around(row);
      const { element } = this.viewOf(row)!;
      const top = element.getBoundingClientRect().top;
      box.scrollTop += top - box.getBoundingClientRect().top + past;
    } else {
      if (this.chunks[0]) this.fill(this.chunks[0]);
      if (this.moved && box.scrollTop) box.scrollTop = 0;
      this.moved = false;
    }
  }

  dispose() {
    this.watch?.disconnect();
    this.watch = undefined;
    if (this.idle !== undefined)
      this.doc.defaultView?.cancelIdleCallback(this.idle);
    this.box.removeEventListener("scroll", this.scrolled);
    this.hover(undefined);
  }

  // ---------- drawing ----------

  /** What scrolls. */
  private get box() {
    return this.scroller ?? this.element;
  }

  /** As many chunks as the rows take. */
  private cut(count: number) {
    const { chunks, doc, element } = this;
    const win = doc.defaultView;
    if (count && win && "IntersectionObserver" in win)
      this.watch ??= new win.IntersectionObserver(
        (entries: IntersectionObserverEntry[]) => this.seen(entries),
        { root: this.box, rootMargin: `${CLOSE}px 0px` },
      );
    for (const chunk of chunks.splice(count)) {
      this.watch?.unobserve(chunk.element);
      chunk.element.remove();
    }
    while (chunks.length < count) {
      const part = el(doc, "div", "refs-list-chunk");
      part.setAttribute("role", "none");
      chunks.push({
        element: part,
        rows: [],
        drawn: false,
        stale: false,
        close: false,
      });
      element.append(part);
      this.watch?.observe(part);
    }
  }

  /** The user scrolled, or the place got another size. */
  private seen(entries: IntersectionObserverEntry[]) {
    for (const entry of entries) {
      const { target, isIntersecting, boundingClientRect, rootBounds } = entry;
      const chunk = this.chunks.find(({ element }) => element === target);
      if (!chunk) continue;
      chunk.close = isIntersecting;
      if (!isIntersecting) continue;
      if (rootBounds) this.room = rootBounds.height - 2 * CLOSE;
      if (chunk.drawn) this.measure(boundingClientRect.height, chunk);
      if (!chunk.drawn || chunk.stale) this.fill(chunk);
    }
    this.prepare();
  }

  /**
   * Draw the rest while there is nothing else to do. Only one chunk at a
   * time: laying it out comes on top, and that must not hold up a scroll.
   */
  private prepare() {
    const win = this.doc.defaultView;
    if (!win || this.idle !== undefined || !this.next()) return;
    this.idle = win.requestIdleCallback(
      () => {
        this.idle = undefined;
        const chunk = this.next();
        if (chunk) this.fill(chunk);
        this.prepare();
      },
      { timeout: LATEST },
    );
  }

  /** The one the user would come to first, as long as anyone is looking. */
  private next(): Chunk<T> | undefined {
    const { chunks } = this;
    const from = chunks.findIndex(({ close }) => close);
    if (from < 0) return undefined;
    const to = chunks.findLastIndex(({ close }) => close);
    let first: Chunk<T> | undefined;
    let least = Infinity;
    chunks.forEach((chunk, at) => {
      if (chunk.drawn && !chunk.stale) return;
      // Most people go down: of two that are as far away, the lower one.
      const far = at > to ? at - to : from - at + 0.5;
      if (far >= least) return;
      least = far;
      first = chunk;
    });
    return first;
  }

  /** Those further down take up as much room as this one does. */
  private measure(height: number, { rows }: Chunk<T>) {
    const usual = height / rows.length;
    if (!usual || Math.abs(usual - this.height) < 1) return;
    this.height = usual;
    let below = false;
    for (const chunk of this.chunks) {
      if (chunk.close) below = true;
      else if (below && !chunk.drawn) this.empty(chunk);
    }
  }

  /** Draw this row and those it will be seen with. */
  private around(row: T) {
    const at = Math.floor(this.places.get(row)! / CHUNK);
    for (const chunk of this.chunks.slice(Math.max(0, at - 1), at + 2))
      if (!chunk.drawn) this.fill(chunk);
  }

  private fill(chunk: Chunk<T>) {
    const nodes: Element[] = [];
    for (const row of chunk.rows) {
      const head = this.heads.get(row);
      if (head) nodes.push(head);
      const view = this.views.get(row) ?? this.on.draw(row);
      const { element } = view;
      if (!this.views.has(row)) {
        this.current.delete(row);
        this.views.set(row, view);
        this.owners.set(element, row);
        element.id = freshID("row");
        element.setAttribute("role", "option");
      }
      if (!this.current.has(row)) view.update();
      this.current.add(row);
      // Not all of them are here, so each says which one it is.
      attribute(element, "aria-posinset", this.places.get(row)! + 1);
      attribute(element, "aria-setsize", this.rows.length);
      this.markRow(row, element);
      nodes.push(element);
    }
    const { element } = chunk;
    // Move as little as possible: a row that is moved loses the focus.
    const wanted = new Set(nodes);
    for (const child of [...element.children])
      if (!wanted.has(child)) child.remove();
    let at = element.firstElementChild;
    for (const node of nodes) {
      if (node === at) at = at.nextElementSibling;
      else element.insertBefore(node, at);
    }
    element.style.height = "";
    chunk.drawn = true;
    chunk.stale = false;
  }

  /** Its rows are kept for when they are needed again. */
  private empty(chunk: Chunk<T>) {
    const { element, rows } = chunk;
    element.replaceChildren();
    element.style.height = `${Math.round(rows.length * this.height)}px`;
    chunk.drawn = chunk.stale = false;
  }

  /** Other rows were chosen. */
  private mark() {
    const { selection, element, views } = this;
    const { active } = selection;
    if (!active || !views.get(active)?.element.isConnected)
      element.removeAttribute("aria-activedescendant");
    for (const [row, { element }] of views) this.markRow(row, element);
  }

  private markRow(row: T, element: HTMLElement) {
    const { selection } = this;
    const active = row === selection.active;
    attribute(element, "aria-selected", selection.has(row));
    if (element.classList.contains("is-active") !== active)
      element.classList.toggle("is-active", active);
    if (active) attribute(this.element, "aria-activedescendant", element.id);
  }

  private rowAt(target: EventTarget | null): T | undefined {
    const element = (target as Element | null)?.closest?.("[role=option]");
    return element ? this.owners.get(element) : undefined;
  }

  private choose(row: T, by: Chooser) {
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
    if (!this.selection.has(active)) this.choose(active, "menu");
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

/** Where a list was, whatever is above that row by now. */
export interface Position<T> {
  row: T;
  past: number;
}

/** Nothing has to be laid out again for a value that is there already. */
function attribute(
  element: Element,
  name: string,
  value: string | number | boolean,
) {
  const text = String(value);
  if (element.getAttribute(name) !== text) element.setAttribute(name, text);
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
