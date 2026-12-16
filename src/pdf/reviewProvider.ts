import { getPref } from "../utils/prefs";
import { getReviewKey, isReviewEndpoint } from "../utils/reviewKey";

// Frozen lab prompt. Keep even the trailing space and blank line byte-identical.
const PROMPT = `You classify ambiguous start boundaries in scientific PDF bibliographies. Never access files, search or use tools. Use only the coded shapes supplied here. Return one label per case in the required JSON object. B = target line begins a distinct citation. I = target belongs to the citation already in progress. U = truly unclear, abstain.

Each independent rXX case shows up to two lines before and two after the target marked *. Each line has (indent,vertical gap,width%,shape). Indent relative to the local left edge and gap from the previous baseline are in tenths of a font height. X gap indicates column or page change. Some bibliographies have hanging indents (first line at left, wrapped lines shifted right); other styles are flush. A larger vertical gap may separate entries. Use the repeated layout within each case. Width is relative to longest line.\x20
Shape codes, one per word: N=Capitalized word, l=lowercase, A=single uppercase initial, U=uppercase word or initials, M=mixed case, C=CJK, #=number, Y=year, D=DOI or URL, E=et al, P=PMID. ! at the very front means a printed reference number. ~ marks omitted middle tokens. Punctuation is retained. Example: N A, N A. N l l. is author-like. Y;#:#-#. often closes a paper. Lowercase text, URL or remaining page ranges rarely start entries. A line starting with a capital can still be part of a title. Use evidence from both sides and distinguish a new list of authors from more authors in the same reference. Do not assume a fixed number of starts.
`;

type Label = "B" | "I" | "U";
const labels: Label[] = ["B", "I", "U"];
const line =
  /^\*?\(\d{1,5},(?:X|-?\d{1,5}),(?:100|\d{1,2}),[NlAUMC#YDEP!~.,;:?()[\]/-]{0,24}\)$/;

function check(valid: unknown): asserts valid {
  if (!valid) throw new Error("invalid-review");
}

function requestParts(windows: readonly string[]) {
  check(windows.length && windows.length <= 20);
  const required = windows.map((text, i) => {
    check(typeof text === "string" && text.length <= 256);
    const rows = text.split(" ");
    check(
      rows.length <= 5 &&
        rows.every((row) => line.test(row)) &&
        rows.filter((row) => row.startsWith("*")).length === 1,
    );
    return "r" + String(i + 1).padStart(2, "0");
  });
  const schema = {
    type: "object",
    properties: Object.fromEntries(
      required.map((k) => [k, { type: "string", enum: labels }]),
    ),
    required,
    additionalProperties: false,
  };
  return {
    schema,
    prompt:
      PROMPT + "\n" + required.map((k, i) => k + ": " + windows[i]).join("\n"),
  };
}

type Review = ReturnType<typeof requestParts>;

// JSON.parse alone silently accepts a second, conflicting answer to the same key.
function decode(raw: string) {
  check(typeof raw === "string");
  const data = JSON.parse(raw);
  const stack: Set<string>[] = [];
  for (const [token, quoted, key] of raw.matchAll(
    /("(?:[^"\\]|\\.)*")(\s*:)?|[{}]/g,
  )) {
    if (token === "{") stack.push(new Set());
    else if (token === "}") stack.pop();
    else if (key) {
      const keys = stack.at(-1)!;
      const name = JSON.parse(quoted);
      check(!keys.has(name));
      keys.add(name);
    }
  }
  return data;
}

async function bounded(next: () => Promise<Uint8Array | undefined>) {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "",
    size = 0;
  for (;;) {
    const chunk = await next();
    if (!chunk?.length) return text + decoder.decode();
    size += chunk.length;
    check(size <= 512 * 1024);
    text += decoder.decode(chunk, { stream: true });
  }
}

function only(items: any[]) {
  check(Array.isArray(items) && items.length === 1);
  return items[0];
}

function answer(provider: string, data: any) {
  check(!data.error);
  if (provider === "openai") {
    check(data.status === "completed" && !data.incomplete_details);
    const message = only(
      data.output.filter((item: any) => item.type !== "reasoning"),
    );
    check(
      message.type === "message" &&
        (message.status === undefined || message.status === "completed"),
    );
    const block = only(message.content);
    check(block.type === "output_text");
    return decode(block.text);
  }
  if (provider === "anthropic") {
    const block = only(data.content);
    check(data.stop_reason === "end_turn" && block.type === "text");
    return decode(block.text);
  }
  const { finish_reason: reason, message } = only(data.choices);
  check(
    reason === "stop" &&
      !message.refusal &&
      !message.tool_calls &&
      !message.function_call,
  );
  return decode(message.content);
}

async function api(
  provider: string,
  model: string,
  { prompt, schema }: Review,
  signal: AbortSignal,
) {
  check(/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,159}$/.test(model));
  const endpoint =
    provider === "compatible" ? String(getPref("reviewEndpoint") || "") : "";
  const openai = provider === "openai",
    anthropic = provider === "anthropic";
  check(
    openai ||
      anthropic ||
      (provider === "compatible" && isReviewEndpoint(endpoint)),
  );
  const key = await getReviewKey(provider, endpoint);
  check(!signal.aborted && key && /^[!-~]+$/.test(key));
  const format = { name: "refs", strict: true, schema };
  const body = openai
    ? {
        model,
        input: prompt,
        store: false,
        max_output_tokens: 4096,
        text: { format: { type: "json_schema", ...format } },
      }
    : {
        model,
        messages: [{ role: "user", content: prompt }],
        max_tokens: 4096,
        ...(anthropic
          ? { output_config: { format: { type: "json_schema", schema } } }
          : { response_format: { type: "json_schema", json_schema: format } }),
      };
  const url = openai
    ? "https://api.openai.com/v1/responses"
    : anthropic
      ? "https://api.anthropic.com/v1/messages"
      : endpoint;
  const response = await fetch(url, {
    method: "POST",
    signal,
    redirect: "error",
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
    headers: {
      "Content-Type": "application/json",
      ...(anthropic
        ? { "x-api-key": key, "anthropic-version": "2023-06-01" }
        : { Authorization: "Bearer " + key }),
    },
    body: JSON.stringify(body),
  });
  const reader = response.body?.getReader() as ReadableStreamDefaultReader;
  try {
    if (response.status !== 200) throw response.status;
    check(!response.redirected);
    const raw = await bounded(async () => (await reader.read()).value);
    return answer(provider, decode(raw));
  } finally {
    await reader?.cancel().catch(() => {});
  }
}

function cliArgs(
  provider: string,
  input: string,
  output: string,
  schema: string,
) {
  if (provider === "claude")
    return [
      "--print",
      "--safe-mode",
      "--tools",
      "",
      "--strict-mcp-config",
      "--disable-slash-commands",
      "--permission-mode",
      "dontAsk",
      "--no-session-persistence",
      "--output-format",
      "json",
      "--json-schema",
      schema,
      "--effort",
      "medium",
    ];
  const disabled =
    "shell_tool unified_exec shell_snapshot view_image apps plugins remote_plugin hooks memories multi_agent goals image_generation";
  return [
    "exec",
    "--ignore-user-config",
    "--ephemeral",
    "--skip-git-repo-check",
    "--sandbox",
    "read-only",
    "--color",
    "never",
    "--output-schema",
    input,
    "--output-last-message",
    output,
    ...disabled.split(" ").flatMap((name) => ["--disable", name]),
    "--enable",
    "skip_host_skill_discovery",
    ...[
      'approval_policy="never"',
      'web_search="disabled"',
      "project_doc_max_bytes=0",
      'history.persistence="none"',
      "mcp_servers={}",
      "analytics.enabled=false",
      'model_reasoning_effort="medium"',
    ].flatMap((value) => ["-c", value]),
  ];
}

function environment(provider: string) {
  const env: Record<string, string> = {
    NO_COLOR: "1",
    DISABLE_TELEMETRY: "1",
    DISABLE_AUTOUPDATER: "1",
  };
  for (const name of [
    "HOME",
    "PATH",
    "USER",
    "LOGNAME",
    "LANG",
    "LC_ALL",
    "TMPDIR",
    provider === "codex" ? "CODEX_HOME" : "CLAUDE_CONFIG_DIR",
    ...(Zotero.isWin
      ? ["USERPROFILE", "SystemRoot", "APPDATA", "LOCALAPPDATA", "TEMP", "TMP"]
      : []),
  ]) {
    const value = Services.env.get(name);
    if (value) env[name] = value;
  }
  const home = env.HOME || env.USERPROFILE;
  const paths = Zotero.isWin
    ? []
    : ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin"];
  if (home) paths.unshift(PathUtils.join(home, ".local", "bin"));
  if (Zotero.isMac && provider === "codex")
    paths.push("/Applications/Codex.app/Contents/Resources");
  env.PATH = [env.PATH, ...paths]
    .filter(Boolean)
    .join(Zotero.isWin ? ";" : ":");
  return env;
}

// Gecko monitors an extra file descriptor that the npm Node launcher can close
// while replacing itself. For this known layout, run the bundled CLI directly.
async function nativeCodex(command: string) {
  if (Zotero.isWin) return command;
  const file = Zotero.File.pathToFile(command);
  if (!file.isSymlink()) return command;
  file.normalize();
  const target = file.path;
  if (!target.endsWith("/@openai/codex/bin/codex.js")) return command;
  const root = PathUtils.parent(target, 2)!;
  const arm = /^(aarch64|arm64)/i.test(Services.appinfo.XPCOMABI);
  const platform =
    (Zotero.isMac ? "darwin" : "linux") + (arm ? "-arm64" : "-x64");
  const triple =
    (arm ? "aarch64" : "x86_64") +
    (Zotero.isMac ? "-apple-darwin" : "-unknown-linux-musl");
  const pkg = PathUtils.join(
    root,
    "node_modules",
    "@openai",
    "codex-" + platform,
  );
  for (const dir of [pkg, root]) {
    const bin = PathUtils.join(dir, "vendor", triple, "bin", "codex");
    if (await IOUtils.exists(bin)) return bin;
  }
  return command;
}

async function cli(
  provider: string,
  model: string,
  { prompt, schema }: Review,
  signal: AbortSignal,
) {
  check(!model || /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,79}$/.test(model));
  const { Subprocess } = ChromeUtils.importESModule(
    "resource://gre/modules/Subprocess.sys.mjs",
  );
  const env = environment(provider);
  const name = provider + (Zotero.isWin ? ".exe" : "");
  let command =
    String(getPref("reviewCLIPath") || "") ||
    (await Subprocess.pathSearch(name, env));
  check(
    !signal.aborted &&
      PathUtils.isAbsolute(command) &&
      PathUtils.filename(command).toLowerCase() === name,
  );
  if (provider === "codex") command = await nativeCodex(command);
  const workdir = await IOUtils.createUniqueDirectory(
    PathUtils.tempDir,
    "refs-review",
    0o700,
  );
  try {
    const input = PathUtils.join(workdir, "response-schema.json");
    const output = PathUtils.join(workdir, "classification.json");
    const json = JSON.stringify(schema);
    const args = cliArgs(provider, input, output, json);
    if (model) args.push("--model", model);
    if (provider === "codex") {
      await IOUtils.writeUTF8(input, json);
      args.push("-");
    }
    check(!signal.aborted);
    const proc = await Subprocess.call({
      command,
      arguments: args,
      workdir,
      environment: env,
      environmentAppend: false,
      stderr: "pipe",
    });
    const drain = (pipe: { read(): Promise<ArrayBuffer> }) =>
      bounded(async () => new Uint8Array(await pipe.read()));
    let abort!: () => void;
    const interrupted = new Promise<never>((_, reject) => {
      abort = () => reject(new Error("aborted"));
    });
    signal.addEventListener("abort", abort, { once: true });
    try {
      check(!signal.aborted);
      const [stdout, , { exitCode }] = await Promise.race([
        interrupted,
        Promise.all([
          drain(proc.stdout),
          drain(proc.stderr),
          proc.wait(),
          proc.stdin.write(prompt).then(() => proc.stdin.close()),
        ]),
      ]);
      check(!signal.aborted && exitCode === 0);
      if (provider === "claude") {
        const data = decode(stdout);
        check(!data.is_error);
        return data.structured_output;
      }
      const file = await IOUtils.stat(output);
      check(
        !Zotero.File.pathToFile(output).isSymlink() &&
          file.type === "regular" &&
          file.size !== undefined &&
          file.size <= 65536,
      );
      const bytes = await IOUtils.read(output, { maxBytes: 65537 });
      check(bytes.length <= 65536);
      return decode(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    } catch {
      await proc.kill();
      throw new Error("cli-failed");
    } finally {
      signal.removeEventListener("abort", abort);
    }
  } finally {
    await IOUtils.remove(workdir, { recursive: true });
  }
}

/** Single batch only. The caller owns the deadline and the rule-based fallback. */
/** Fixed synthetic case exercises the actual model, schema and decoder. */
export async function testReviewAPI(signal: AbortSignal) {
  const result = await api(
    String(getPref("reviewProvider")),
    String(getPref("reviewModel") || "").trim(),
    requestParts(["*(0,X,90,!NAY)"]),
    signal,
  );
  check(
    result && Object.keys(result).length === 1 && labels.includes(result.r01),
  );
}

export async function requestReview(
  windows: readonly string[],
  signal: AbortSignal,
): Promise<Label[]> {
  try {
    check(!signal.aborted);
    const provider = String(getPref("reviewProvider") || "off");
    const model = String(getPref("reviewModel") || "").trim();
    const parts = requestParts(windows);
    const transport = provider === "codex" || provider === "claude" ? cli : api;
    const result = await transport(provider, model, parts, signal);
    const keys = parts.schema.required;
    check(
      !signal.aborted &&
        result &&
        typeof result === "object" &&
        !Array.isArray(result) &&
        Object.keys(result).length === keys.length,
    );
    return keys.map((key) => {
      check(Object.hasOwn(result, key) && labels.includes(result[key]));
      return result[key];
    });
  } catch {
    // Never propagate CLI output, provider messages, paths, keys or prompts.
    throw new Error(signal.aborted ? "review-aborted" : "review-failed");
  }
}
