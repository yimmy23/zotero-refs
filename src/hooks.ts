import { closeAPI, openAPI } from "./api";
import { cancelAllTimers } from "./utils/window";
import { unregisterItemPaneSections } from "./utils/itemPaneLifecycle";
import { initLocale } from "./utils/locale";
import { registerPrefsScripts } from "./modules/preferenceScript";
import { dropOldSettings, moveOldSecrets } from "./utils/credentials";
import { config } from "../package.json";
import { libraryIndex } from "./core/libmatch";
import { refStorage } from "./core/storage";
import { closeAnswers } from "./model/answers";
import { closeCorrections } from "./model/corrections";
import { closeCitedWithin, itemsEdited, itemsGone } from "./model/citedWithin";
import { libraryChanged } from "./model/holdings";
import { forgetPapers } from "./model/papers";
import { openPage } from "./ui/trailPage";
import { guard } from "./utils/guard";
import { closeWindow, openWindow, startUI, stopUI } from "./ui/start";
import { registerItemMenus, unregisterItemMenus } from "./modules/menus";
import { registerDevEval, unregisterDevEval } from "./modules/devEval";
import { closePage } from "./pdf/closedPDF";
import {
  attachAllReaders,
  detachAllReaders,
  onReaderTabSelect,
  sweepReaders,
} from "./pdf/readerHook";

let observer: string | undefined;

/** Runs one part of startup; a part that fails must not stop the others. */
function attempt(part: string, run: () => unknown) {
  const report = (error: unknown) => {
    ztoolkit.log(`[startup] ${part} failed`, error);
    Zotero.logError(error as Error);
  };
  try {
    const result = run();
    if (result instanceof Promise) result.catch(report);
  } catch (error) {
    report(error);
  }
}

/** Everything Refs adds to Zotero once, in this order. */
const parts: Record<string, () => unknown> = {
  messages: initLocale,
  settings: () =>
    Zotero.PreferencePanes.register({
      pluginID: config.addonID,
      label: config.addonName,
      image: `chrome://${config.addonRef}/content/icons/favicon.png`,
      src: `${rootURI}content/preferences.xhtml`,
    }),
  "library index": () => libraryIndex.register(),
  passwords: moveOldSecrets,
  "old settings": dropOldSettings,
  // Readers left open during an update still hold the old copy's callbacks.
  // They have to go before the same section IDs are registered again.
  "old sections": unregisterItemPaneSections,
  interface: startUI,
  "item menu": registerItemMenus,
};

async function onStartup() {
  const { initializationPromise, unlockPromise, uiReadyPromise } = Zotero;
  await Promise.all([initializationPromise, unlockPromise, uiReadyPromise]);
  // Switched off again while Zotero was still starting.
  if (!addon.data.alive) return;

  registerDevEval();
  for (const [part, run] of Object.entries(parts)) attempt(part, run);

  const notify = (event: string, type: string, ids: any[], extra: any) => {
    if (!addon.data.alive) return;
    try {
      onNotify(event, type, ids, extra);
    } catch (error) {
      ztoolkit.log("[notify] failed", error);
    }
  };
  observer = Zotero.Notifier.registerObserver({ notify }, ["tab", "item"]);

  Zotero.getMainWindows().forEach(onMainWindowLoad);
  // Zotero may have restored readers before this copy started.
  void attachAllReaders();
  openAPI();
  addon.data.initialized = true;
}

function onMainWindowLoad(win: _ZoteroTypes.MainWindow) {
  win.MozXULElement.insertFTLIfNeeded(`${config.addonRef}-addon.ftl`);
  openWindow(win as unknown as Window);
}

function onMainWindowUnload(win: Window) {
  closePage(win);
  closeWindow(win);
}

async function onShutdown() {
  addon.data.alive = false;
  closeAPI();
  unregisterDevEval();
  if (observer) Zotero.Notifier.unregisterObserver(observer);
  observer = undefined;
  // What is on screen goes first, then what could draw it again.
  stopUI();
  unregisterItemPaneSections();
  unregisterItemMenus();
  detachAllReaders();
  closePage();
  libraryIndex.unregister();
  cancelAllTimers();
  try {
    await refStorage.flush();
    await closeCitedWithin();
    await closeCorrections();
    await closeAnswers();
  } catch (error) {
    ztoolkit.log("[shutdown] saved lists could not be written", error);
  }
  for (const win of Zotero.getMainWindows())
    closeWindow(win as unknown as Window);
  ztoolkit.unregisterAll();
  // During an update the name may belong to the new copy already.
  const shared = Zotero as unknown as Record<string, unknown>;
  if (shared[config.addonInstance] === addon)
    delete shared[config.addonInstance];
}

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

function onNotify(
  event: string,
  type: string,
  ids: Array<string | number>,
  extra: any,
) {
  if (type === "tab") onTabs(event, ids, extra);
  if (type === "item") onItems(event, ids);
}

export default {
  /** called by addon/content/trail.js when it is shown */
  onPageLoad: guard("trail.open", openPage),
  onStartup,
  onShutdown,
  onMainWindowLoad,
  onMainWindowUnload,
  /** called by addon/content/preferences.xhtml when it is shown */
  onSettingsLoad: registerPrefsScripts,
};
