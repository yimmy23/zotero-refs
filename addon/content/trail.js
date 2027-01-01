/* global ChromeUtils, window */
// The page has nothing of its own: Refs draws it, or nobody does.
window.addEventListener(
  "load",
  () => {
    const { Zotero } = ChromeUtils.importESModule(
      "chrome://zotero/content/zotero.mjs",
    );
    Zotero.__addonInstance__?.hooks.onPageLoad(window);
  },
  { once: true },
);
