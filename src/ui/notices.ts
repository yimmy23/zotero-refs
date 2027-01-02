import { getString } from "../utils/locale";
import { clearTimeout, setTimeout } from "../utils/window";
import { button } from "./buttons";
import { el } from "./dom";
import { icon } from "./icons";
import type { IconName } from "./icons";

export interface NoticeAction {
  label: string;
  icon?: IconName;
  run(): void;
}

/**
 * One thing worth saying about a list, in one line above it: what is going
 * on, what was done, what went wrong, and the one step that answers it.
 */
export interface Notice {
  kind: "busy" | "done" | "info" | "error";
  text: string;
  icon?: IconName;
  /** How far along, 0 to 1. */
  progress?: number;
  action?: NoticeAction;
  /** What is only good to know goes by itself. */
  passing?: boolean;
  /** What stays until it was read can be put away. */
  closable?: boolean;
  /** The user put it away. */
  closed?(): void;
}

const ICONS: Record<Notice["kind"], IconName> = {
  busy: "import",
  done: "check",
  info: "info",
  error: "warning",
};

/** Long enough to read, and longer where there is something to decide. */
const STAY = 5_000;
const STAY_WITH_ACTION = 12_000;

interface Shown {
  element: HTMLElement;
  text: HTMLElement;
  bar?: HTMLElement;
  timer?: number;
  /** What the parts other than text and progress were drawn from. */
  look: string;
  notice: Notice;
}

/** The notices above one list. Each has a name, so it can be replaced. */
export class NoticeStack {
  readonly element: HTMLElement;
  private readonly shown = new Map<string, Shown>();
  /** How far the list was scrolled to keep its rows where they were. */
  private lent = 0;

  /** `below` is the list that scrolls under the notices. */
  constructor(
    private readonly doc: Document,
    private readonly below: HTMLElement,
  ) {
    this.element = el(doc, "div", "refs-notices");
    this.element.setAttribute("aria-live", "polite");
  }

  /** Could anyone see a notice here? */
  inSight(): boolean {
    const { element, doc } = this;
    return (
      element.isConnected &&
      !doc.hidden &&
      !!element.parentElement?.getClientRects().length
    );
  }

  show(key: string, notice: Notice) {
    this.steady(() => this.put(key, notice));
  }

  hide(key: string) {
    const entry = this.shown.get(key);
    if (!entry) return;
    clearTimeout(entry.timer);
    this.shown.delete(key);
    this.steady(() => entry.element.remove());
  }

  clear() {
    for (const key of [...this.shown.keys()]) this.hide(key);
  }

  /**
   * A notice comes and goes while someone works in the list below. The rows
   * must not jump away from under the pointer: scroll by as much as they
   * were pushed, and give that back later.
   */
  private steady(change: () => void) {
    const { below } = this;
    const busy =
      below.matches(":hover") || below.contains(this.doc.activeElement);
    const before = below.getBoundingClientRect().top;
    change();
    const moved = below.getBoundingClientRect().top - before;
    if (!moved) return;
    if (moved > 0) {
      if (!busy) return;
      below.scrollTop += moved;
      this.lent += moved;
    } else {
      const back = busy ? -moved : Math.min(-moved, this.lent);
      below.scrollTop -= back;
      this.lent = Math.max(0, this.lent - back);
    }
  }

  private put(key: string, notice: Notice) {
    const look = JSON.stringify([
      notice.kind,
      notice.icon,
      notice.action?.label,
      notice.progress === undefined,
      notice.closable,
    ]);
    let entry = this.shown.get(key);
    if (entry?.look !== look) {
      const fresh = this.draw(key, notice, look);
      if (entry) {
        clearTimeout(entry.timer);
        entry.element.replaceWith(fresh.element);
      } else this.element.append(fresh.element);
      this.shown.set(key, (entry = fresh));
    }
    entry.notice = notice;
    if (entry.text.textContent !== notice.text)
      entry.text.textContent = notice.text;
    entry.bar?.style.setProperty(
      "--refs-done",
      `${Math.round((notice.progress ?? 0) * 100)}%`,
    );
    this.wait(key, entry);
  }

  private draw(key: string, notice: Notice, look: string): Shown {
    const { doc } = this;
    const text = el(doc, "span", "refs-notice-text");
    const element = el(
      doc,
      "div",
      `refs-notice is-${notice.kind}`,
      icon(doc, notice.icon ?? ICONS[notice.kind]),
      text,
    );
    if (notice.kind === "error") element.setAttribute("role", "alert");
    let bar: HTMLElement | undefined;
    if (notice.progress !== undefined) {
      bar = el(doc, "span", "refs-notice-bar");
      element.append(bar);
    }
    element.append(el(doc, "span", "refs-space"));
    if (notice.action)
      element.append(
        button(doc, {
          label: notice.action.label,
          icon: notice.action.icon,
          // Always the step of the latest notice under this name.
          run: () => this.shown.get(key)?.notice.action?.run(),
        }),
      );
    if (notice.closable)
      element.append(
        button(doc, {
          icon: "close",
          name: getString("close"),
          run: () => {
            const closed = this.shown.get(key)?.notice.closed;
            this.hide(key);
            closed?.();
          },
        }),
      );
    // Nobody loses a notice while pointing at it.
    element.addEventListener("mouseenter", () => {
      const entry = this.shown.get(key);
      if (entry) clearTimeout(entry.timer);
    });
    element.addEventListener("mouseleave", () => {
      const entry = this.shown.get(key);
      if (entry) this.wait(key, entry);
    });
    return { element, text, bar, look, notice };
  }

  private wait(key: string, entry: Shown) {
    clearTimeout(entry.timer);
    if (!entry.notice.passing) return;
    entry.timer = setTimeout(
      () => {
        if (this.shown.get(key) === entry) this.hide(key);
      },
      entry.notice.action ? STAY_WITH_ACTION : STAY,
    );
  }
}

export const noticesCSS = `
.refs-notices { display: flex; flex-direction: column; gap: 4px; margin-block-end: 5px; }
.refs-notices:empty { display: none; }
.refs-notice {
  display: flex;
  box-sizing: border-box;
  align-items: center;
  gap: 8px;
  min-height: 28px;
  padding: 2px 3px 2px 9px;
  border-radius: 5px;
  background-color: var(--fill-quinary);
  font-size: var(--refs-font-control);
  line-height: 18px;
}
.refs-notice > .refs-icon { color: var(--refs-note); }
.refs-notice-text { min-width: 0; padding-block: 3px; overflow-wrap: anywhere; }
.refs-notice.is-error > :is(.refs-icon, .refs-notice-text) { color: var(--refs-error); }
.refs-space { flex: 1 1 0; min-width: 0; }
.refs-notice > .refs-space { margin-inline: -4px; }
.refs-notice-bar {
  flex: 0 1 70px;
  min-width: 24px;
  height: 3px;
  border-radius: 2px;
  background: linear-gradient(var(--refs-accent), var(--refs-accent)) no-repeat left / var(--refs-done) 100%, var(--fill-quarternary);
}
[dir="rtl"] .refs-notice-bar { background-position-x: right; }
.refs-notice > .refs-button { min-height: 22px; height: 22px; }
`;
