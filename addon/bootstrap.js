/* Zotero calls the functions below by name. They only load the bundle of Refs
 * and pass each event on to it; the work is in src/hooks.ts.
 *
 * `refs` is this copy's own object. During an update two copies of the plugin
 * overlap, and Zotero.__addonInstance__ may already belong to the new one, so
 * the old copy must not go through that name to shut itself down.
 */
var refs = null;
/** Makes chrome://__addonRef__/content/ point at our files until destructed. */
var chromeURLs = null;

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

Zotero.getMainWindows().forEach(ensureTitlebarMessages);

function install() {}

function uninstall() {}

async function startup({ rootURI }) {
  const { classes, interfaces } = Components;
  const registry = classes[
    "@mozilla.org/addons/addon-manager-startup;1"
  ].getService(interfaces.amIAddonManagerStartup);
  chromeURLs = registry.registerChrome(
    Services.io.newURI(`${rootURI}manifest.json`),
    [["content", "__addonRef__", `${rootURI}content/`]],
  );

  // What the bundle finds as its globals, typed in typings/global.d.ts.
  const scope = { rootURI };
  scope.refsScope = scope;
  const bundle = `${rootURI}content/scripts/__addonRef__.js`;
  Services.scriptloader.loadSubScript(bundle, scope);

  refs = scope.addon;
  await refs.hooks.onStartup();
}

async function shutdown(_plugin, reason) {
  // What is registered goes away with the application. Files have to be saved.
  if (reason === APP_SHUTDOWN) return refs?.hooks.onQuit();
  await refs?.hooks.onShutdown();
  chromeURLs?.destruct();
  chromeURLs = null;
}

function onMainWindowLoad({ window }) {
  ensureTitlebarMessages(window);
  return refs?.hooks.onMainWindowLoad(window);
}

function onMainWindowUnload({ window }) {
  return refs?.hooks.onMainWindowUnload(window);
}
