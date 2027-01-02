import { config } from "../package.json";
import { closeAPI, openAPI } from "./api";
import { libraryIndex } from "./core/libmatch";
import { refStorage } from "./core/storage";
import type { Feature } from "./kit/features";
import { winter } from "./kit/snow";
import { closeAnswers } from "./model/answers";
import { closeCitedWithin, itemsEdited, itemsGone } from "./model/citedWithin";
import { closeCorrections } from "./model/corrections";
import { libraryChanged } from "./model/holdings";
import { forgetPapers } from "./model/papers";
import { registerItemMenus, unregisterItemMenus } from "./modules/menus";
import { closePage } from "./pdf/closedPDF";
import {
  attachAllReaders,
  detachAllReaders,
  onReaderTabSelect,
  sweepReaders,
} from "./pdf/readerHook";
import { iconFile } from "./ui/icons";
import { openMenu } from "./ui/menu";
import { keepPlaces } from "./ui/pane";
import { closeWindow, openWindow, startUI, stopUI } from "./ui/start";
import { translator } from "./ui/translation";
import { dropOldSettings, moveOldSecrets } from "./utils/credentials";
import { unregisterItemPaneSections } from "./utils/itemPaneLifecycle";
import { getString } from "./utils/locale";
import { cancelAllTimers } from "./utils/window";

/**
 * Everything Refs adds to Zotero. It starts in this order and ends in the
 * opposite one: what could draw or ask goes before what it needs.
 */
export const features: Feature[] = [
  {
    id: "toolkit",
    start: () => () => ztoolkit.unregisterAll(),
  },
  {
    id: "messages",
    window: (win) =>
      win.MozXULElement.insertFTLIfNeeded(`${config.addonRef}-addon.ftl`),
  },
  {
    id: "settings",
    registered: () =>
      Zotero.PreferencePanes.register({
        pluginID: config.addonID,
        label: config.addonName,
        image: iconFile("favicon.png"),
        src: `${rootURI}content/preferences.xhtml`,
      }),
  },
  // Each file is closed for itself, so that one that can't be written
  // doesn't keep the others from it.
  { id: "answers", start: () => closeAnswers, quit: closeAnswers },
  {
    id: "translations",
    start: () => () => translator.close(),
    quit: () => translator.close(),
  },
  { id: "corrections", start: () => closeCorrections, quit: closeCorrections },
  {
    id: "citations within the library",
    start: () => closeCitedWithin,
    quit: closeCitedWithin,
  },
  {
    id: "saved lists",
    start: () => () => refStorage.flush(),
    quit: () => refStorage.flush(),
  },
  { id: "timers", start: () => cancelAllTimers },
  {
    id: "library index",
    start() {
      libraryIndex.register();
      return () => libraryIndex.unregister();
    },
  },
  {
    id: "closed PDFs",
    start: () => () => closePage(),
    window: (win) => () => closePage(win as unknown as Window),
  },
  {
    id: "side pane",
    registered() {
      // Readers left open during an update still hold the old copy's
      // callbacks. They have to go before the same IDs are registered again.
      unregisterItemPaneSections();
      startUI();
    },
    start: () => unregisterItemPaneSections,
  },
  {
    id: "place in the side pane",
    start() {
      const notify = (event: string, _type: string, ids: any[]) => {
        if (addon.data.alive && event === "select") keepPlaces(ids.map(String));
      };
      const id = Zotero.Notifier.registerObserver(
        { notify },
        ["tab"],
        "refs-place",
        // Zotero draws the pane again at 100, and then it is too late.
        1,
      );
      return () => Zotero.Notifier.unregisterObserver(id);
    },
  },
  {
    id: "what is on screen",
    start: () => stopUI,
    window(win) {
      openWindow(win as unknown as Window);
      return () => closeWindow(win as unknown as Window);
    },
  },
  winter({
    wish: () => getString("snow-wish"),
    hint: () => getString("snow-hint"),
    menu: (win, event, off) =>
      openMenu(
        win.document,
        [{ label: getString("snow-off"), run: off }],
        event,
      ),
  }),
  {
    id: "item menu",
    registered: registerItemMenus,
    start: () => unregisterItemMenus,
  },
  {
    id: "readers",
    start() {
      // Zotero may have restored readers before this copy started.
      attachAllReaders().catch((error) =>
        ztoolkit.log("[features] readers can't be reached", error),
      );
      return detachAllReaders;
    },
  },
  { id: "changes", start: watchZotero },
  {
    id: "interface for other plugins",
    start() {
      openAPI();
      return closeAPI;
    },
  },
  // Zotero may ask for the primary password here, and nothing waits for it.
  { id: "passwords", start: moveOldSecrets },
  { id: "old settings", start: dropOldSettings },
];

function onTabs(event: string, ids: Array<string | number>, extra: any) {
  if (event === "close") sweepReaders();
  // A new tab says what it is; a selected one is looked up by its ID.
  const opened = ids.filter(
    (id) =>
      event === "select" || (event === "add" && extra?.[id]?.type === "reader"),
  );
  for (const id of opened) onReaderTabSelect(String(id));
}

function onItems(event: string, ids: Array<string | number>) {
  const gone = event === "delete" || event === "trash";
  // Items can enter, leave or become related from anywhere in Zotero.
  if (gone || event === "add" || event === "modify") libraryChanged();
  const known = ids.map(Number);
  if (event === "modify") itemsEdited(known);
  if (!gone) return;
  itemsGone(new Set(known));
  // Other tabs keep their lists. A deleted item can no longer be asked for,
  // so only the IDs are passed on.
  forgetPapers(new Set(known));
}

function watchZotero() {
  const notify = (event: string, type: string, ids: any[], extra: any) => {
    if (!addon.data.alive) return;
    try {
      if (type === "tab") onTabs(event, ids, extra);
      if (type === "item") onItems(event, ids);
    } catch (error) {
      ztoolkit.log("[notify] failed", error);
    }
  };
  const id = Zotero.Notifier.registerObserver({ notify }, ["tab", "item"]);
  return () => Zotero.Notifier.unregisterObserver(id);
}
