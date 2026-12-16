/** Synthetic requests only. No real environment, file I/O by the adapter, network or child process. */
import assert from "node:assert/strict";
import console from "node:console";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { posix } from "node:path";
import { URL } from "node:url";
import { transformSync } from "esbuild";

const { AbortController, Response, TextEncoder } = globalThis;
const source = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const code = transformSync(source("../src/pdf/reviewProvider.ts"), {
  loader: "ts",
  format: "cjs",
  target: "es2022",
}).code;
const windows = [
  "(0,X,100,!NA,NE.) *(8,12,80,DPDY;#:#-#.) (0,X,100,NUC)",
  "(0,X,75,Y;#:#-#.) *(0,-2,100,Nl)",
];
// SHA-256 of the Python experiment's request_parts(windows)[0].
function checkPrompt(value) {
  assert.equal(
    createHash("sha256").update(value).digest("hex"),
    "13fbd7be3e05c1132208afbd2f2ff79097485d7c3a98f6019b1b584ea52462ba",
  );
}
const property = { type: "string", enum: ["B", "I", "U"] };
const schema = {
  type: "object",
  properties: { r01: property, r02: property },
  required: ["r01", "r02"],
  additionalProperties: false,
};
const endpoint = "https://example.test/v1/chat/completions";
const labels = { r02: "U", r01: "B" };
const answer = JSON.stringify(labels);
const chat = (content) => ({
  choices: [{ finish_reason: "stop", message: { content } }],
});
const delay = () => new Promise((resolve) => globalThis.setTimeout(resolve, 0));
const dir = "/fake/refs-review";
const bytes = (text) => new TextEncoder().encode(text);
const fail = /^Error: review-failed$/;
const cancelled = /^Error: review-aborted$/;

function fixture(provider = "compatible", config = {}) {
  const prefs = {
    reviewProvider: provider,
    reviewCLIPath: "",
    reviewModel: "model",
    reviewEndpoint: endpoint,
    ...config,
  };
  const control = new AbortController();
  const files = new Map();
  const state = {
    reply: chat(answer),
    stdout: JSON.stringify({ structured_output: labels }),
    output: answer,
    exit: 0,
    kill: 0,
    removed: [],
    keys: [],
    sent: [],
    files,
    control,
  };
  const env = {
    HOME: "/home/mock",
    PATH: "/bin",
    USER: "mock",
    OPENAI_API_KEY: "do-not-pass",
    HTTPS_PROXY: "do-not-pass",
    NODE_OPTIONS: "do-not-pass",
  };
  const imports = {
    "../utils/prefs": { getPref: (key) => prefs[key] },
    "../utils/reviewKey": {
      isReviewEndpoint: (value) => value === endpoint,
      getReviewKey: async (...args) => {
        state.keys.push(args);
        return state.key ?? "fake-secret";
      },
    },
  };
  const globals = {
    Zotero: {
      isWin: false,
      isMac: true,
      File: {
        pathToFile: (path) => ({
          isSymlink: () =>
            path.endsWith(".json") ? !!state.symlink : !!state.launcher,
          normalize() {},
          path: state.launcher,
        }),
      },
    },
    Services: {
      appinfo: { XPCOMABI: "aarch64-gcc3" },
      env: { get: (key) => env[key] || "" },
    },
    fetch: async (url, options) => {
      state.sent.push({ url, ...options, body: JSON.parse(options.body) });
      if (state.network) return state.network(options);
      return new Response(JSON.stringify(state.reply), {
        status: state.status ?? 200,
      });
    },
    PathUtils: {
      tempDir: "/fake",
      join: posix.join,
      filename: posix.basename,
      parent: (path, depth) => posix.resolve(path, ...Array(depth).fill("..")),
      isAbsolute: posix.isAbsolute,
    },
    IOUtils: {
      exists: async (path) => path === state.native,
      createUniqueDirectory: async (...args) => {
        state.created = args;
        return dir;
      },
      remove: async (...args) => state.removed.push(args),
      writeUTF8: async (path, data) => files.set(path, data),
      read: async (path) => bytes(files.get(path)),
      stat: async (path) => ({
        type: "regular",
        size: bytes(files.get(path)).length,
      }),
    },
    ChromeUtils: {
      importESModule: (uri) => {
        state.uri = uri;
        return {
          Subprocess: {
            pathSearch: async (name, environment) => {
              state.search = { name, environment };
              return "/bin/" + name;
            },
            call: async (options) => {
              state.options = options;
              const output = options.arguments.indexOf("--output-last-message");
              if (output >= 0)
                files.set(options.arguments[output + 1], state.output);
              let resumed;
              const stopped = new Promise((resolve) => {
                resumed = resolve;
              });
              const pipe = (text) => {
                const chunks = [
                  bytes(text.slice(0, 3)).buffer,
                  bytes(text.slice(3)).buffer,
                  new ArrayBuffer(0),
                ];
                return { read: async () => chunks.shift() };
              };
              if (state.spawn) state.spawn();
              return {
                stdin: {
                  write: async (value) => {
                    state.input = value;
                  },
                  close: async () => {
                    state.closed = true;
                  },
                },
                stdout: pipe(state.stdout),
                stderr: pipe("private-stderr"),
                wait: async () =>
                  state.stall ? stopped : { exitCode: state.exit },
                kill: async () => {
                  state.kill++;
                  resumed({ exitCode: -1 });
                },
              };
            },
          },
        };
      },
    },
  };
  const module = { exports: {} };
  new Function("module", "exports", "require", ...Object.keys(globals), code)(
    module,
    module.exports,
    (name) => {
      assert.ok(name in imports);
      return imports[name];
    },
    ...Object.values(globals),
  );
  state.probe = () => module.exports.testReviewAPI(control.signal);
  state.request = (batch = windows) =>
    module.exports.requestReview(batch, control.signal);
  return state;
}

{
  const f = fixture();
  f.reply = chat('{"r01":"U"}');
  await f.probe();
  assert.deepEqual(f.sent[0].body.response_format.json_schema.schema.required, [
    "r01",
  ]);
  f.reply = chat('{"r01":"bad"}');
  await assert.rejects(f.probe(), /invalid-review/);
  f.status = 429;
  await assert.rejects(f.probe(), (e) => e === 429);
}

for (const provider of ["off", "invalid", "compatible"]) {
  const f = fixture(provider);
  for (const value of [
    [],
    Array(21).fill(windows[0]),
    ["private"],
    ["(0,X,100,N) *(1,3,90,Private)"],
    ["(0,X,100,N) *(1,3,90,2024)"],
    [windows[0] + "\n"],
  ])
    await assert.rejects(f.request(value), fail);
  if (provider !== "compatible") await assert.rejects(f.request(), fail);
  assert.equal(f.keys.length + f.sent.length, 0);
  assert.equal(f.options, undefined);
}
for (const provider of ["openai", "anthropic", "compatible"]) {
  const f = fixture(provider);
  if (provider === "openai")
    f.reply = {
      status: "completed",
      output: [
        { type: "reasoning" },
        { type: "message", content: [{ type: "output_text", text: answer }] },
      ],
    };
  if (provider === "anthropic")
    f.reply = {
      stop_reason: "end_turn",
      content: [{ type: "text", text: answer }],
    };
  assert.deepEqual(await f.request(), ["B", "U"]);
  const [req] = f.sent;
  assert.equal(req.method, "POST");
  assert.equal(req.redirect, "error");
  assert.equal(req.credentials, "omit");
  assert.equal(req.signal, f.control.signal);
  assert.deepEqual(f.keys, [
    [provider, provider === "compatible" ? endpoint : ""],
  ]);
  assert.equal(req.body.model, "model");
  assert.equal(req.body.tools, undefined);
  assert.ok(!JSON.stringify(req.body).includes("fake-secret"));
  checkPrompt(req.body.input ?? req.body.messages[0].content);
  const fmt =
    req.body.text?.format ??
    req.body.output_config?.format ??
    req.body.response_format.json_schema;
  assert.deepEqual(fmt.schema, schema);
  if (provider === "anthropic") {
    assert.equal(req.url, "https://api.anthropic.com/v1/messages");
    assert.equal(req.headers["x-api-key"], "fake-secret");
    assert.equal(req.headers.Authorization, undefined);
    f.reply.stop_reason = "max_tokens";
  } else {
    assert.equal(req.headers.Authorization, "Bearer fake-secret");
    assert.equal(fmt.strict, true);
    if (provider === "openai") {
      assert.equal(req.url, "https://api.openai.com/v1/responses");
      assert.equal(req.body.store, false);
      f.reply.output[1].content[0].type = "refusal";
    } else {
      assert.equal(req.url, endpoint);
      f.reply.choices[0].finish_reason = "length";
    }
  }
  await assert.rejects(f.request(), fail);
}
for (const content of [
  "{}",
  '{"r01":"B","r03":"I"}',
  '{"r01":"B","r02":"I","other":"U"}',
  '{"r01":"B","r02":"private"}',
  '{"r01":"B","r02":["I"]}',
  '{"r01":"B","r01":"U","r02":"I"}',
  '{"r01":"B","r\\u00301":"U","r02":"I"}',
  "private",
  "X".repeat(530000),
]) {
  const f = fixture();
  f.reply = chat(content);
  await assert.rejects(f.request(), fail);
}
for (const field of ["refusal", "tool_calls", "function_call"]) {
  const f = fixture();
  f.reply.choices[0].message[field] = "private";
  await assert.rejects(f.request(), fail);
}
{
  const f = fixture();
  f.network = ({ signal }) =>
    new Promise((_, reject) => {
      signal.addEventListener("abort", () => reject(Error("fake-secret")), {
        once: true,
      });
      f.control.abort();
    });
  await assert.rejects(f.request(), cancelled);
  assert.equal(f.sent.length, 1);
}
for (const config of [
  { reviewModel: "" },
  { reviewEndpoint: "http://bad.test/chat/completions" },
]) {
  const f = fixture("compatible", config);
  await assert.rejects(f.request(), fail);
  assert.equal(f.keys.length + f.sent.length, 0);
}
{
  const f = fixture();
  f.key = "";
  await assert.rejects(f.request(), fail);
  assert.equal(f.sent.length, 0);
  f.key = "fake-secret";
  f.status = 307;
  await assert.rejects(f.request(), fail);
  f.network = () => {
    throw Error("fake-secret " + windows[0]);
  };
  await assert.rejects(f.request(), fail);
  f.control.abort();
  await assert.rejects(f.request(), cancelled);
  assert.equal(f.sent.length, 2);
}

for (const provider of ["codex", "claude"]) {
  const f = fixture(provider);
  assert.deepEqual(await f.request(), ["B", "U"]);
  assert.equal(f.uri, "resource://gre/modules/Subprocess.sys.mjs");
  assert.equal(f.search.name, provider);
  assert.equal(f.options.command, "/bin/" + provider);
  assert.equal(f.options.environmentAppend, false);
  assert.equal(f.options.stderr, "pipe");
  assert.ok(!Object.values(f.options.environment).includes("do-not-pass"));
  assert.ok(f.options.environment.PATH.includes("/opt/homebrew/bin"));
  assert.deepEqual(f.created, ["/fake", "refs-review", 0o700]);
  assert.equal(f.options.workdir, dir);
  checkPrompt(f.input);
  assert.ok(f.closed);
  const args = f.options.arguments;
  assert.ok(!args.includes(f.input));
  assert.equal(args[args.indexOf("--model") + 1], "model");
  assert.deepEqual(f.removed, [[dir, { recursive: true }]]);
  assert.equal(f.keys.length + f.sent.length + f.kill, 0);
  if (provider === "codex") {
    assert.equal(args[0], "exec");
    assert.equal(args.at(-1), "-");
    for (const flag of [
      "--ignore-user-config",
      "--ephemeral",
      "read-only",
      'web_search="disabled"',
      "mcp_servers={}",
      "shell_tool",
      "skip_host_skill_discovery",
    ])
      assert.ok(args.includes(flag));
    assert.deepEqual(
      JSON.parse(f.files.get(args[args.indexOf("--output-schema") + 1])),
      schema,
    );
  } else {
    for (const flag of [
      "--safe-mode",
      "--strict-mcp-config",
      "--disable-slash-commands",
      "--no-session-persistence",
      "dontAsk",
    ])
      assert.ok(args.includes(flag));
    assert.equal(args[args.indexOf("--tools") + 1], "");
    assert.deepEqual(
      JSON.parse(args[args.indexOf("--json-schema") + 1]),
      schema,
    );
  }
}
{
  const f = fixture("codex", {
    reviewCLIPath: "/mock/bin/codex",
    reviewModel: "",
  });
  await f.request();
  assert.equal(f.options.command, "/mock/bin/codex");
  assert.equal(f.search, undefined);
  assert.ok(!f.options.arguments.includes("--model"));
}
for (const config of [
  { reviewCLIPath: "codex" },
  { reviewCLIPath: "/bin/sh" },
  { reviewCLIPath: "/tmp/claude" },
  { reviewModel: "--help" },
]) {
  const f = fixture("codex", config);
  await assert.rejects(f.request(), fail);
  assert.equal(f.options, undefined);
}
const duplicate = '{"r01":"B","r01":"U","r02":"I"}';
{
  const f = fixture("codex");
  f.launcher = "/npm/@openai/codex/bin/codex.js";
  f.native =
    "/npm/@openai/codex/node_modules/@openai/codex-darwin-arm64/vendor/aarch64-apple-darwin/bin/codex";
  await f.request();
  assert.equal(f.options.command, f.native);
}
for (const [provider, values] of [
  ["codex", { symlink: true }],
  ["codex", { exit: 5 }],
  ["codex", { output: duplicate }],
  ["codex", { output: " ".repeat(65537) + answer }],
  ["claude", { stdout: '{"structured_output":' + duplicate + "}" }],
  [
    "claude",
    { stdout: JSON.stringify({ is_error: true, structured_output: labels }) },
  ],
  ["claude", { stdout: answer }],
  ["claude", { stdout: "X".repeat(530000) }],
]) {
  const f = Object.assign(fixture(provider), values);
  await assert.rejects(f.request(), fail);
  assert.deepEqual(f.removed, [[dir, { recursive: true }]]);
}
for (const duringSpawn of [false, true]) {
  const f = fixture("claude");
  f.stall = true;
  if (duringSpawn) f.spawn = () => f.control.abort();
  const promise = assert.rejects(f.request(), cancelled);
  await delay();
  f.control.abort();
  await promise;
  assert.equal(f.kill, 1);
  if (duringSpawn) assert.equal(f.input, undefined);
  assert.deepEqual(f.removed, [[dir, { recursive: true }]]);
}
console.log("Review provider regression passed (synthetic transports only).");
