import { config } from "../../package.json";
import { getLocaleID, getString } from "../utils/locale";
import { getPref } from "../utils/prefs";
import { refStorage, itemStateKey } from "../core/storage";
import { itemQuery } from "../core/subject";
import { runBatchImport } from "../ui/batchImport";
import { getReferencesByAPI } from "../sources";
import { citationOf } from "../core/text";
import type { RefItem } from "../core/types";

/**
 * Library item context menu: batch operations on selected items.
 * Registered with Zotero's own `Zotero.MenuManager`.
 */

let registeredID: string | undefined;

interface MenuReferences {
  refs: RefItem[];
  partial: boolean;
}

async function refsFor(item: Zotero.Item): Promise<MenuReferences | null> {
  const identity = itemStateKey(item);
  // cached first (the fused list the panel shows, then either raw layer),
  // then API
  for (const slot of ["FUSED", "API", "PDF"]) {
    const cached = await refStorage.get(item, slot, identity);
    if (itemStateKey(item) !== identity) return null;
    if (cached?.length) return { refs: cached, partial: false };
  }
  const result = await getReferencesByAPI(itemQuery(item));
  if (itemStateKey(item) !== identity) return null;
  if (result?.refs.length) {
    for (const r of result.refs) {
      r.source = (r.source ?? result.source) as RefItem["source"];
    }
    // A later panel render treats a cached API layer as complete and may
    // persist a FUSED list from it. Leave incomplete fetches retryable.
    const partial = result.status !== "ok";
    if (!partial && getPref("saveAPIReferences")) {
      void refStorage.set(item, "API", result.refs, identity);
    }
    return { refs: result.refs, partial };
  }
  return null;
}

/** batch pre-fetch references of the selected items into the cache */
async function fetchAction(items: Zotero.Item[]) {
  const targets = items.filter((i) => i.isRegularItem());
  const popupWin = new ztoolkit.ProgressWindow(
    getString("menu-fetch-refs", "label"),
    {
      closeTime: -1,
      closeOtherProgressWindows: true,
      ongoing: true,
    },
  )
    .createLine({ text: `0/${targets.length}`, type: "default", progress: 0 })
    .show();
  let ok = 0;
  let partial = 0;
  for (let i = 0; i < targets.length; i++) {
    const item = targets[i];
    try {
      const result = await refsFor(item);
      if (result?.partial) partial++;
      if (result && !result.partial) ok++;
      const status = !result
        ? "✗"
        : result.partial
          ? getString("panel-partial")
          : "✓";
      popupWin.changeLine({
        text: `${i + 1}/${targets.length} ${status} ${(item.getField("title") as string).slice(0, 30)}`,
        progress: ((i + 1) / targets.length) * 100,
      });
    } catch (e) {
      ztoolkit.log("[menus] fetch failed", e);
    }
  }
  popupWin.changeHeadline(getString("progress-refs-done"));
  popupWin.changeLine({
    text:
      `✓ ${ok}/${targets.length}` +
      (partial ? ` · ${getString("panel-partial")} (${partial})` : ""),
    type: ok ? "success" : "fail",
    progress: 100,
  });
  popupWin.startCloseTimer(3000);
}

/** import every reference of each selected item and relate bidirectionally */
async function importAction(items: Zotero.Item[]) {
  for (const item of items.filter((i) => i.isRegularItem())) {
    const list = await refsFor(item);
    if (!list) {
      new ztoolkit.ProgressWindow(getString("menu-import-refs", "label"))
        .createLine({
          text: `✗ ${(item.getField("title") as string).slice(0, 40)}`,
          type: "fail",
        })
        .show();
      continue;
    }
    const title = [
      getString("menu-import-refs", "label"),
      list.partial && getString("panel-partial"),
      (item.getField("title") as string).slice(0, 40),
    ]
      .filter(Boolean)
      .join(" · ");
    const result = await runBatchImport(item, list.refs, title);
    // declined or cancelled: stop the whole multi-item run, not just this one
    if (!result || result.stopped) break;
  }
}

/** copy all references of the first selected item */
async function copyAction(items: Zotero.Item[]) {
  const item = items.find((i) => i.isRegularItem());
  if (!item) return;
  const list = await refsFor(item);
  if (!list) {
    new ztoolkit.ProgressWindow(getString("progress-refs"))
      .createLine({ text: getString("panel-api-fail"), type: "fail" })
      .show();
    return;
  }
  const text = list.refs
    .map((r, i) => `[${r.number || i + 1}] ${citationOf(r)}`)
    .join("\n");
  new ztoolkit.Clipboard().addText(text, "text/unicode").copy();
  new ztoolkit.ProgressWindow(getString("progress-refs"))
    .createLine({
      text: getString(list.partial ? "panel-partial" : "panel-copy-all-done"),
      type: list.partial ? "default" : "success",
    })
    .show();
}

export function registerItemMenus() {
  const mm = (Zotero as any).MenuManager;
  if (mm?.registerMenu) {
    registeredID = mm.registerMenu({
      menuID: `${config.addonRef}-item-menu`,
      pluginID: config.addonID,
      target: "main/library/item",
      menus: [
        {
          menuType: "submenu",
          l10nID: getLocaleID("menu-references"),
          onShowing: (_ev: any, context: any) => {
            context.setVisible?.(
              !!context.items?.some((i: Zotero.Item) => i.isRegularItem()),
            );
          },
          menus: [
            {
              menuType: "menuitem",
              l10nID: getLocaleID("menu-fetch-refs"),
              onCommand: (_ev: any, context: any) =>
                void fetchAction(context.items || []),
            },
            {
              menuType: "menuitem",
              l10nID: getLocaleID("menu-import-refs"),
              onCommand: (_ev: any, context: any) =>
                void importAction(context.items || []),
            },
            {
              menuType: "menuitem",
              l10nID: getLocaleID("menu-copy-refs"),
              onCommand: (_ev: any, context: any) =>
                void copyAction(context.items || []),
            },
          ],
        },
      ],
    });
  }
}

export function unregisterItemMenus() {
  const mm = (Zotero as any).MenuManager;
  if (registeredID && mm?.unregisterMenu) {
    try {
      mm.unregisterMenu(registeredID);
    } catch (e) {
      ztoolkit.log("[menus] unregister failed", e);
    }
    registeredID = undefined;
  }
}
