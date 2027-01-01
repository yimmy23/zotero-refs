# The kit

What Zest and Refs have in common. This folder is the same in both
repositories, byte for byte, and each plugin bundles its own copy, so neither
needs the other and both can be updated on their own.

- The master is in zotero-zest. Change it there, run `npm run kit:lock`, then
  `npm run kit:sync` in zotero-refs, with both repositories side by side.
- `kit.lock` holds the hash of the folder. `npm run kit:check`, which CI runs,
  fails when the two don't agree, so one side can't be changed alone.
- Nothing here imports from outside the folder except `package.json`.
- Only code of our own may come in.
