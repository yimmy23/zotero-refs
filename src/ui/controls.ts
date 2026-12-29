import { config } from "../../package.json";
import { getString } from "../utils/locale";

/** Shared search surface across all three literature lists. */
export function createSearch(body: HTMLElement, placeholder: string) {
  const doc = body.ownerDocument!;
  const box = doc.createElement("div");
  box.className = "references-search";
  const input = doc.createElement("input");
  input.type = "search";
  input.placeholder = placeholder;
  input.setAttribute("aria-label", placeholder);
  const reset = () => {
    input.value = "";
    input.dispatchEvent(new doc.defaultView!.Event("input", { bubbles: true }));
    input.focus();
  };
  input.addEventListener("keydown", (event: KeyboardEvent) => {
    if (event.key === "Escape" && input.value) {
      event.preventDefault();
      reset();
    }
  });
  const count = doc.createElement("span");
  count.className = "references-filter-count";
  count.setAttribute("aria-live", "polite");
  box.append(input, count);
  // Gecko 153+ gives chrome search inputs their own clear button.
  if (!(Zotero.platformMajorVersion >= 153)) {
    const clear = doc.createElement("button");
    clear.type = "button";
    clear.className = "references-search-clear";
    clear.textContent = "×";
    clear.title = getString("panel-clear-search");
    clear.setAttribute("aria-label", clear.title);
    clear.hidden = true;
    input.addEventListener("input", () => {
      clear.hidden = !input.value;
    });
    clear.addEventListener("click", reset);
    box.append(clear);
  }
  body.append(box);
  return input;
}

/** Keep original toolbar SVGs, with visible text and keyboard-native buttons. */
export function actionButton(
  doc: Document,
  icon: string,
  label: string,
  tip = label,
) {
  const button = doc.createElement("button");
  button.type = "button";
  button.className = "references-button references-labeled-button";
  button.title = tip;
  const glyph = doc.createElement("span");
  glyph.className = `references-icon-button ${icon}`;
  glyph.setAttribute("aria-hidden", "true");
  button.append(glyph, label);
  return button;
}

/** An unlabelled button; its name is available to tooltips and readers. */
export function iconButton(
  doc: Document,
  icon: string,
  label: string,
  tip = label,
) {
  const button = doc.createElement("button");
  button.type = "button";
  button.className = `references-icon-button ${icon}`;
  button.title = tip;
  button.setAttribute("aria-label", label);
  return button;
}

export interface MenuEntry {
  label: string;
  run: () => void;
  disabled?: boolean;
}

export const LIST_MENU_ID = `${config.addonRef}-list-menu`;

/**
 * Open a native menu below its button; `null` is a separator. One menupopup
 * per window is reused, because a native menu can still deliver its command
 * after it has been hidden.
 */
export function openMenu(
  anchor: HTMLElement,
  entries: Array<MenuEntry | null>,
) {
  const doc = anchor.ownerDocument!;
  let popup = doc.getElementById(LIST_MENU_ID) as any;
  if (!popup) {
    popup = doc.createXULElement("menupopup");
    popup.id = LIST_MENU_ID;
    (doc.querySelector("popupset") || doc.documentElement!).append(popup);
  }
  popup.textContent = "";
  for (const entry of entries) {
    if (!entry) {
      popup.append(doc.createXULElement("menuseparator"));
      continue;
    }
    const item = doc.createXULElement("menuitem");
    item.setAttribute("label", entry.label);
    if (entry.disabled) item.setAttribute("disabled", "true");
    item.addEventListener("command", entry.run);
    popup.append(item);
  }
  popup.openPopup(anchor, "after_end", 0, 2);
}

/** Show a message instead of rows. Without rows there is nothing to filter. */
export function setListMessage(list: HTMLElement, message: string) {
  let empty = list.querySelector<HTMLElement>(":scope > .references-empty");
  const search =
    list.parentElement?.querySelector<HTMLElement>(".references-search");
  if (search)
    search.hidden = !!message && !list.querySelector(".references-row");
  if (!message) {
    empty?.remove();
    return;
  }
  if (!empty) {
    empty = list.ownerDocument!.createElement("div");
    empty.className = "references-empty";
    empty.setAttribute("role", "status");
    list.append(empty);
  }
  empty.textContent = message;
}
