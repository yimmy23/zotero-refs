import { getString } from "../utils/locale";
import { el, name, take } from "./dom";
import { icon } from "./icons";
import type { IconName } from "./icons";

export interface ButtonOptions {
  icon?: IconName;
  /** The words on it. Without them it is an icon that has a name. */
  label?: string;
  name?: string;
  tip?: string;
  /** "main" is the one step that is most likely next. */
  kind?: "plain" | "soft" | "main" | "link";
  disabled?: boolean;
  /** Finds the button again when what is around it was drawn anew. */
  key?: string;
  /** A mouse shortcut for something the keyboard reaches in another way. */
  pointer?: boolean;
  run(event: MouseEvent): void;
}

export function button(
  doc: Document,
  options: ButtonOptions,
): HTMLButtonElement {
  const { label, kind = "plain" } = options;
  const element = el(
    doc,
    "button",
    kind === "link"
      ? "refs-link"
      : `refs-button is-${kind}${label ? "" : " is-icon"}`,
    options.icon && icon(doc, options.icon),
    label && el(doc, "span", "", label),
  );
  element.type = "button";
  element.disabled = !!options.disabled;
  if (options.key) element.dataset.key = options.key;
  if (options.pointer) element.tabIndex = -1;
  if (!label) name(element, options.name ?? "", options.tip);
  else if (options.tip) element.title = options.tip;
  element.addEventListener("click", (event: MouseEvent) => {
    take(event);
    options.run(event);
  });
  return element;
}

export interface Tab<T extends string> {
  value: T;
  label: string;
  /** How many there are, where that is known. */
  count?: string;
  tip?: string;
}

/** Pages of one place, one of them open. Arrow keys go from one to another. */
export function tabs<T extends string>(
  doc: Document,
  label: string,
  pick: (value: T) => void,
) {
  const element = el(doc, "div", "refs-tabs");
  element.setAttribute("role", "tablist");
  element.setAttribute("aria-label", label);
  const buttons = new Map<T, { tab: HTMLElement; count: HTMLElement }>();
  element.addEventListener("keydown", (event: KeyboardEvent) => {
    const all = [...buttons];
    const at = all.findIndex(([, { tab }]) => tab === event.target);
    const rtl = doc.dir === "rtl" ? -1 : 1;
    const step =
      event.key === "ArrowRight" ? rtl : event.key === "ArrowLeft" ? -rtl : 0;
    if (at < 0 || !step || !all[at + step]) return;
    take(event);
    const [value, { tab }] = all[at + step];
    tab.focus();
    pick(value);
  });
  return {
    element,
    show(shown: Tab<T>[], open: T) {
      for (const { value, label, count = "", tip = "" } of shown) {
        let entry = buttons.get(value);
        if (!entry) {
          const tab = el(doc, "button");
          tab.type = "button";
          tab.setAttribute("role", "tab");
          tab.addEventListener("click", (event) => {
            take(event);
            pick(value);
          });
          entry = { tab, count: el(doc, "span", "refs-tab-count") };
          tab.append(el(doc, "span", "", label), entry.count);
          buttons.set(value, entry);
          element.append(tab);
        }
        entry.count.textContent = count;
        entry.tab.title = tip;
        entry.tab.setAttribute("aria-selected", String(value === open));
        entry.tab.tabIndex = value === open ? 0 : -1;
      }
    },
  };
}

/**
 * A search field. Escape empties it and, once it is empty, leaves it; the
 * down arrow goes on to what was found.
 */
export function searchField(
  doc: Document,
  options: {
    label: string;
    change(words: string): void;
    leave(): void;
    enter(): void;
  },
) {
  const input = el(doc, "input");
  input.type = "text";
  input.placeholder = options.label;
  input.setAttribute("aria-label", options.label);
  input.setAttribute("spellcheck", "false");
  const set = (words: string) => {
    input.value = words;
    clear.hidden = !words;
  };
  const change = () => {
    clear.hidden = !input.value;
    options.change(input.value.trim());
  };
  const clear = button(doc, {
    icon: "close",
    name: getString("search-clear"),
    pointer: true,
    run: () => {
      set("");
      change();
      input.focus();
    },
  });
  clear.hidden = true;
  input.addEventListener("input", change);
  input.addEventListener("keydown", (event: KeyboardEvent) => {
    // Until an input method has finished, its keys belong to it.
    if (event.isComposing) return;
    if (event.key === "Escape") {
      take(event);
      if (!input.value) return options.leave();
      set("");
      change();
    } else if (event.key === "ArrowDown" || event.key === "Enter") {
      take(event);
      options.enter();
    } else event.stopPropagation();
  });
  const element = el(doc, "div", "refs-search", icon(doc, "search"));
  element.append(input, clear);
  return { element, input, set };
}

export const buttonsCSS = `
.refs-button {
  appearance: none;
  box-sizing: border-box;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-width: 24px;
  height: 24px;
  min-height: 0;
  max-height: none;
  margin: 0;
  padding: 0 8px 0 6px;
  border: 0;
  border-radius: 5px;
  background-color: transparent;
  color: var(--refs-note);
  font: inherit;
  font-size: var(--refs-font-control);
  line-height: 1;
  white-space: nowrap;
  cursor: default;
}
.refs-button.is-icon { width: 24px; padding: 0; }
.refs-button.is-soft { padding: 0 10px; background-color: var(--fill-quinary); color: var(--fill-primary); }
.refs-button.is-main { padding: 0 11px; background-color: var(--refs-accent); color: var(--refs-on-accent); font-weight: 600; }
.refs-button.is-plain:hover { background-color: var(--fill-quinary); color: var(--fill-primary); }
.refs-button.is-soft:hover { background-color: var(--fill-quarternary); }
.refs-button.is-main:hover { background-color: color-mix(in srgb, var(--refs-accent) 88%, var(--fill-primary)); }
.refs-button.is-plain:active,
.refs-button.is-plain[aria-expanded="true"],
.refs-button.is-plain[aria-pressed="true"] { background-color: var(--fill-quarternary); color: var(--fill-primary); }
.refs-button:disabled { opacity: .4; pointer-events: none; }
.refs-button[hidden] { display: none; }
.refs-link {
  appearance: none;
  min-width: 0;
  min-height: 0;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 3px;
  background: none;
  color: var(--refs-accent-word);
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.refs-link:hover { text-decoration: underline; text-underline-offset: 2px; }
.refs-link:disabled { color: var(--refs-note); text-decoration: none; cursor: default; }
.refs-tabs {
  display: inline-flex;
  flex: 0 1 auto;
  box-sizing: border-box;
  min-width: 0;
  padding: 2px;
  border-radius: 6px;
  background-color: var(--fill-quinary);
}
/*
 * A count that has no room next to its name wraps out of sight. The one of
 * the open tab stays the longest.
 */
.refs-tabs > button {
  appearance: none;
  display: inline-flex;
  flex: 0 10000 auto;
  flex-wrap: wrap;
  align-content: flex-start;
  justify-content: center;
  gap: 4px;
  min-width: min-content;
  height: 20px;
  min-height: 0;
  max-height: none;
  margin: 0;
  padding: 0 clamp(6px, 2.6cqi, 9px);
  border: 0;
  border-radius: 4px;
  overflow: hidden;
  background: none;
  color: var(--refs-note);
  font: inherit;
  font-size: var(--refs-font-small);
  line-height: 20px;
  white-space: nowrap;
  cursor: default;
}
.refs-tabs > button:hover { color: var(--fill-primary); }
.refs-tabs > button[aria-selected="true"] {
  flex-shrink: 1;
  background-color: var(--refs-raised);
  color: var(--fill-primary);
  box-shadow: 0 0 0 .5px var(--fill-quarternary), 0 1px 1px rgb(0 0 0 / 6%);
}
.refs-tab-count { color: var(--refs-note); font-variant-numeric: tabular-nums; }
.refs-tab-count:empty { display: none; }
.refs-search {
  display: flex;
  box-sizing: border-box;
  align-items: center;
  gap: 6px;
  min-width: 0;
  height: 24px;
  padding: 0 0 0 7px;
  border-radius: 5px;
  background-color: var(--fill-quinary);
  color: var(--refs-note);
}
.refs-search > input {
  appearance: none;
  flex: 1;
  min-width: 0;
  height: 100%;
  min-height: 0;
  margin: 0;
  padding: 0;
  border: 0;
  outline: 0;
  background: none;
  color: var(--fill-primary);
  font: inherit;
  font-size: var(--refs-font-control);
}
.refs-search > input::placeholder { color: var(--refs-note); opacity: 1; }
.refs-search:focus-within { box-shadow: 0 0 0 2px var(--refs-accent-icon); }
:is(.refs-button, .refs-link, .refs-tabs > button):focus-visible { outline: 2px solid var(--refs-accent-icon); outline-offset: 0; }
`;
