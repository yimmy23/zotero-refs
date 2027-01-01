import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";
import { runAll, screen } from "./lib/screen.mjs";

/** The settings page with its real markup; nothing is sent anywhere. */
const PREFIX = "extensions.zotero.refs.";
const markup = readFileSync(
  fileURLToPath(new URL("../addon/content/preferences.xhtml", import.meta.url)),
  "utf8",
  // As the build does it.
).replace(/preference="/g, `preference="${PREFIX}`);

async function settings({ password = "", ...options } = {}) {
  const app = await screen(
    { page: "modules/preferenceScript.ts", keys: "modules/apiTest.ts" },
    options,
  );
  const { window, document } = app;
  const logins = password
    ? [{ username: "CNKI", httpRealm: "CNKI", password }]
    : [];
  window.Services.logins = {
    searchLoginsAsync: async ({ httpRealm }) =>
      logins.filter((login) => login.httpRealm === httpRealm),
    addLoginAsync: async (login) => void logins.push(login),
    removeLoginAsync: async (login) =>
      void logins.splice(logins.indexOf(login), 1),
  };
  window.Ci = {};
  window.Components.Constructor = () =>
    function (origin, action, realm, user, secret) {
      Object.assign(this, {
        httpRealm: realm,
        username: user,
        password: secret,
      });
    };
  const page = new window.DOMParser().parseFromString(
    `<root xmlns:html="http://www.w3.org/1999/xhtml">${markup}</root>`,
    "application/xhtml+xml",
  );
  document.body.append(document.importNode(page.documentElement, true));
  await app.page.registerPrefsScripts(window);
  await app.page.registerPrefsScripts(window);
  const field = (name) =>
    document.querySelector(`[preference="${PREFIX}${name}"]`);
  return {
    ...app,
    logins,
    field,
    secret: document.getElementById("refs-pref-CNKI-password"),
    pref: (name) => app.prefs.get(PREFIX + name),
    set: (name, value) => app.prefs.set(PREFIX + name, value),
    /** Type a value and leave the field; true if Zotero gets to save it. */
    async enter(input, value) {
      input.value = value;
      let reached = false;
      input.addEventListener("change", () => (reached = true), { once: true });
      input.dispatchEvent(new window.Event("change", { bubbles: true }));
      await app.settle(0);
      return reached;
    },
  };
}

await runAll([
  [
    "a number out of range is refused and the last good one comes back",
    async () => {
      const app = await settings();
      const size = app.field("citationsPageSize");
      app.set("citationsPageSize", 25);
      let told = 0;
      size.reportValidity = () => told++;
      for (const wrong of ["999", ""]) {
        assert.equal(await app.enter(size, wrong), false, wrong);
        assert.equal(size.value, "25");
      }
      assert.equal(told, 2);
      assert.equal(await app.enter(size, "50"), true);
      assert.equal(size.value, "50");
    },
  ],
  [
    "the CNKI password lives with the logins, and changing it signs out",
    async () => {
      const app = await settings({ password: "from-login-store" });
      const { secret } = app;
      assert.equal(secret.type, "password");
      assert.equal(secret.value, "from-login-store");
      assert.equal(secret.getAttribute("preference"), null);

      app.set("CNKI.token", "synthetic-token");
      await app.enter(app.field("CNKI.username"), "someone");
      assert.equal(app.pref("CNKI.token"), "");

      app.set("CNKI.token", "synthetic-token");
      app.set("CNKI.password", "legacy-plaintext");
      await app.enter(secret, " changed-secret ");
      assert.deepEqual(
        app.logins.map(({ password }) => password),
        ["changed-secret"],
      );
      assert.equal(app.pref("CNKI.token"), "");
      assert.equal(app.pref("CNKI.password"), "");
      assert.ok(![...app.prefs.values()].includes("changed-secret"));
      await app.enter(secret, "");
      assert.deepEqual(app.logins, []);
    },
  ],
  [
    "a key of a service is saved with the logins and can then be tested",
    async () => {
      const app = await settings();
      const at = (id) => app.document.getElementById(`refs-pref-s2ApiKey${id}`);
      await app.settle(0);
      assert.equal(at("").getAttribute("preference"), null);
      assert.equal(at("-test").disabled, true);
      await app.enter(at(""), " my-key ");
      await app.settle(0);
      assert.deepEqual(
        app.logins.map((login) => [login.httpRealm, login.password]),
        [["s2ApiKey", "my-key"]],
      );
      assert.equal(at("-test").disabled, false);
      assert.ok(![...app.prefs.values()].includes("my-key"));
    },
  ],
  [
    "testing a key says what is wrong and never puts the key into an address",
    async () => {
      const app = await settings();
      let status = 200;
      let reply;
      const calls = [];
      app.window.fetch = async (url, options) => {
        calls.push({ url, options });
        if (!status) throw new app.window.TypeError("offline");
        return { status, json: async () => reply };
      };
      const test = (field = "openAlexApiKey", key = "fake-secret") =>
        app.keys.verifyKey(field, key, { aborted: false });
      reply = { rate_limit: { credits_remaining: 1 } };
      assert.equal(await test(), "passed");
      reply = { rate_limit: { credits_remaining: 0 } };
      assert.equal(await test(), "limited");
      reply = { paperId: "649def34f8be52c8b66281af98ae884c09aef38b" };
      assert.equal(await test("s2ApiKey"), "passed");
      assert.equal(await test(), "unexpected");
      for (const [code, expected] of [
        [401, "invalid"],
        [403, "invalid"],
        [429, "limited"],
        [0, "network"],
        [503, "network"],
      ]) {
        status = code;
        assert.equal(await test(), expected, String(code));
      }
      const asked = calls.length;
      assert.equal(await test("s2ApiKey", "two words"), "invalid");
      assert.equal(calls.length, asked, "not a key at all");
      for (const { url, options } of calls) {
        assert.ok(!url.includes("fake-secret"));
        assert.equal(options.cache, "no-store");
        assert.equal(options.redirect, "error");
        assert.equal(options.credentials, "omit");
      }
    },
  ],
]);
