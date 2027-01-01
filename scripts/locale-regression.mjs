// Every locale must carry the same messages as en-US. A missing one reaches
// the user as a raw message id.
import assert from "node:assert/strict";
import console from "node:console";
import { readdirSync, readFileSync } from "node:fs";
import { URL } from "node:url";

const root = new URL("../addon/locale/", import.meta.url);

/** What each message consists of, by its id. */
function messages(locale, file) {
  const found = {};
  let id;
  const source = readFileSync(new URL(`${locale}/${file}`, root), "utf8");
  for (const line of source.split("\n")) {
    const start = line.match(/^([a-zA-Z][\w-]*) =/);
    if (start) found[(id = start[1])] = { attributes: [], shown: [], all: [] };
    else if (!/^\s+\S/.test(line)) id = undefined;
    if (!id) continue;
    const attribute = line.match(/^\s+(\.[\w-]+) =/);
    if (attribute) found[id].attributes.push(attribute[1]);
    for (const [, name, chooses] of line.matchAll(/\$(\w+)( *->)?/g)) {
      found[id].all.push(name);
      if (!chooses) found[id].shown.push(name);
    }
  }
  return found;
}

const locales = readdirSync(root).filter((name) => name !== "en-US");
assert.ok(locales.includes("zh-CN"));
for (const locale of locales) {
  for (const file of ["addon.ftl", "preferences.ftl"]) {
    const theirs = messages(locale, file);
    const ours = messages("en-US", file);
    assert.deepEqual(
      Object.keys(theirs).sort(),
      Object.keys(ours).sort(),
      `${locale}/${file} has other messages than en-US`,
    );
    for (const [id, { attributes, shown, all }] of Object.entries(ours)) {
      const message = theirs[id];
      const where = `${id} in ${locale}/${file}`;
      assert.deepEqual(message.attributes, attributes, where);
      // How many plural forms there are, if any, depends on the language.
      for (const name of shown)
        assert.ok(message.all.includes(name), `${where} leaves out ${name}`);
      for (const name of message.all)
        assert.ok(all.includes(name), `${where}: nobody passes ${name}`);
    }
  }
  console.log(`ok - ${locale} has the same messages as en-US`);
}
