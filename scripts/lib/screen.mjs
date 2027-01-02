import console from "node:console";
import { readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { JSDOM } from "jsdom";
import { stage } from "./stage.mjs";
import { localization } from "./texts.mjs";

/**
 * Runs the real screens of Refs in a window of jsdom, on the pretend Zotero
 * of stage.mjs and with the real Chinese texts. There is no layout: sizes
 * and scrolling have to be looked at in a browser.
 */
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (file) => readFileSync(path.join(root, file), "utf8");

/** The defaults of addon/prefs.js under their full names. */
export const defaultPrefs = () =>
  Object.fromEntries(
    [
      ...read("addon/prefs.js").matchAll(/^pref\(\s*"([^"]+)",\s*(.+)\);$/gm),
    ].map(([, name, value]) => [
      `extensions.zotero.refs.${name}`,
      JSON.parse(value),
    ]),
  );

const bundles = new Map();
/** Their timers would keep a finished test file waiting for a minute. */
const windows = new Set();

async function compile(modules) {
  const key = JSON.stringify(modules);
  if (!bundles.has(key))
    bundles.set(
      key,
      build({
        stdin: {
          contents: Object.entries(modules)
            .map(([name, file]) => `export * as ${name} from "./src/${file}";`)
            .join("\n"),
          resolveDir: root,
          loader: "ts",
        },
        bundle: true,
        write: false,
        format: "iife",
        globalName: "refsModules",
        define: { __env__: '"test"' },
        logLevel: "silent",
      }).then(({ outputFiles }) => outputFiles[0].text),
    );
  return bundles.get(key);
}

export async function screen(modules, options = {}) {
  const code = await compile(modules);
  const { window } = new JSDOM("<!doctype html><body></body>", {
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });
  windows.add(window);
  const set = stage(window, {
    ...options,
    prefs: { ...defaultPrefs(), ...options.prefs },
  });
  const locale = options.locale ?? "zh-CN";
  const current = localization(
    locale,
    read(`addon/locale/${locale}/addon.ftl`),
  );
  set.addon.data.locale = { current };
  // What the plugin asks Gecko for when it starts.
  window.Localization = function () {
    return current;
  };
  // Without layout, everything that is in the document counts as visible.
  window.Element.prototype.scrollIntoView = function () {
    window.scrolledTo = this;
  };
  window.Element.prototype.getClientRects = function () {
    return this.isConnected ? [this.getBoundingClientRect()] : [];
  };
  /** A copy of the modules with nothing in it yet, as after an update. */
  const load = () => {
    window.eval(`${code}\nwindow.refsModules = refsModules;`);
    return window.refsModules;
  };
  const { document } = window;
  return {
    ...set,
    ...load(),
    load,
    window,
    document,
    /** Let everything that is under way come to an end. */
    settle: (ms = 20) => wait(ms),
    click: (element, init = {}) =>
      element.dispatchEvent(
        new window.MouseEvent(init.type ?? "click", {
          bubbles: true,
          cancelable: true,
          detail: 1,
          ...init,
        }),
      ),
    press: (key, init = {}, target = document.activeElement) => {
      const event = new window.KeyboardEvent("keydown", {
        key,
        bubbles: true,
        cancelable: true,
        ...init,
      });
      target.dispatchEvent(event);
      return event;
    },
    /** The lines of the open menu, `-` for a line between groups. */
    menu: (popup = document.getElementById("refs-menu")) =>
      [...popup.children].map((line) =>
        line.localName === "menuseparator"
          ? "-"
          : [line.getAttribute("label"), line.getAttribute("acceltext")]
              .filter(Boolean)
              .join(" "),
      ),
    /** Choose a line of the open menu, or open its submenu. */
    pick(label, popup = document.getElementById("refs-menu")) {
      const line = [...popup.children].find(
        (one) => one.getAttribute("label") === label,
      );
      if (!line) throw new Error(`no menu line ${label}`);
      const inner = line.querySelector(":scope > menupopup");
      if (inner) {
        inner.openPopup(line);
        return inner;
      }
      line.dispatchEvent(new window.Event("command", { bubbles: true }));
      return undefined;
    },
  };
}

/** A small runner: one line for each check, and the first failure ends it. */
export async function runAll(tests, only = process.argv[2]) {
  try {
    for (const [name, run] of tests) {
      if (only && !name.includes(only)) continue;
      try {
        await run();
        console.log(`ok - ${name}`);
      } catch (error) {
        console.error(`not ok - ${name}`);
        throw error;
      }
    }
  } finally {
    for (const window of windows) window.close();
    windows.clear();
  }
}

export const text = (element) =>
  element?.textContent.replace(/\s+/g, " ").trim();
