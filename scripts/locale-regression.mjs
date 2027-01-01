// Every locale must carry the same messages as en-US. A missing one reaches
// the user as a raw message id.
import assert from "node:assert/strict";
import console from "node:console";
import { readdirSync, readFileSync } from "node:fs";
import { URL } from "node:url";

const root = new URL("../addon/locale/", import.meta.url);

/** Message id → its attributes and variables, in a comparable form. */
function messages(locale, file) {
  const found = {};
  let id;
  const source = readFileSync(new URL(`${locale}/${file}`, root), "utf8");
  for (const line of source.split("\n")) {
    const start = line.match(/^([a-zA-Z][\w-]*) =/);
    if (start) found[(id = start[1])] = [];
    else if (!/^\s+\S/.test(line)) id = undefined;
    if (!id) continue;
    const attribute = line.match(/^\s+(\.[\w-]+) =/);
    if (attribute) found[id].push(attribute[1]);
    for (const [name] of line.matchAll(/\$\w+/g)) found[id].push(name);
  }
  // How many plural forms a message has, and so how often it names its
  // number, depends on the language.
  for (const key in found) found[key] = [...new Set(found[key])].sort();
  return found;
}

const locales = readdirSync(root).filter((name) => name !== "en-US");
assert.ok(locales.includes("zh-CN"));
for (const locale of locales) {
  for (const file of ["addon.ftl", "preferences.ftl"]) {
    assert.deepEqual(
      messages(locale, file),
      messages("en-US", file),
      `${locale}/${file} differs from en-US`,
    );
  }
  console.log(`ok - ${locale} has the same messages as en-US`);
}
