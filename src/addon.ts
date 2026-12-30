import hooks from "./hooks";
import { createZToolkit } from "./utils/ztoolkit";

/** One loaded copy of Refs. During an update there are two for a moment. */
export interface RefsCopy {
  hooks: typeof hooks;
  data: {
    /** false from the moment this copy starts to shut down */
    alive: boolean;
    /** true once every startup step has run */
    initialized: boolean;
    ztoolkit: ZToolkit;
    /** the messages of addon.ftl in Zotero's language */
    locale?: { current: any };
  };
}

export const createCopy = (): RefsCopy => ({
  hooks,
  data: { alive: true, initialized: false, ztoolkit: createZToolkit() },
});
