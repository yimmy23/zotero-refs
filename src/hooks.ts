import { config } from "../package.json";
import { features } from "./features";
import { Features } from "./kit/features";
import { registerDevEval, unregisterDevEval } from "./modules/devEval";
import { registerPrefsScripts } from "./modules/preferenceScript";
import { openPage } from "./ui/trailPage";
import { guard } from "./utils/guard";
import { initLocale } from "./utils/locale";

/** When Refs starts and ends. What that means is in features.ts. */

/** a start that hangs must not keep Refs from ending */
const PATIENCE = 3_000;

const refs = new Features(features, (what, error) => {
  ztoolkit.log(`[features] ${what}`, error);
  Zotero.logError(error as Error);
});

/**
 * When an older copy of Refs has ended, Zotero takes away everything that is
 * registered under the plugin's ID. During an update that can be after this
 * copy has started, and it is this copy's section, menu and settings then.
 */
const sweep = {
  shutdown({ id }: { id: string }) {
    if (id === config.addonID && addon.data.alive) void comeBack();
  },
};

const plugins = () =>
  (
    Zotero as unknown as {
      Plugins?: Record<
        "addObserver" | "removeObserver",
        (observer: typeof sweep) => void
      >;
    }
  ).Plugins;

async function comeBack() {
  // The others that are told about it have to be through first.
  await Zotero.Promise.delay(50);
  if (addon.data.alive) await refs.registerAgain();
}

async function onStartup() {
  const { initializationPromise, unlockPromise, uiReadyPromise } = Zotero;
  await Promise.all([initializationPromise, unlockPromise, uiReadyPromise]);
  // Switched off again while Zotero was still starting.
  if (!addon.data.alive) return;

  registerDevEval();
  // every feature has words
  initLocale();
  plugins()?.addObserver(sweep);
  const started = refs.start();
  Zotero.getMainWindows().forEach(onMainWindowLoad);
  if (await started) addon.data.initialized = true;
}

function onMainWindowLoad(win: _ZoteroTypes.MainWindow) {
  refs.openWindow(win);
}

function onMainWindowUnload(win: Window) {
  refs.closeWindow(win as unknown as _ZoteroTypes.MainWindow);
}

/** Zotero closes: only what isn't saved yet matters. */
async function onQuit() {
  addon.data.alive = false;
  plugins()?.removeObserver(sweep);
  await refs.quit(Zotero.Promise.delay(PATIENCE));
}

async function onShutdown() {
  addon.data.alive = false;
  plugins()?.removeObserver(sweep);
  unregisterDevEval();
  await refs.end(Zotero.Promise.delay(PATIENCE));
  // During an update the name may belong to the new copy already.
  const shared = Zotero as unknown as Record<string, unknown>;
  if (shared[config.addonInstance] === addon)
    delete shared[config.addonInstance];
}

export default {
  /** called by addon/content/trail.js when it is shown */
  onPageLoad: guard("trail.open", openPage),
  onStartup,
  onShutdown,
  onQuit,
  onMainWindowLoad,
  onMainWindowUnload,
  /** called by addon/content/preferences.xhtml when it is shown */
  onSettingsLoad: registerPrefsScripts,
};
