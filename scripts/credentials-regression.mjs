import assert from "node:assert/strict";
import console from "node:console";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { build } from "esbuild";

// Bundle the real credentials module. Prefs and the login manager are
// synthetic in-memory stand-ins; no profile is read or written.
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const tests = [];
const test = (name, run) => tests.push([name, run]);

const compiled = await build({
  stdin: {
    contents: 'export * from "./src/utils/credentials";',
    resolveDir: root,
    loader: "ts",
  },
  bundle: true,
  write: false,
  format: "cjs",
  platform: "node",
  logLevel: "silent",
});

function fixture(options = {}) {
  const prefs = new Map(Object.entries(options.prefs || {}));
  const logins = [];
  const calls = { add: 0, remove: 0, search: 0 };
  class LoginInfo {
    constructor(origin, action, httpRealm, username, password) {
      Object.assign(this, { origin, action, httpRealm, username, password });
    }
  }
  const context = vm.createContext({
    module: { exports: {} },
    console,
    ztoolkit: { log: () => {} },
    Zotero: {
      Prefs: {
        get: (key) => prefs.get(key),
        set: (key, value) => prefs.set(key, value),
      },
    },
    Ci: { nsILoginInfo: {} },
    Components: {
      interfaces: { nsILoginInfo: {} },
      Constructor: () => LoginInfo,
    },
    Services: {
      logins: {
        async searchLoginsAsync({ origin, httpRealm }) {
          calls.search++;
          if (options.broken) throw new Error("login store unavailable");
          return logins.filter(
            (login) => login.origin === origin && login.httpRealm === httpRealm,
          );
        },
        async addLoginAsync(login) {
          if (options.failWrite) throw new Error("write refused");
          calls.add++;
          logins.push(login);
        },
        removeLogin(login) {
          calls.remove++;
          logins.splice(logins.indexOf(login), 1);
        },
      },
    },
  });
  // Zotero 11 has this one instead.
  if (options.eleven) {
    const manager = context.Services.logins;
    const { removeLogin } = manager;
    manager.removeLoginAsync = async (login) => removeLogin(login);
    delete manager.removeLogin;
  }
  vm.runInContext(
    `(function () {\n${compiled.outputFiles[0].text}\n})();`,
    context,
  );
  return { ...context.module.exports, prefs, logins, calls };
}

const PREF = "extensions.zotero.refs.CNKI.password";

test("password round-trips through the login manager, never prefs", async () => {
  const f = fixture();
  assert.equal(await f.getSecret("CNKI"), "");
  assert.equal(await f.setSecret("CNKI", "first"), true);
  assert.equal(await f.setSecret("CNKI", "second"), true);
  assert.equal(await f.getSecret("CNKI"), "second");
  assert.equal(f.logins.length, 1);
  assert.equal(f.prefs.has(PREF), false);
  assert.equal(await f.setSecret("CNKI", ""), true);
  assert.equal(await f.getSecret("CNKI"), "");
  assert.equal(f.logins.length, 0);
});

test("a legacy plaintext pref moves into the login manager and is cleared", async () => {
  const f = fixture({ prefs: { [PREF]: " legacy-secret " } });
  await f.moveOldSecrets();
  assert.equal(await f.getSecret("CNKI"), "legacy-secret");
  assert.equal(f.prefs.get(PREF), "");
});

test("a failed migration keeps the legacy pref so the password is not lost", async () => {
  const f = fixture({ prefs: { [PREF]: "legacy-secret" }, failWrite: true });
  await f.moveOldSecrets();
  assert.equal(f.prefs.get(PREF), "legacy-secret");
});

test("keys move as well, and one that can't be moved is used where it is", async () => {
  const old = {
    "extensions.zotero.refs.s2ApiKey": "one",
    "extensions.zotero.refs.openAlexApiKey": "two",
  };
  for (const failWrite of [false, true]) {
    const f = fixture({ prefs: old, failWrite });
    await f.moveOldSecrets();
    assert.equal(await f.getSecret("s2ApiKey"), "one");
    assert.equal(await f.getSecret("openAlexApiKey"), "two");
    const left = [...f.prefs.values()].filter(Boolean);
    assert.deepEqual(left, failWrite ? ["one", "two"] : []);
    assert.equal(f.logins.length, failWrite ? 0 : 2);
  }
});

test("the key for OpenAlex is the one Zest has, and what Zest does to it counts at once", async () => {
  const f = fixture();
  await f.setSecret("openAlexApiKey", "from Refs");
  const [record] = f.logins;
  assert.deepEqual(
    [record.origin, record.httpRealm, record.username],
    ["chrome://refs", "openAlexApiKey", "openAlexApiKey"],
  );
  // Zest writes to the same record, and nobody tells Refs.
  f.logins[0] = { ...record, password: "from Zest" };
  assert.equal(await f.getSecret("openAlexApiKey"), "from Zest");
  f.logins.length = 0;
  assert.equal(await f.getSecret("openAlexApiKey"), "");
});

test("an unusable login store reads as no password instead of throwing", async () => {
  const f = fixture({ broken: true });
  assert.equal(await f.getSecret("CNKI"), "");
  assert.equal(await f.setSecret("CNKI", "x"), false);
});

test("Zotero 11's storage updates existing credentials and serializes competing saves", async () => {
  const f = fixture({ eleven: true });
  assert.deepEqual(
    await Promise.all([
      f.setSecret("CNKI", "first"),
      f.setSecret("CNKI", "second"),
    ]),
    [true, true],
  );
  assert.equal(await f.getSecret("CNKI"), "second");
  assert.equal(f.logins.length, 1);
  assert.equal(await f.setSecret("CNKI", ""), true);
  assert.equal(await f.getSecret("CNKI"), "");
});

let failed = 0;
for (const [name, run] of tests) {
  try {
    await run();
    console.log(`PASS ${name}`);
  } catch (error) {
    failed++;
    console.error(`FAIL ${name}`, error);
  }
}
console.log(
  `${tests.length - failed}/${tests.length} credentials regressions passed`,
);
process.exitCode = failed ? 1 : 0;
