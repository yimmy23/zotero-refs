// The folder src/kit is the same in zotero-zest and zotero-refs.
//   check  the folder agrees with kit.lock (CI)
//   lock   the change is meant: write kit.lock (zotero-zest only)
//   sync   take the folder and the lock from ../zotero-zest (zotero-refs)
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import console from "node:console";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const KIT = "src/kit";
const LOCK = "kit.lock";

function hashOf(folder) {
  const hash = createHash("sha256");
  for (const name of fs.readdirSync(folder).sort())
    hash.update(`${name}\n`).update(fs.readFileSync(path.join(folder, name)));
  return hash.digest("hex");
}

const own = path.join(root, KIT);
const lock = path.join(root, LOCK);
const [task = "check"] = process.argv.slice(2);

if (task === "sync") {
  const master = path.resolve(root, process.argv[3] ?? "../zotero-zest");
  if (master === root) throw new Error("This is the master already.");
  if (
    hashOf(path.join(master, KIT)) !==
    fs.readFileSync(path.join(master, LOCK), "utf8").trim()
  )
    throw new Error(
      "The master has changed: run `npm run kit:lock` there first.",
    );
  fs.rmSync(own, { recursive: true, force: true });
  fs.cpSync(path.join(master, KIT), own, { recursive: true });
  fs.copyFileSync(path.join(master, LOCK), lock);
} else if (task === "lock") {
  fs.writeFileSync(lock, `${hashOf(own)}\n`);
} else if (hashOf(own) !== fs.readFileSync(lock, "utf8").trim()) {
  throw new Error(`${KIT} is not what ${LOCK} says; see ${KIT}/README.md.`);
}
console.log(`${KIT}: ${hashOf(own).slice(0, 12)}`);
