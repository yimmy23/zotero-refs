// The record of failures, docs/failures.zh-CN.md, and what follows from it.
// This file is the same in zotero-zest and zotero-refs.
//   (nothing)     every case names a test that is there and runs (CI)
//   eyes          before a release: the list of what has to be looked at
//   eyes --check  the list is done, and nothing has changed since (eyes:check)
import { execFileSync } from "node:child_process";
import console from "node:console";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PAGE = "docs/failures.zh-CN.md";
const LIST = ".scaffold/eyes.md";

const OF_KIND = ["都查", "发布前看", "相关"];
const OF_CASE = ["原因", "发现", "测试", "测不了"];
const QUOTED = /`([^`]+)`/g;
const TEST_FILE = /^(tests|scripts)\/[\w.-]+/;

/** The kinds and their cases, up to the appendix, and what can't be read. */
export function readRecord(page) {
  const kinds = [];
  const wrong = [];
  let kind;
  let entry;
  let fields;
  for (const [at, text] of page.split("\n").entries()) {
    const line = at + 1;
    if (text.startsWith("## 附：")) break;
    if (text.startsWith("## ")) {
      kind = { title: text.slice(3).trim(), line, fields: {}, cases: [] };
      kinds.push(kind);
      entry = undefined;
      fields = kind.fields;
    } else if (!kind) continue;
    else if (text.startsWith("### ")) {
      entry = { title: text.slice(4).trim(), line, fields: {} };
      kind.cases.push(entry);
      fields = entry.fields;
    } else if (text.trim()) {
      const [, name, value] = text.match(/^- ([^：\s]+)：(.*\S)/) ?? [];
      const known = entry ? OF_CASE : OF_KIND;
      if (!known.includes(name) || name in fields)
        wrong.push([
          line,
          (entry ?? kind).title,
          `this line can't be read. Here stand ${known.join(", ")}, each once, as "- ${known[0]}：…", on one line.`,
        ]);
      else fields[name] = { value, line };
    }
  }
  return { kinds, wrong };
}

/** What is wrong with the record, one line for each, with what to do. */
export function problems(page, { read, runs }) {
  const { kinds, wrong } = readRecord(page);
  const say = (line, title, text) => wrong.push([line, title, text]);
  if (!kinds.length) say(1, PAGE, "there is no kind of failure in it.");

  const tested = ({ value, line }, title) => {
    const names = [...value.matchAll(QUOTED)]
      .map(([, code]) => code.split(" › "))
      .filter(([file, name]) => name || TEST_FILE.test(file));
    if (!names.length)
      say(line, title, "no test is named. Write `file › name of the test`.");
    for (const [file, ...rest] of names) {
      if (!rest.length) {
        say(line, title, `write \`${file.split(" ")[0]} › name of the test\`.`);
        continue;
      }
      const name = rest.join(" › ");
      const source = read(file);
      if (source === undefined) say(line, title, `there is no file ${file}.`);
      else if (!runs(file))
        say(line, title, `nothing runs ${file}. Name a test that does run.`);
      else {
        const how = howItStands(source, name);
        if (how === "off")
          say(line, title, `"${name}" in ${file} is switched off.`);
        else if (!how)
          say(
            line,
            title,
            `${file} has no test "${name}". Renamed: write the new name here. Removed: name the test that catches this now.`,
          );
      }
    }
  };

  for (const { title, line, fields, cases } of kinds) {
    if (fields["都查"]) tested(fields["都查"], title);
    else if (!fields["发布前看"])
      say(
        line,
        title,
        "nothing looks at the rest of this kind. Add 都查 with a test that goes through all of them, or 发布前看 with what to look at.",
      );
    for (const [, place] of fields["相关"]?.value.matchAll(QUOTED) ?? [])
      if (read(place) === undefined)
        say(
          fields["相关"].line,
          title,
          `${place} is gone. Name where this is now.`,
        );
    if (!cases.length) say(line, title, "there is no case of this kind.");
    for (const { title: what, line: where, fields: known } of cases) {
      for (const name of ["原因", "发现"])
        if (!known[name]) say(where, what, `${name} is missing.`);
      if (known["测试"]) tested(known["测试"], what);
      else if (!known["测不了"])
        say(
          where,
          what,
          "no test. Add 测试 with `file › name of the test`, or 测不了 with the reason.",
        );
    }
  }
  return wrong
    .sort(([a], [b]) => a - b)
    .map(([line, title, text]) => `${PAGE}:${line} ${title}: ${text}`);
}

/** A test is a name in quotes, or a function. */
function howItStands(text, name) {
  // one in a comment doesn't run
  const source = text
    .split("\n")
    .filter((line) => !/^\s*(\/\/|#|\/?\*)/.test(line))
    .join("\n");
  const there = ['"', "'", "`"].flatMap((mark) => [
    source.indexOf(`${mark}${name}${mark}`),
    source.indexOf(`${mark}ok - ${name}${mark}`),
  ]);
  const at = Math.max(...there);
  if (at >= 0) {
    const options = source.slice(source.indexOf(name, at) + name.length + 1);
    return /\.(skip|todo)\(\s*$/.test(source.slice(0, at)) ||
      /^\s*,\s*\{[^}]*\b(skip|todo): (?!false)/.test(options)
      ? "off"
      : "on";
  }
  const plain = name.replace(/[^\w]/g, "");
  const [found, before] =
    (plain === name &&
      source.match(
        new RegExp(`((?:^ *@.*\\n)*)^.*\\b(?:def|function) ${plain}\\b`, "m"),
      )) ||
    [];
  return found && (/@.*\bskip/.test(before) ? "off" : "on");
}

/** Its text; "" for a folder; undefined if it isn't there. */
function read(file) {
  const place = path.join(root, file);
  if (!fs.existsSync(place)) return undefined;
  return fs.statSync(place).isDirectory() ? "" : fs.readFileSync(place, "utf8");
}

/** Whether CI or the checks before a release run this file. */
function runs(file) {
  if (/^tests\/([^/]+\.test\.cjs|test_\w+\.py)$/.test(file)) return true;
  if (/^scripts\/([^/]+-regression\.mjs|installed_gate\.py)$/.test(file))
    return true;
  // what stops the build
  if (file === "zotero-plugin.config.ts") return true;
  const [, probe] = file.match(/^scripts\/([\w-]+)-probe\.js$/) ?? [];
  const probes = read("scripts/gate.py")?.match(/PROBES = \{[\s\S]*?\n\}/)?.[0];
  return !!probe && !!probes?.includes(`\n    "${probe}": {`);
}

/* ---------- before a release ---------- */

const git = (...args) =>
  execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 1 << 28,
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
const lines = (text) => text.split("\n").filter(Boolean);
const shipped = (file) => /^(src|addon)\//.test(file);

/** The release before this one. */
function lastRelease() {
  const from = (where) =>
    git("describe", "--tags", "--match", "v*", "--abbrev=0", where);
  const tag = from("HEAD");
  return git("rev-parse", `${tag}^{commit}`) === git("rev-parse", "HEAD")
    ? from("HEAD^")
    : tag;
}

/** Whether one of these files is in one of the places. */
const touches = (files, places) =>
  files.some((file) =>
    places.some((place) =>
      `${file}/`.startsWith(`${place}/`.replace("//", "/")),
    ),
  );

/** What differs from that commit, a renamed file under both of its names. */
const changedSince = (commit, ...more) =>
  lines(git("diff", "--name-only", "--no-renames", commit, ...more));

const isHere = (commit) => {
  try {
    return !!git("cat-file", "-e", `${commit}^{commit}`) || true;
  } catch {
    return false;
  }
};

/** Sentences that are new or changed: [before, after]. */
export function sentences(diff) {
  const before = new Map();
  const after = [];
  // The message a line belongs to. Where it hasn't changed itself, git names
  // it in the line above the change.
  let message = {};
  for (const line of diff.split("\n")) {
    const [, outer] = line.match(/^@@ .*? @@ ?([\w-]*)/) ?? [];
    if (outer !== undefined) message = { "-": outer, "+": outer };
    const [, sign, text] = line.match(/^([-+])(?![-+]{2} )(.*\S)/) ?? [];
    if (!sign || text.startsWith("#")) continue;
    const [, id, choice = "", words] = text.match(
      /^(?:([\w-]+) =)?\s*(\.[\w-]+ =|\*?\[\w+\])?\s*(.*)/,
    );
    if (id) message[sign] = id;
    // A line that only chooses among others says nothing.
    if (!/\p{Script=Han}/u.test(words)) continue;
    const key = `${message[sign]} ${choice}`;
    if (sign === "+") after.push([key, words]);
    // Of two lines with one name nobody knows which of them it was.
    else before.set(key, before.has(key) ? undefined : words);
  }
  return after.map(([key, words]) => [before.get(key), words]);
}

function makeList() {
  try {
    git("fetch", "--quiet", "--tags", "origin");
  } catch {
    console.log(
      "GitHub's tags can't be had: the releases known here are used.",
    );
  }
  // The list is about a commit; what comes after it makes the list an old one.
  if (git("status", "--porcelain", "--", "src", "addon", PAGE))
    return "Commit first: src, addon or the record has changes of its own.";
  const tag = lastRelease();
  const head = git("rev-parse", "HEAD");
  const changed = changedSince(tag);
  const old = read(LIST) ?? "";
  const [, oldTag, at] = old.match(/<!-- (\S+) (\w+) -->/) ?? [];
  const since = oldTag === tag && isHere(at) ? changedSince(at) : undefined;
  /** What was looked at stays done if nothing it is about has changed. */
  const line = (text, places) => {
    const done =
      since &&
      old.includes(`- [x] ${text}`) &&
      !touches(since, places ?? ["src", "addon"]);
    return `- [${done ? "x" : " "}] ${text}`;
  };

  const page = read(PAGE);
  const { kinds } = readRecord(page);
  const look = [];
  for (const { title, fields } of kinds) {
    if (!fields["发布前看"]) continue;
    const places =
      fields["相关"] &&
      [...fields["相关"].value.matchAll(QUOTED)].map(([, place]) => place);
    if (!places || touches(changed, places))
      look.push(line(`${title}：${fields["发布前看"].value}`, places));
  }

  const silent = lines(git("rev-list", "--first-parent", `${tag}..HEAD`))
    .filter((commit) => {
      const files = changedSince(`${commit}^`, commit);
      return files.some(shipped) && !files.includes(PAGE);
    })
    .map((commit) => line(git("show", "-s", "--format=%h %s", commit), []));

  let before;
  try {
    before = git("show", `${tag}:${PAGE}`);
  } catch {
    // The record is younger than that release: what it began with isn't new.
    const first = git(
      "log",
      "--diff-filter=A",
      "--format=%H",
      "-1",
      "--",
      PAGE,
    );
    before = git("show", `${first}:${PAGE}`);
  }
  const known = readRecord(before).kinds.flatMap(({ cases }) => cases);
  const fresh = kinds
    .flatMap(({ cases }) => cases)
    .filter(({ title }) => !known.some((one) => one.title === title))
    .map(({ title }) => line(title, []));

  const words = sentences(
    git("diff", "-U0", tag, "--", "addon/locale/zh-CN"),
  ).map(([was, is]) => `- ${was ? `${was} → ` : ""}${is}`);

  const part = (title, all) =>
    all.length ? [`## ${title}`, "", ...all, ""] : [];
  const text = [
    `# 发布前要看的：${tag} 之后`,
    "",
    `<!-- ${tag} ${head} -->`,
    "",
    "看过一项，就把 `[ ]` 改成 `[x]`。再运行一次 `npm run eyes`，没有受后来改动影响的会保留。",
    "",
    ...part("用眼睛看", look),
    ...part(
      "改了代码，记录里却没有新内容：是修错误就补一条，不是就勾上",
      silent,
    ),
    ...part("这些新错误，另一个插件有没有", fresh),
    ...part("改过的句子，逐句读", words),
  ].join("\n");
  fs.mkdirSync(path.dirname(path.join(root, LIST)), { recursive: true });
  fs.writeFileSync(path.join(root, LIST), text);
  const open = text.split("\n- [ ]").length - 1;
  console.log(`${LIST}: ${open} to look at since ${tag}.`);
}

/** Why the list doesn't count as done; undefined if it does. */
function unfinished() {
  const list = read(LIST);
  const [, tag, at] = list?.match(/<!-- (\S+) (\w+) -->/) ?? [];
  if (!tag || tag !== lastRelease() || !isHere(at))
    return "There is no list for this release. Run `npm run eyes`.";
  if (changedSince(at).some((file) => shipped(file) || file === PAGE))
    return "Something has changed since the list was made. Run `npm run eyes` again.";
  const open = lines(list).filter((line) => line.startsWith("- [ ]"));
  return open.length
    ? `${open.length} still to look at in ${LIST}:\n${open.join("\n")}`
    : undefined;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const task = process.argv.slice(2).join(" ");
  const run = {
    "": () => problems(read(PAGE), { read, runs }),
    eyes: makeList,
    "eyes --check": unfinished,
  }[task];
  let wrong;
  try {
    wrong = run ? [run() ?? []].flat() : [`There is no "${task}".`];
  } catch (error) {
    if (!error.spawnargs) throw error;
    wrong = [
      `${error.spawnargs.join(" ")} failed. In a shallow clone run \`git fetch --unshallow --tags\` first.`,
    ];
  }
  for (const text of wrong) console.error(text);
  if (wrong.length) process.exitCode = 1;
  else if (!task) console.log(`${PAGE}: every case has its test`);
  else if (run === unfinished) console.log("Everything has been looked at.");
}
