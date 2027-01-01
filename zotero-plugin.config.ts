import { readdirSync, readFileSync } from "node:fs";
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

/**
 * The last version for Zotero 7 to 9, as it was published. Zotero offers the
 * newest version that it can run, so this one has to stay in the feed.
 */
const before10 = {
  version: "1.5.1",
  update_link:
    "https://github.com/yimmy23/zotero-refs/releases/download/v1.5.1/refs.xpi",
  update_hash:
    "sha512:a6cf3799a3528126a319e1148391e9ee984248e40827c56b59685f0b0cfce76e0c869bb712c32f049e1f0059a6989cc5cdb9bdcdd393d3bdd39f41700348d5ec",
  applications: {
    zotero: { strict_min_version: "6.999", strict_max_version: "11.*" },
  },
};

/** A `__name__` that got no value would reach the user as it stands. */
function allFilledIn() {
  const root = `${build}/addon`;
  const left = readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.(js|json|x?html|css|ftl|svg)$/.test(file))
    .flatMap((file) =>
      (readFileSync(`${root}/${file}`, "utf8").match(/__\w+?__/g) ?? []).map(
        (name) => `${name} in ${file}`,
      ),
    );
  if (left.length) throw new Error(`No value for ${left.join(", ")}`);
}

export default defineConfig({
  name: config.addonName,
  id: config.addonID,
  namespace: config.addonRef,
  source: ["addon", "src"],
  dist: build,
  updateURL: `${downloads}/release/${feed}`,
  xpiDownloadLink: `${downloads}/v{{version}}/{{xpiName}}.xpi`,

  build: {
    makeUpdateJson: { updates: [before10] },
    assets: ["addon/**/*"],
    // `__name__` in the files under addon/ becomes the value here
    define: {
      ...config,
      author,
      description,
      homepage,
      buildVersion: version,
      buildTime: "{{buildTime}}",
    },
    hooks: { "build:copyAssets": allFilledIn },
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
