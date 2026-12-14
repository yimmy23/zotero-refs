// Exercise real preferences and login-manager code with an in-memory store only.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";
import { fileURLToPath, URL } from "node:url";
import vm from "node:vm";
import { DOMParser } from "@xmldom/xmldom";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => fs.readFileSync(root + file, "utf8");
const prefix = JSON.parse(read("package.json")).config.prefsPrefix + ".";
const markup = read("addon/content/preferences.xhtml");

test("review is opt-in and every review control has both locales", () => {
  const defaults = {};
  vm.runInNewContext(read("addon/prefs.js"), {
    pref: (k, v) => {
      if (k.startsWith("review")) defaults[k] = v;
    },
  });
  assert.deepEqual(defaults, {
    reviewProvider: "off",
    reviewModel: "",
    reviewEndpoint: "",
    reviewCLIPath: "",
  });
  const ids = [
    ...markup.matchAll(/data-l10n-id="(pref-review[^"]+|pref-nav-review)"/g),
  ].map((m) => m[1]);
  assert.ok(ids.length);
  for (const locale of ["en-US", "zh-CN"]) {
    const ftl = read("addon/locale/" + locale + "/preferences.ftl");
    for (const id of ids) assert.match(ftl, new RegExp("^" + id + " =", "m"));
    const addon = read("addon/locale/" + locale + "/addon.ftl");
    assert.match(addon, /^parser-review = .+/m);
    assert.match(addon, /^panel-review-failed = .+/m);
  }
});

let compiled;
async function fixture(legacy = false) {
  compiled ??= (
    await build({
      stdin: {
        contents:
          'export * from "./src/utils/reviewKey"; export * from "./src/modules/preferenceScript";',
        resolveDir: root,
      },
      bundle: true,
      write: false,
      format: "cjs",
      platform: "node",
      logLevel: "silent",
    })
  ).outputFiles[0].text;
  const prefs = new Map();
  const logins = [];
  class LoginInfo {
    constructor(origin, action, httpRealm, username, password) {
      Object.assign(this, { origin, action, httpRealm, username, password });
    }
  }
  const manager = {
    async addLoginAsync(login) {
      logins.push(login);
    },
    findLogins(origin, action, httpRealm) {
      return logins.filter(
        (l) => l.origin === origin && l.httpRealm === httpRealm,
      );
    },
    modifyLogin(old, login) {
      logins.splice(logins.indexOf(old), 1, login);
    },
    removeLogin(old) {
      logins.splice(logins.indexOf(old), 1);
    },
  };
  if (!legacy) {
    const { findLogins, modifyLogin, removeLogin } = manager;
    manager.searchLoginsAsync = async ({ origin, httpRealm }) =>
      findLogins(origin, null, httpRealm);
    manager.modifyLoginAsync = async (...args) => modifyLogin(...args);
    manager.removeLoginAsync = async (...args) => removeLogin(...args);
    delete manager.findLogins;
    delete manager.modifyLogin;
    delete manager.removeLogin;
  }
  const sandbox = {
    URL,
    module: { exports: {} },
    addon: { data: {} },
    Zotero: {
      Prefs: { get: (k) => prefs.get(k), set: (k, v) => prefs.set(k, v) },
    },
    Components: {
      Constructor: () => LoginInfo,
      interfaces: { nsILoginInfo: {} },
    },
    Services: { logins: manager },
  };
  vm.runInNewContext(compiled, sandbox);
  return { ...sandbox.module.exports, prefs, logins, manager };
}

const endpoint = "https://host.example/a/chat/completions";
const other = "https://host.example/b/chat/completions";

test("compatible endpoints require a complete, unambiguous remote HTTPS URL", async () => {
  const f = await fixture();
  for (const url of [endpoint, "https://api.example:8443/v1/chat/completions"])
    assert.ok(f.isReviewEndpoint(url));
  for (const bad of [
    "",
    "https://host.example/",
    "https://host.example/v1/responses",
    endpoint + "?key=x",
    endpoint + "#",
    endpoint + "\n",
    endpoint + "/",
    endpoint.replace("https:", "http:"),
    ...[
      "localhost",
      "localhost.",
      "host.localhost",
      "bad..example",
      "127.1",
      "0177.1",
      "0",
      "[::1]",
      "[::ffff:127.0.0.1]",
      "me:key@host.example",
      "host.example:0",
      "host.example:65536",
      "host.example:",
      "host.example%2f",
      "host.example\\x",
      "host.example/../a",
    ].map((v) => endpoint.replace("host.example", v)),
  ]) {
    assert.equal(f.isReviewEndpoint(bad), false, bad);
    assert.equal(await f.setReviewKey("compatible", bad, "secret"), false);
  }
  assert.equal(f.logins.length, 0);
});

for (const legacy of [false, true])
  test(
    "isolated, ordered API key updates and removal (" +
      (legacy ? "legacy" : "async") +
      ")",
    async () => {
      const f = await fixture(legacy);
      const slots = [
        ["openai", ""],
        ["anthropic", ""],
        ["compatible", endpoint],
        ["compatible", other],
        ["compatible", "https://api.openai.com/v1/chat/completions"],
      ];
      const save = slots.map(([p, url], i) =>
        f.setReviewKey(p, url, "secret-" + i),
      );
      save.push(f.setReviewKey("openai", "", "latest"));
      assert.equal(await f.getReviewKey("openai", ""), "latest");
      assert.ok((await Promise.all(save)).every(Boolean));
      for (const [i, [p, url]] of slots.entries())
        assert.equal(
          await f.getReviewKey(p, url),
          i ? "secret-" + i : "latest",
        );
      assert.equal(f.logins.length, slots.length);
      for (const p of [
        "off",
        "codex",
        "claude",
        "invalid",
        "anthropic",
        "openai",
      ]) {
        assert.equal(await f.getReviewKey(p, endpoint), "");
        assert.equal(await f.setReviewKey(p, endpoint, "wrong"), false);
      }
      assert.ok(await f.setReviewKey("compatible", endpoint, ""));
      assert.equal(await f.getReviewKey("compatible", endpoint), "");
      assert.equal(await f.getReviewKey("compatible", other), "secret-3");
      assert.equal(f.prefs.size, 0);
    },
  );

test("login errors never write keys to ordinary preferences", async () => {
  const f = await fixture();
  f.manager.searchLoginsAsync = () => {
    throw Error("locked");
  };
  assert.equal(await f.getReviewKey("openai", ""), "");
  assert.equal(await f.setReviewKey("openai", "", "hidden"), false);
  assert.equal(f.prefs.size, 0);
});

async function settings(f) {
  const document = new DOMParser().parseFromString(
    '<root xmlns:html="http://www.w3.org/1999/xhtml">' + markup + "</root>",
    "application/xml",
  );
  for (const el of document.getElementsByTagName("*")) {
    el.querySelector = (selector) => document.getElementById(selector.slice(1));
    el.querySelectorAll = () => [];
    el.hidden = el.hasAttribute("hidden");
    el.value = el.getAttribute("value") || "";
    if (el.localName === "select") {
      el.options = Array.from(el.getElementsByTagNameNS("*", "option"));
      Object.defineProperty(el, "selectedIndex", {
        get: () => el.options.findIndex((opt) => opt.value === el.value),
      });
    }
    el.id = el.getAttribute("id");
    Object.defineProperty(el, "isConnected", { value: true });
    const handlers = {};
    el.addEventListener = (type, fn) => (handlers[type] ??= []).push(fn);
    el.emit = (type) =>
      Promise.all((handlers[type] ?? []).map((fn) => fn({ target: el })));
  }
  await f.registerPrefsScripts({ document });
  return (name) => document.getElementById("refs-pref-review" + name);
}

test("AI review has its own tab, service-specific instructions and offline help", async () => {
  const f = await fixture();
  const field = await settings(f);
  const provider = field("Provider");
  const doc = provider.ownerDocument;
  const tab = doc.getElementById("refs-tab-review");
  assert.equal(tab?.getAttribute("role"), "tab");
  const panel = doc.getElementById(tab.getAttribute("aria-controls"));
  assert.equal(
    panel.getAttribute("aria-labelledby"),
    tab.id || tab.getAttribute("id"),
  );
  assert.ok(panel.hidden);
  const help = doc.getElementById("refs-review-help");
  assert.equal(help.localName, "details");
  assert.ok(!help.hasAttribute("open"));
  assert.equal(help.getElementsByTagNameNS("*", "summary").length, 1);
  const names = [...provider.getElementsByTagNameNS("*", "option")].map(
    (option) => option.getAttribute("value"),
  );
  const shown = () =>
    names.filter(
      (name) => !doc.getElementById("refs-review-setup-" + name).hidden,
    );
  assert.deepEqual(shown(), ["off"]);
  for (const value of [...names.slice(1), "off"]) {
    provider.value = value;
    await provider.emit("change");
    assert.deepEqual(shown(), [value]);
    assert.ok(
      provider
        .getAttribute("aria-describedby")
        .split(" ")
        .includes("refs-review-setup-" + value),
    );
  }
});

test("review fields track the selected service, reject secret-bearing URLs and keep keys out of prefs", async () => {
  const f = await fixture();
  const el = await settings(f);
  const provider = el("Provider"),
    model = el("Model"),
    path = el("CLIPath"),
    url = el("Endpoint"),
    key = el("Key");
  assert.deepEqual(
    [...provider.getElementsByTagNameNS("*", "option")].map((o) =>
      o.getAttribute("value"),
    ),
    ["off", "codex", "claude", "openai", "anthropic", "compatible"],
  );
  for (const field of [model, path, url, key])
    assert.ok(field.parentElement.hidden);
  assert.equal(key.getAttribute("type"), "password");
  assert.equal(key.hasAttribute("preference"), false);
  assert.equal(url.hasAttribute("preference"), false);
  for (const p of ["codex", "claude"]) {
    provider.value = p;
    await provider.emit("change");
    assert.ok(
      !model.required &&
        !model.parentElement.hidden &&
        !path.parentElement.hidden,
    );
    assert.ok(key.parentElement.hidden && url.parentElement.hidden);
  }
  provider.value = "compatible";
  await provider.emit("change");
  assert.ok(
    model.required && !model.parentElement.hidden && path.parentElement.hidden,
  );
  assert.ok(!url.parentElement.hidden && key.disabled);
  const warning = url.ownerDocument.getElementById(
    "refs-review-endpoint-error",
  );
  assert.ok(warning.hidden);
  url.value = endpoint + "?key=raw-secret";
  await url.emit("input");
  assert.ok(key.disabled);
  assert.ok(!f.prefs.get(prefix + "reviewEndpoint"));
  assert.equal(warning.hidden, false);
  assert.equal(url.getAttribute("aria-invalid"), "true");
  assert.ok(
    url.getAttribute("aria-describedby").includes("refs-review-endpoint-error"),
  );
  url.value = endpoint;
  await url.emit("input");
  await setImmediate();
  assert.equal(f.prefs.get(prefix + "reviewEndpoint"), endpoint);
  assert.ok(warning.hidden);
  assert.equal(url.getAttribute("aria-invalid"), "false");
  assert.equal(key.disabled, false);
  key.value = "fake-secret";
  await key.emit("input");
  await key.emit("change");
  assert.equal(await f.getReviewKey("compatible", endpoint), "fake-secret");
  url.value = other;
  await url.emit("change");
  assert.equal(key.value, "");
  await setImmediate();
  assert.equal(key.value, "");
  assert.ok(![...f.prefs.values()].some((value) => value.includes("secret")));
  provider.value = "off";
  await provider.emit("change");
  for (const field of [model, path, url, key])
    assert.ok(field.parentElement.hidden);
});

test("CLI paths survive disabling review but cannot select a different tool", async () => {
  const f = await fixture();
  const el = await settings(f);
  const path = el("CLIPath");
  const provider = el("Provider");
  for (const command of ["/opt/bin/codex", "C:\\Apps\\Codex.exe"]) {
    path.value = command;
    for (const p of ["off", "codex", "claude"]) {
      provider.value = p;
      await provider.emit("change");
      assert.equal(path.value, p === "claude" ? "" : command);
    }
    assert.equal(f.prefs.get(prefix + "reviewCLIPath"), "");
  }
});

test("a failed key update is visible and keeps the saved credential", async () => {
  const f = await fixture();
  f.prefs.set(prefix + "reviewProvider", "anthropic");
  await f.setReviewKey("anthropic", "", "existing");
  const el = await settings(f);
  const key = el("Key");
  const error = key.ownerDocument.getElementById("refs-review-key-error");
  await setImmediate();
  assert.equal(key.value, "existing");
  f.manager.modifyLoginAsync = async () => {
    throw Error("locked");
  };
  key.value = "rejected";
  await key.emit("input");
  await key.emit("change");
  assert.equal(error.hidden, false);
  assert.equal(await f.getReviewKey("anthropic", ""), "existing");
  key.value = "";
  await key.emit("input");
  await key.emit("change");
  assert.equal(error.hidden, true);
  assert.equal(await f.getReviewKey("anthropic", ""), "");
});

test("delayed reads cannot reveal an old key or overwrite a fresh edit", async () => {
  const f = await fixture();
  await f.setReviewKey("openai", "", "service-one");
  await f.setReviewKey("anthropic", "", "service-two");
  const el = await settings(f),
    provider = el("Provider"),
    key = el("Key");
  const find = f.manager.searchLoginsAsync;
  let resume;
  const blocked = new Promise((resolve) => {
    resume = resolve;
  });
  f.manager.searchLoginsAsync = async (filter) => {
    await blocked;
    return find(filter);
  };
  provider.value = "openai";
  const old = provider.emit("syncfrompreference");
  await setImmediate();
  f.manager.searchLoginsAsync = find;
  provider.value = "anthropic";
  await provider.emit("change");
  await setImmediate();
  assert.equal(key.value, "service-two");
  resume();
  await old;
  await setImmediate();
  assert.equal(key.value, "service-two");
  provider.value = "openai";
  const request = provider.emit("change");
  key.value = "fresh";
  await key.emit("input");
  await request;
  await setImmediate();
  assert.equal(key.value, "fresh");
  await key.emit("change");
  assert.equal(await f.getReviewKey("openai", ""), "fresh");
  assert.equal(await f.getReviewKey("anthropic", ""), "service-two");
});
