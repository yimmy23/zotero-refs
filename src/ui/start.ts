import { clearPopupTranslations } from "../core/popupTranslation";
import { closeCards } from "./card";
import { removeMenu } from "./menu";
import { forgetPanes, registerPane } from "./pane";
import { closePages } from "./trailPage";
import { registerTheme, unregisterTheme } from "./theme";

/** Everything Refs draws, from the start of the plugin to its end. */

/** What is added to Zotero once. Zotero takes it away with the plugin. */
export function startUI() {
  registerPane();
}

export function openWindow(win: Window) {
  registerTheme(win);
}

export function closeWindow(win: Window) {
  closeCards(win);
  removeMenu(win);
  unregisterTheme(win);
}

/** What is on screen goes at once; the windows are closed one by one. */
export function stopUI() {
  closeCards();
  closePages();
  forgetPanes();
  clearPopupTranslations();
}
