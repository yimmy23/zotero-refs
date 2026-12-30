import { readFileSync } from "node:fs";
import { defineConfig } from "zotero-plugin-scaffold";
import pkg from "./package.json";

const { config, version, author, description, homepage } = pkg;
const build = ".scaffold/build";

/** The licences of the bundled libraries travel with the bundle. */
const notices = `/*!\n${readFileSync("THIRD-PARTY-NOTICES.md", "utf8").trim()}\n*/`;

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
        // the engine of Zotero 7, the oldest one that Refs runs in
        target: "firefox115",
        define: { __env__: JSON.stringify(process.env.NODE_ENV) },
      },
    ],
  },
});
