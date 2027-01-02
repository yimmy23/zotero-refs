// The files Zotero loads first, and the forms sent to CNKI. No Zotero process.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import console from "node:console";
import process from "node:process";
import { fileURLToPath, URL, URLSearchParams } from "node:url";
import { build } from "esbuild";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const APP_SHUTDOWN = 2;
const tests = [];
const test = (name, run) => tests.push([name, run]);

/** Compiles modules for Node; `stubs` replace the ones a test leaves out. */
async function bundle(contents, stubs = {}, globals = {}) {
  const compiled = await build({
    stdin: { contents, resolveDir: path.join(root, "src"), loader: "ts" },
    bundle: true,
    write: false,
    format: "cjs",
    logLevel: "silent",
    plugins: [
      {
        name: "stubs",
        setup(b) {
          b.onResolve({ filter: /^\./ }, ({ path: file }) =>
            file in stubs ? { path: file, namespace: "stub" } : undefined,
          );
          b.onLoad({ filter: /.*/, namespace: "stub" }, ({ path: file }) => ({
            contents: stubs[file],
          }));
        },
      },
    ],
  });
  const context = vm.createContext({ module: { exports: {} }, ...globals });
  vm.runInContext(compiled.outputFiles[0].text, context);
  return { ...context.module.exports, context };
}

function bootstrap() {
  const calls = [];
  const hook =
    (name) =>
    async (...args) =>
      void calls.push([name, ...args]);
  const hooks = Object.fromEntries(
    [
      "onStartup",
      "onShutdown",
      "onQuit",
      "onMainWindowLoad",
      "onMainWindowUnload",
    ].map((name) => [name, hook(name)]),
  );
  const context = vm.createContext({
    APP_SHUTDOWN,
    // a newer copy already holds the shared name; it must never be called
    Zotero: { Refs: { hooks: {} }, getMainWindows: () => [] },
    Components: {
      interfaces: {},
      classes: {
        "@mozilla.org/addons/addon-manager-startup;1": {
          getService: () => ({
            registerChrome: (uri, entries) => {
              calls.push(["register", uri, JSON.stringify(entries)]);
              return { destruct: () => calls.push(["destruct"]) };
            },
          }),
        },
      },
    },
    Services: {
      locale: { appLocaleAsBCP47: "de" },
      io: { newURI: (uri) => uri },
      scriptloader: {
        loadSubScript(uri, scope) {
          calls.push(["load", uri]);
          assert.equal(scope.rootURI, "jar:x!/");
          scope.refsScope.addon = { hooks };
        },
      },
    },
  });
  const source = fs.readFileSync(path.join(root, "addon/bootstrap.js"), "utf8");
  vm.runInContext(source.replaceAll("__addonRef__", "refs"), context);
  return { context, calls };
}

test("bootstrap loads its own copy and passes every event on to it", async () => {
  const { context, calls } = bootstrap();
  await context.startup({ rootURI: "jar:x!/" });
  await context.onMainWindowLoad({ window: "w" });
  await context.onMainWindowUnload({ window: "w" });
  await context.shutdown({}, 4);
  assert.deepEqual(calls, [
    [
      "register",
      "jar:x!/manifest.json",
      '[["content","refs","jar:x!/content/"]]',
    ],
    ["load", "jar:x!/content/scripts/refs.js"],
    ["onStartup"],
    ["onMainWindowLoad", "w"],
    ["onMainWindowUnload", "w"],
    ["onShutdown"],
    ["destruct"],
  ]);
});

test("bootstrap does nothing before startup, and only saves when Zotero closes", async () => {
  const { context, calls } = bootstrap();
  await context.onMainWindowLoad({ window: "w" });
  await context.shutdown({}, 4);
  assert.deepEqual(calls, []);
  await context.startup({ rootURI: "jar:x!/" });
  calls.length = 0;
  await context.shutdown({}, APP_SHUTDOWN);
  assert.deepEqual(calls, [["onQuit"]]);
});

test("a new copy takes the shared name, and is set up only once", async () => {
  const scope = {};
  const Zotero = { Refs: "old copy" };
  const stubs = {
    "./addon": "export const createCopy = () => ({ data: { ztoolkit: 'tk' } })",
  };
  const run = () =>
    bundle('import "./index"', stubs, { Zotero, refsScope: scope });
  await run();
  const first = scope.addon;
  assert.equal(Zotero.Refs, first);
  assert.equal(scope.ztoolkit, "tk");
  await run();
  assert.equal(scope.addon, first);
});

test("every picture that Zotero keeps by its address is asked for by version", async () => {
  const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
  const { version } = JSON.parse(read("package.json"));
  const { iconFile } = await bundle('export { iconFile } from "./ui/icons"');
  assert.equal(
    iconFile("favicon.png"),
    `chrome://refs/content/icons/favicon.png?${version}`,
  );
  // the list of plugins goes on showing the old icon while it is open
  const icons = Object.values(JSON.parse(read("addon/manifest.json")).icons);
  const settings = read("addon/content/preferences.xhtml").match(
    /content\/icons\/[^"]+/g,
  );
  assert.equal(icons.length, 2);
  assert.ok(settings.length);
  for (const address of [...icons, ...settings]) {
    const [file, query] = address.split("?");
    assert.equal(query, "__buildVersion__", address);
    assert.ok(fs.existsSync(path.join(root, "addon", file)), file);
  }
});

const forms = () => bundle('export * from "./sources/cnkiForms"');

test("CNKI query: quotation marks cannot end the searched text", async () => {
  const { expertQuery } = await forms();
  assert.equal(expertQuery("肺癌"), "TI %= '肺癌'");
  assert.equal(
    expertQuery("a 'b' “c”", "O'Neil"),
    "(TI %= 'a b c') AND AU='ONeil'",
  );
});

test("CNKI forms: both sites get the same query as JSON", async () => {
  const { searchForms } = await forms();
  const sent = searchForms("肺癌 & 免疫", "王伟");
  assert.equal(sent.length, 2);
  for (const { url, site, body } of sent) {
    assert.ok(url.startsWith(`${site}/`));
    const query = JSON.parse(new URLSearchParams(body).get("QueryJson"));
    assert.equal(
      query.QNode.QGroup[0].Items[0].Value,
      "(TI %= '肺癌 & 免疫') AND AU='王伟'",
    );
  }
});

test("CNKI addresses: names in any case, nothing but letters and digits", async () => {
  const { parseCNKIURL } = await bundle(
    'export { parseCNKIURL } from "./core/text"',
    {},
    { URL, Zotero: {} },
  );
  const parse = (query) => ({
    ...parseCNKIURL(`https://kns.cnki.net/kcms/detail/detail.aspx?${query}`),
  });
  assert.deepEqual(parse("DbName=CJFD2020&filename=ABC202001&dbcode=CJFQ"), {
    fileName: "ABC202001",
    dbName: "CJFD2020",
    dbCode: "CJFQ",
  });
  const other = parse("filename=ABC1%27x&dbname=CMFD2019#top");
  assert.equal(other.fileName, "ABC1");
  assert.equal(other.dbCode, "CMFD");
  assert.equal(parseCNKIURL("https://kns.cnki.net/?dbname=CJFD"), undefined);
  assert.equal(parseCNKIURL(undefined), undefined);
});

let failed = 0;
for (const [name, run] of tests) {
  try {
    await run();
    console.log(`PASS ${name}`);
  } catch (error) {
    failed++;
    console.error(`FAIL ${name}: ${error.message}`);
  }
}
console.log(`${tests.length - failed}/${tests.length} startup checks passed`);
process.exitCode = failed ? 1 : 0;
