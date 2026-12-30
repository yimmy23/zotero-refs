import type { RefItem } from "../core/types";
import { holdingOf, isWorking } from "../model/holdings";
import { getString } from "../utils/locale";
import { clearTimeout, setTimeout } from "../utils/window";
import { el, name } from "./dom";
import { icon } from "./icons";
import type { IconName } from "./icons";
import type { RowView } from "./listbox";
import { statusMark } from "./marks";
import { authorYear, citedText, printedOf, titleOf } from "./paperText";
import { readingOf } from "./zest";
import type { Reading } from "./zest";

/**
 * One paper in the side pane: its number, its title on up to two lines, who
 * and when, and at the end only one thing: is it in the library?
 */
export interface RowOptions {
  /** Its place in the printed list. */
  number(ref: RefItem): string;
  /** The paper in view is a library item, so others can be linked to it. */
  linkable: boolean;
  /** New items can be added to this library. */
  editable: boolean;
}

type Slot =
  | { kind: "unknown" }
  | {
      kind: "working" | "add" | "link" | "held";
      tip: string;
      reading?: Reading;
    };

/** What the end of a row shows, and what a click there does. */
export function slotOf(
  ref: RefItem,
  { linkable, editable }: Pick<RowOptions, "linkable" | "editable">,
): Slot {
  if (isWorking(ref)) return { kind: "working", tip: getString("row-working") };
  const holding = holdingOf(ref);
  if (!holding || !(holding.item || editable)) return { kind: "unknown" };
  const { item, linked } = holding;
  if (!item)
    return {
      kind: "add",
      tip: getString(linkable ? "do-add-linked" : "do-add", {
        args: { count: 1 },
      }),
    };
  if (linkable && editable && !linked)
    return { kind: "link", tip: getString("row-link") };
  const reading = readingOf(item);
  return {
    kind: "held",
    reading,
    tip: reading
      ? `${getString("row-held")} · ${getString(`reading-${reading.state}`)}`
      : getString("row-held"),
  };
}

const SLOT_ICON = { add: "plus", link: "link", held: "check" } as const;

function slotMark(doc: Document, slot: Slot): Element | undefined {
  if (slot.kind === "unknown") return undefined;
  if (slot.kind === "working") return el(doc, "span", "refs-spinner");
  return slot.reading
    ? statusMark(doc, slot.reading)
    : icon(doc, SLOT_ICON[slot.kind]);
}

/** A button for the pointer; the keyboard has the menu and its shortcuts. */
function part(doc: Document, act: string, tip: string, ...content: Element[]) {
  const element = el(doc, "button", "refs-part", ...content);
  element.type = "button";
  element.tabIndex = -1;
  element.dataset.act = act;
  if (tip) name(element, tip);
  return element;
}

export function paperRow(
  doc: Document,
  ref: RefItem,
  options: RowOptions,
): RowView {
  const element = el(doc, "div", "refs-row");
  let drawn = "";
  return {
    element,
    update() {
      // The field is open: what is under it has to wait.
      if (element.classList.contains("is-editing")) return;
      const number = options.number(ref);
      const title = titleOf(ref);
      const slot = slotOf(ref, options);
      const facts = {
        number,
        located: ref.page !== undefined,
        title: title ?? printedOf(ref),
        printed: !title,
        retracted: !!ref.retracted,
        who: authorYear(ref),
        cited: citedText(ref),
        journal: ref.primaryVenue ?? "",
        slot,
      };
      // Only what changed is worth a new layout.
      const now = JSON.stringify(facts);
      if (now === drawn) return;
      drawn = now;
      paint(doc, element, facts);
    },
  };
}

function paint(
  doc: Document,
  element: HTMLElement,
  facts: {
    number: string;
    located: boolean;
    title: string;
    printed: boolean;
    retracted: boolean;
    who: string;
    cited: string;
    journal: string;
    slot: Slot;
  },
) {
  const { number, title, printed, retracted, slot } = facts;
  const place = facts.located
    ? getString("do-find-entry", { args: { number } })
    : "";
  const digits = place
    ? part(doc, "number", place, el(doc, "span", "", number))
    : el(doc, "span", "", number);
  digits.classList.add("refs-row-number");
  const heading = el(doc, "div", "refs-row-title", title);
  const parts = printed
    ? [el(doc, "span", "", getString("row-unnamed"))]
    : [
        facts.who && el(doc, "span", "", facts.who),
        facts.cited && el(doc, "span", "", facts.cited),
        facts.journal && el(doc, "span", "refs-row-journal", facts.journal),
      ];
  if (retracted) {
    const mark = el(
      doc,
      "span",
      "refs-retracted",
      getString("retracted-badge"),
    );
    mark.title = getString("retracted-tip");
    parts.unshift(mark);
  }
  const line = el(doc, "div", "refs-row-facts", ...parts);
  const mark = slotMark(doc, slot);
  const end =
    slot.kind === "unknown" || slot.kind === "working"
      ? el(doc, "span", "", mark)
      : part(doc, "slot", slot.tip, mark!);
  end.classList.add("refs-row-slot", `is-${slot.kind}`);
  element.classList.toggle("is-printed", printed);
  element.setAttribute(
    "aria-label",
    [
      number,
      title,
      ...parts.map((entry) => entry && entry.textContent),
      slot.kind !== "unknown" && slot.tip,
    ]
      .filter(Boolean)
      .join(". "),
  );
  element.replaceChildren(
    digits,
    el(doc, "div", "refs-row-text", heading, line),
    el(
      doc,
      "div",
      "refs-row-tools",
      part(doc, "copy", getString("row-copy"), icon(doc, "copy")),
      part(doc, "more", getString("row-more"), icon(doc, "more")),
    ),
    end,
  );
}

/** Say on the row itself that it is on the clipboard now. */
export function flashCopied(row: HTMLElement) {
  const doc = row.ownerDocument!;
  const button = row.querySelector("[data-act=copy]");
  if (!button) return;
  const swap = (to: IconName) => button.replaceChildren(icon(doc, to));
  clearTimeout(flashing.get(row));
  row.classList.add("is-copied");
  swap("check");
  flashing.set(
    row,
    setTimeout(() => {
      row.classList.remove("is-copied");
      swap("copy");
    }, 1400),
  );
}

const flashing = new WeakMap<HTMLElement, number>();

const flat = (text: string) => text.replace(/\s+/g, " ").trim();

/**
 * Correct a citation where it stands. Enter or leaving the field keeps the
 * change, Escape drops it; `done` gets the new text only if there is one.
 */
export function editRow(
  row: HTMLElement,
  text: string,
  done: (text?: string) => void,
) {
  if (row.classList.contains("is-editing")) return;
  const doc = row.ownerDocument!;
  const field = el(doc, "textarea", "refs-row-field");
  field.value = text;
  field.rows = Math.min(8, Math.max(2, Math.ceil(text.length / 42)));
  field.setAttribute("aria-label", getString("row-edit"));
  const box = el(
    doc,
    "div",
    "refs-row-editor",
    field,
    el(doc, "div", "refs-row-hint", getString("row-edit-hint")),
  );
  let open = true;
  const close = (keep: boolean) => {
    if (!open) return;
    open = false;
    const value = flat(field.value);
    row.classList.remove("is-editing");
    box.remove();
    done(keep && value && value !== flat(text) ? value : undefined);
  };
  field.addEventListener("keydown", (event: KeyboardEvent) => {
    event.stopPropagation();
    // Until an input method has finished, its keys belong to it.
    if (event.isComposing) return;
    if (event.key === "Escape") close(false);
    else if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      close(true);
    }
  });
  field.addEventListener("blur", () => {
    // Still active: only the window went to the back.
    if (doc.activeElement !== field) close(true);
  });
  row.classList.add("is-editing");
  row.append(box);
  field.focus();
}

export const paperRowCSS = `
.refs-row {
  position: relative;
  display: grid;
  grid-template-columns: var(--refs-number-width, 22px) minmax(0, 1fr) 24px;
  column-gap: 4px;
  align-items: center;
  padding: 3px 4px 3px 2px;
  border-radius: 5px;
  color: var(--fill-primary);
  cursor: default;
}
.refs-list.is-unnumbered .refs-row { grid-template-columns: minmax(0, 1fr) 24px; padding-inline-start: 6px; }
.refs-list.is-unnumbered .refs-row-number { display: none; }
.refs-row:hover { background-color: var(--fill-quinary); }
.refs-row[aria-selected="true"] { background-color: var(--refs-accent-wash); }
.refs-list.is-keyed:focus .refs-row.is-active { outline: 2px solid var(--refs-accent-icon); outline-offset: -2px; }
.refs-part {
  appearance: none;
  display: grid;
  box-sizing: border-box;
  min-width: 0;
  min-height: 0;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 5px;
  background: none;
  color: var(--refs-note);
  font: inherit;
  cursor: default;
  place-items: center;
}
.refs-row-number {
  align-self: start;
  justify-self: end;
  padding-inline: 2px 4px;
  color: var(--refs-note);
  font-size: var(--refs-font-small);
  font-variant-numeric: tabular-nums;
  line-height: calc(var(--zotero-font-size, 13px) * 1.46);
}
button.refs-row-number { cursor: pointer; }
button.refs-row-number:hover { color: var(--refs-accent-word); text-decoration: underline; text-underline-offset: 2px; }
.refs-row-text { min-width: 0; }
.refs-row-title {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: var(--zotero-font-size, 13px);
  line-height: 1.46;
  overflow-wrap: anywhere;
}
.refs-row.is-printed .refs-row-title { -webkit-line-clamp: 3; }
.refs-row-facts {
  display: flex;
  flex-wrap: wrap;
  height: 1.42em;
  overflow: hidden;
  color: var(--refs-note);
  font-size: var(--refs-font-small);
  line-height: 1.42;
}
.refs-row-facts > span { flex: 0 1 auto; min-width: 0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.refs-row-facts > span + span::before { content: " · "; white-space: pre; }
.refs-row-facts > .refs-row-journal { flex: 1 1 7em; max-width: max-content; }
.refs-retracted { color: var(--refs-error); font-weight: 600; }
.refs-retracted + span::before { color: var(--refs-note); font-weight: 400; }
.refs-row-tools { position: absolute; inset-block-end: 1px; inset-inline-end: 28px; display: none; }
.refs-row-tools > .refs-part { width: 24px; height: 22px; }
.refs-row-tools > .refs-part:hover,
.refs-row-slot:is(button):hover { background-color: var(--fill-quarternary); color: var(--fill-primary); }
:is(.refs-row:hover, .refs-row.is-copied) .refs-row-tools { display: flex; }
:is(.refs-row:hover, .refs-row.is-copied) .refs-row-facts { margin-inline-end: 50px; }
.refs-row-slot { display: grid; width: 24px; height: 24px; place-items: center; }
.refs-row-slot.is-add { color: var(--refs-accent-icon); }
.refs-spinner {
  width: 12px;
  height: 12px;
  box-sizing: border-box;
  border: 1.5px solid var(--fill-quarternary);
  border-block-start-color: var(--refs-accent-icon);
  border-radius: 50%;
  animation: refs-spin .8s linear infinite;
}
@keyframes refs-spin { to { transform: rotate(1turn); } }
.refs-row.is-editing > :not(.refs-row-number, .refs-row-editor) { display: none; }
.refs-row-editor { grid-column: 2 / -1; min-width: 0; }
.refs-list.is-unnumbered .refs-row-editor { grid-column: 1 / -1; }
.refs-row-field {
  display: block;
  box-sizing: border-box;
  width: 100%;
  margin: 0;
  padding: 4px 6px;
  border: 0;
  border-radius: 5px;
  outline: 2px solid var(--refs-accent-icon);
  outline-offset: -1px;
  background-color: var(--material-background, Field);
  color: var(--fill-primary);
  font: inherit;
  font-size: var(--zotero-font-size, 13px);
  line-height: 1.46;
  resize: vertical;
}
.refs-row-hint { padding: 3px 0 1px; color: var(--refs-note); font-size: var(--refs-font-label); line-height: 1.42; }
`;
