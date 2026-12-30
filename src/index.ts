import { config } from "../package.json";
import { createCopy } from "./addon";

// An update loads the new copy while the old one is still registered. Whether
// this copy is set up is therefore asked of its own scope, not of the shared
// name in Zotero, which the newest copy takes over.
if (!refsScope.addon) {
  const copy = createCopy();
  // every module reads these two as globals of this copy's own scope
  refsScope.addon = copy;
  refsScope.ztoolkit = copy.data.ztoolkit;
  (Zotero as any)[config.addonInstance] = copy;
}
