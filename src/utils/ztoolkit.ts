import {
  BasicTool,
  ClipboardHelper,
  UITool,
  makeHelperTool,
} from "zotero-plugin-toolkit";
import { config } from "../../package.json";
import { NoticeWindow } from "../ui/noticeWindow";

const picture = (file: string) =>
  `chrome://${config.addonRef}/content/icons/${file}`;

/**
 * What Refs takes from the toolkit: log, elements, notices, clipboard. Only
 * the elements leave something behind: the toolkit remembers those it made.
 */
export function createZToolkit() {
  const base = new BasicTool();
  base.basicOptions.api.pluginID = config.addonID;
  Object.assign(base.basicOptions.log, {
    prefix: `[${config.addonName}]`,
    disableConsole: __env__ === "production",
  });

  const ProgressWindow = makeHelperTool(NoticeWindow, base);
  ProgressWindow.setIconURI("default", picture("favicon.png"));
  // Zotero no longer ships the bitmaps the toolkit points to.
  for (const outcome of ["success", "fail", "stopped"])
    ProgressWindow.setIconURI(outcome, picture(`${outcome}.svg`));

  const UI = new UITool(base);
  return Object.assign(base, {
    ProgressWindow,
    Clipboard: makeHelperTool(ClipboardHelper, base),
    UI,
    unregisterAll: () => UI.unregisterAll(),
    /** The plugin's scope has no parser of its own; the main window has. */
    getDOMParser: () => new (base.getGlobal("DOMParser"))() as DOMParser,
  });
}
