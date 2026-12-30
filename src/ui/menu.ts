import { config } from "../../package.json";
import { guard } from "../utils/guard";
import { iconURL } from "./icons";
import type { IconName } from "./icons";

export interface MenuLine {
  label: string;
  icon?: IconName;
  /** The key that does the same, shown at the end of the line. */
  key?: string;
  /** For one of several choices, or for something that is on or off. */
  checked?: boolean;
  disabled?: boolean;
  /** A submenu. Its lines are put together when it opens. */
  lines?: () => MenuEntry[];
  run?: () => void;
}

/** `null` is a line between two groups. */
export type MenuEntry = MenuLine | null;

const ID = `${config.addonRef}-menu`;

/**
 * Zotero's own menus, so that they look, close and take keys like all the
 * others. One popup per window is kept: a native menu can still deliver its
 * command after it has been hidden.
 */
function fill(popup: Element, entries: MenuEntry[]) {
  const doc = popup.ownerDocument!;
  popup.textContent = "";
  for (const entry of entries) {
    if (!entry) {
      popup.append(doc.createXULElement("menuseparator"));
      continue;
    }
    const { lines, run } = entry;
    const item = doc.createXULElement(lines ? "menu" : "menuitem");
    item.setAttribute("label", entry.label);
    if (entry.icon) {
      item.classList.add(lines ? "menu-iconic" : "menuitem-iconic");
      const image = iconURL(entry.icon);
      item.setAttribute("image", image);
      // Newer Gecko reads the image from here instead.
      (item as unknown as HTMLElement).style.setProperty(
        "--menuitem-icon",
        `url("${image}")`,
      );
    }
    if (entry.key) item.setAttribute("acceltext", entry.key);
    if (entry.checked !== undefined) {
      item.setAttribute("type", "checkbox");
      item.setAttribute("autocheck", "false");
      if (entry.checked) item.setAttribute("checked", "true");
    }
    if (entry.disabled) item.setAttribute("disabled", "true");
    if (lines) {
      const inner = doc.createXULElement("menupopup");
      // Without a line a submenu would not open, and so never be filled.
      inner.append(doc.createXULElement("menuitem"));
      inner.addEventListener("popupshowing", (event: Event) => {
        if (event.target !== inner) return;
        fill(inner, lines());
      });
      item.append(inner);
    } else if (run) {
      item.addEventListener("command", (event: Event) => {
        event.stopPropagation();
        guard("menu.run", run)();
      });
    }
    popup.append(item);
  }
}

/** Open a menu where the pointer is, or below what it belongs to. */
export function openMenu(
  doc: Document,
  entries: MenuEntry[],
  at: MouseEvent | Element,
  align: "start" | "end" = "end",
) {
  let popup = doc.getElementById(ID) as any;
  if (!popup) {
    popup = doc.createXULElement("menupopup");
    popup.id = ID;
    (doc.querySelector("popupset") || doc.documentElement!).append(popup);
  }
  popup.hidePopup?.();
  fill(popup, entries);
  if (!("nodeType" in at)) {
    popup.openPopupAtScreen(at.screenX, at.screenY, true, at);
    return;
  }
  // The button stays lit for as long as its menu is open.
  if (at.localName === "button") {
    at.setAttribute("aria-expanded", "true");
    const close = (event: Event) => {
      if (event.target !== popup) return;
      popup.removeEventListener("popuphidden", close);
      at.setAttribute("aria-expanded", "false");
    };
    popup.addEventListener("popuphidden", close);
  }
  popup.openPopup(at, `after_${align}`, 0, 2, false);
}

export function removeMenu(win: Window) {
  win.document.getElementById(ID)?.remove();
}

/** How a key is written in a menu of this system. */
export const shortcut = (key: string) =>
  Zotero.isMac ? `⌘${key}` : `Ctrl+${key}`;
