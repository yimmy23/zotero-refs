import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { URL } from "node:url";
import { problems, sentences } from "./failures.mjs";

/** The checker of docs/failures.zh-CN.md. The same file in both plugins. */

const FILES = {
  "tests/a.test.cjs": `test("it works", () => {});
test.skip("it rests", () => {});
test("it waits", { skip: true }, () => {});
// test("it was", () => {});
def test_plain(self):
@unittest.skip("later")
def test_later(self):`,
  "scripts/alone-probe.js": `"it works"`,
  src: "",
};
const world = {
  read: (file) => FILES[file],
  runs: (file) => file.startsWith("tests/"),
};
const KIND = "- 都查：`tests/a.test.cjs › it works`\n- 相关：`src`";
const CASE = "- 原因：x\n- 发现：y\n- 测试：`tests/a.test.cjs › test_plain`";
const page = (kind = KIND, entry = CASE) =>
  `# Title\n\nWords.\n\n## Kind\n\n${kind}\n\n### Case\n\n${entry}\n\n## 附：old\n\n### whatever\n`;

test("a record with a fault is told what is wrong and what to do", () => {
  assert.deepEqual(problems(page(), world), []);
  const about = page().replace("## 附：old", "## 附件");
  assert.ok(problems(about, world).length, "a kind like any other");
  const named = (name) => `- 原因：x\n- 发现：y\n- 测试：\`${name}\``;
  for (const [broken, says] of [
    ["# Title", /no kind of failure/],
    [page("- 相关：`src`"), /nothing looks at the rest/],
    [page("- 发布前看：z\n- 相关：`lib`"), /lib is gone/],
    [page(KIND, "- 原因：x\n- 测不了：z"), /发现 is missing/],
    [page(KIND, "- 原因：x\n- 发现：y"), /no test\. Add 测试/],
    [page(KIND, `${CASE}\nmore`), /can't be read/],
    [page(KIND, `${CASE}\n- 原因：again`), /can't be read/],
    [page(KIND, named("tests/a.test.cjs")), /› name of the test/],
    [page(KIND, named("tests/b.test.cjs › it works")), /there is no file/],
    [page(KIND, named("tests/a.test.cjs › it worked")), /Renamed: write/],
    [page(KIND, named("tests/a.test.cjs › it rests")), /switched off/],
    [page(KIND, named("tests/a.test.cjs › it waits")), /switched off/],
    [page(KIND, named("tests/a.test.cjs › test_later")), /switched off/],
    [page(KIND, named("tests/a.test.cjs › it was")), /has no test/],
    [page(KIND, `${CASE}、\`tests/a.test.cjs > it works\``), /› name of the/],
    [page(KIND, named("scripts/alone-probe.js › it works")), /nothing runs/],
    ["## Kind\n\n- 发布前看：z", /no case of this kind/],
  ]) {
    const found = problems(broken, world);
    assert.equal(found.length, 1, `${says}: ${found.join("\n")}`);
    assert.match(found[0], says);
    assert.match(found[0], /^docs\/failures\.zh-CN\.md:\d+ /);
  }
});

test("changed sentences stand beside what they were", () => {
  const diff = `--- a/addon.ftl
+++ b/addon.ftl
-absent = 还没有
+absent = 未在文库
+# 说明
+added = 新的一句
-gone = 走了
+english = Only English
@@ -9 +9 @@ papers = { $count ->
-    [0] 没有论文
+    [0] 一篇也没有
@@ -20 +20 @@ notes = { $count ->
+    [0] 没有笔记
@@ -30 +30 @@ button =
-    .label = 好
+    .label = 好的`;
  assert.deepEqual(sentences(diff), [
    ["还没有", "未在文库"],
    [undefined, "新的一句"],
    ["没有论文", "一篇也没有"],
    [undefined, "没有笔记"],
    ["好", "好的"],
  ]);
});

test("every regression file is run, and the record is checked with them", () => {
  const { scripts } = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  );
  assert.equal(scripts["test:offline"], "node --test scripts/*-regression.mjs");
  assert.match(scripts.check, /npm run failures && .*npm run test:offline/);
});
