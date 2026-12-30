import { cancelAllTimers } from "./utils/window";
import { unregisterItemPaneSections } from "./utils/itemPaneLifecycle";
import { initLocale } from "./utils/locale";
import { registerPrefsScripts } from "./modules/preferenceScript";
import { migrateCNKIPassword } from "./utils/credentials";
import { config } from "../package.json";
import { libraryIndex } from "./core/libmatch";
import { refStorage } from "./core/storage";
import { registerReferencesSection, invalidatePanelState } from "./ui/section";
import { registerCitationsSection, invalidateCitations } from "./ui/citations";
import { registerRelatedSection, invalidateRelated } from "./ui/related";
import {
  registerGraphSection,
  invalidateGraph,
  removeMenus,
} from "./ui/graphSection";
import { destroyAllGraphViews } from "./graph/view";
import { registerStyles, unregisterStyles } from "./ui/styles";
import { closePopup, refreshRowStates } from "./ui/rows";
import { clearPopupTranslations } from "./core/popupTranslation";
import {
  registerItemMenus,
  registerWindowMenus,
  unregisterItemMenus,
} from "./modules/menus";
import { registerDevEval, unregisterDevEval } from "./modules/devEval";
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
  "CNKI password": migrateCNKIPassword,
  // Readers left open during an update still hold the old copy's callbacks.
  // They have to go before the same section IDs are registered again.
  "old sections": unregisterItemPaneSections,
  references: registerReferencesSection,
  "cited by": registerCitationsSection,
  related: registerRelatedSection,
  graph: registerGraphSection,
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
  addon.data.initialized = true;
}

function onMainWindowLoad(win: _ZoteroTypes.MainWindow) {
  win.MozXULElement.insertFTLIfNeeded(`${config.addonRef}-addon.ftl`);
  registerStyles(win as unknown as Window);
  registerWindowMenus(win);
}

function onMainWindowUnload(win: Window) {
  closePopup(win);
  destroyAllGraphViews(win);
  unregisterStyles(win);
}

async function onShutdown() {
  addon.data.alive = false;
  unregisterDevEval();
  if (observer) Zotero.Notifier.unregisterObserver(observer);
  observer = undefined;
  // What is on screen goes first, then what could draw it again.
  closePopup();
  clearPopupTranslations();
  destroyAllGraphViews();
  unregisterItemPaneSections();
  removeMenus();
  unregisterItemMenus();
  detachAllReaders();
  libraryIndex.unregister();
  cancelAllTimers();
  try {
    await refStorage.flush();
  } catch (error) {
    ztoolkit.log("[shutdown] saved lists could not be written", error);
  }
  for (const win of Zotero.getMainWindows())
    unregisterStyles(win as unknown as Window);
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
  if (gone || event === "add" || event === "modify") refreshRowStates();
  if (!gone) return;
  // Other tabs keep their lists. A deleted item can no longer be asked for,
  // so only the IDs are passed on.
  const removed = new Set(ids.map(Number));
  invalidatePanelState(removed);
  invalidateCitations(removed);
  invalidateRelated();
  invalidateGraph();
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
  onStartup,
  onShutdown,
  onMainWindowLoad,
  onMainWindowUnload,
  /** called by addon/content/preferences.xhtml when it is shown */
  onSettingsLoad: registerPrefsScripts,
};
