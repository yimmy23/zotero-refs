/**
 * A data directory in memory, with what Refs uses of IOUtils and PathUtils.
 * `files` are the texts that are there at first, by path. What is written
 * with compression can only be read with it, and the other way round.
 */
export const DATA = "/synthetic";

export function disk(files = {}) {
  const held = new Map();
  const log = { read: [], written: [], removed: [] };
  /** Reasons to fail, by path: a name for reading, for writing or both. */
  const broken = { read: new Set(), write: new Set() };
  let clock = Date.now() - 1000;
  const put = (path, text, packed = false) =>
    held.set(path, { text, packed, time: ++clock });
  for (const [path, text] of Object.entries(files)) put(path, text);

  const fail = (name, path) =>
    Object.assign(new Error(`${name}: ${path}`), { name });
  const inside = (dir) =>
    [...held.keys()].filter((path) => path.startsWith(`${dir}/`));
  const get = (path) => {
    const file = held.get(path);
    if (!file) throw fail("NotFoundError", path);
    if (broken.read.has(path)) throw fail("NotReadableError", path);
    return file;
  };

  const IOUtils = {
    exists: async (path) => held.has(path) || inside(path).length > 0,
    getChildren: async (dir) =>
      inside(dir).filter((path) => !path.slice(dir.length + 1).includes("/")),
    makeDirectory: async () => {},
    stat: async (path) => {
      const { text, time } = get(path);
      return { path, type: "regular", lastModified: time, size: text.length };
    },
    read: async (path) => new Uint8Array(get(path).text.length ? 1 : 0),
    readUTF8: async (path, { decompress = false } = {}) => {
      log.read.push(path);
      const { text, packed } = get(path);
      if (packed !== decompress) throw fail("OperationError", path);
      return text;
    },
    writeUTF8: async (path, text, { compress = false } = {}) => {
      if (broken.write.has(path)) throw fail("NotAllowedError", path);
      log.written.push(path);
      put(path, text, compress);
      return text.length;
    },
    remove: async (path, { ignoreAbsent = false, recursive = false } = {}) => {
      const gone = recursive ? [path, ...inside(path)] : [path];
      if (!ignoreAbsent && !gone.some((one) => held.has(one)))
        throw fail("NotFoundError", path);
      for (const one of gone) if (held.delete(one)) log.removed.push(one);
    },
  };
  const PathUtils = {
    join: (...parts) => parts.join("/"),
    filename: (path) => path.slice(path.lastIndexOf("/") + 1),
  };

  return {
    IOUtils,
    PathUtils,
    held,
    log,
    broken,
    put,
    /** What is saved for a paper, as in `1/ABCD2345`. */
    paper(key) {
      const file = held.get(`${DATA}/refs-cache/${key.replace("/", "-")}.json`);
      return file && JSON.parse(file.text);
    },
    papers: () =>
      inside(`${DATA}/refs-cache`).filter((path) =>
        /\d+-\w+\.json$/.test(path),
      ),
  };
}

/** The one file in which versions up to 1.5 kept all papers. */
export const earlier = (items) => ({
  [`${DATA}/refs-cache.json`]: JSON.stringify({ v: 2, items }),
});
