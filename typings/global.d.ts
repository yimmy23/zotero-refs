type ZToolkit = ReturnType<
  typeof import("../src/utils/ztoolkit").createZToolkit
>;

// Set by addon/bootstrap.js on the object it loads the bundle into.
/** where the add-on is unpacked, with a trailing slash */
declare const rootURI: string;
/** that object itself; src/index.ts adds the two below to it */
declare const refsScope: {
  addon?: import("../src/addon").RefsCopy;
  ztoolkit?: ZToolkit;
};

declare const addon: import("../src/addon").RefsCopy;
declare const ztoolkit: ZToolkit;

/** replaced at build time, see zotero-plugin.config.ts */
declare const __env__: "development" | "production";
