import { readFileSync } from "node:fs";
import { defineConfig } from "zotero-plugin-scaffold";
import pkg from "./package.json";

const { config, version, author, description, homepage } = pkg;
const build = ".scaffold/build";

/** The licences travel with the bundle: ours by name, the others in full. */
const notices = `/*!
Refs. Required Notice: Copyright 2026 the Refs authors (https://github.com/yimmy23/zotero-refs)
PolyForm Noncommercial License 1.0.0 <https://polyformproject.org/licenses/noncommercial/1.0.0>

${readFileSync("THIRD-PARTY-NOTICES.md", "utf8").trim()}
*/`;

/** Where users get Refs; {{…}} is filled in by the scaffold. */
const downloads = "https://github.com/{{owner}}/{{repo}}/releases/download";
/** A version such as 2.0.0-1 is offered to those who run a test version. */
const feed = version.includes("-") ? "update-beta.json" : "update.json";

export default defineConfig({
  name: config.addonName,
  id: config.addonID,
  namespace: config.addonRef,
  source: ["addon", "src"],
  dist: build,
  updateURL: `${downloads}/release/${feed}`,
  xpiDownloadLink: `${downloads}/v{{version}}/{{xpiName}}.xpi`,

  build: {
    assets: ["addon/**/*"],
    // `__name__` in the files under addon/ becomes the value here
    define: { ...config, author, description, homepage, buildVersion: version },
    prefs: { prefix: config.prefsPrefix },
    esbuildOptions: [
      {
        entryPoints: ["src/index.ts"],
        outfile: `${build}/addon/content/scripts/${config.addonRef}.js`,
        bundle: true,
        banner: { js: notices },
        // the engine of Zotero 10, the oldest one that Refs runs in
        target: "firefox140",
        define: { __env__: JSON.stringify(process.env.NODE_ENV) },
      },
    ],
  },
});
