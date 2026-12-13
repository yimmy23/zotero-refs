/**
 * Most of this code is from Zotero team's official Make It Red example[1]
 * or the Zotero 7 documentation[2].
 * [1] https://github.com/zotero/make-it-red
 * [2] https://www.zotero.org/support/dev/zotero_7_for_developers
 */

var chromeHandle;

// Zotero 10/11 register plugin locales after evaluating this file, before
// startup(). That can retranslate the main window. Without the four native
// titlebar messages, Fluent rejects that pass with an undefined reason.
// Zotero ships browser/browser.ftl only in English. Loading it for other
// locales can force unrelated window labels to fall back to English.
function ensureTitlebarMessages(win) {
  if (win.closed || !/^en(?:-|$)/i.test(Services.locale.appLocaleAsBCP47)) {
    return;
  }
  try {
    if (
      win.document.querySelector('[data-l10n-id="browser-window-close-button"]')
    ) {
      win.MozXULElement?.insertFTLIfNeeded?.("browser/browser.ftl");
    }
  } catch (error) {
    Zotero.logError(error);
  }
}

for (const win of Zotero.getMainWindows()) {
  ensureTitlebarMessages(win);
}

function install(data, reason) {}

async function startup({ id, version, resourceURI, rootURI }, reason) {
  var aomStartup = Components.classes[
    "@mozilla.org/addons/addon-manager-startup;1"
  ].getService(Components.interfaces.amIAddonManagerStartup);
  var manifestURI = Services.io.newURI(rootURI + "manifest.json");
  chromeHandle = aomStartup.registerChrome(manifestURI, [
    ["content", "__addonRef__", rootURI + "content/"],
  ]);

  /**
   * Global variables for plugin code.
   * The `_globalThis` is the global root variable of the plugin sandbox environment
   * and all child variables assigned to it is globally accessible.
   * See `src/index.ts` for details.
   */
  const ctx = { rootURI };
  ctx._globalThis = ctx;

  Services.scriptloader.loadSubScript(
    `${rootURI}/content/scripts/__addonRef__.js`,
    ctx,
  );
  await Zotero.__addonInstance__.hooks.onStartup();
}

async function onMainWindowLoad({ window }, reason) {
  ensureTitlebarMessages(window);
  await Zotero.__addonInstance__?.hooks.onMainWindowLoad(window);
}

async function onMainWindowUnload({ window }, reason) {
  await Zotero.__addonInstance__?.hooks.onMainWindowUnload(window);
}

async function shutdown({ id, version, resourceURI, rootURI }, reason) {
  if (reason === APP_SHUTDOWN) {
    return;
  }

  await Zotero.__addonInstance__?.hooks.onShutdown();

  if (chromeHandle) {
    chromeHandle.destruct();
    chromeHandle = null;
  }
}

async function uninstall(data, reason) {}
