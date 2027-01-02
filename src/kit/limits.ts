/**
 * How often a service may be asked, by both plugins together. Crossref and
 * the others count by address, so two plugins that each keep to the limit
 * break it between them.
 *
 * The record is a text on `Zotero`, never an object: what a plugin made is
 * dead once it is switched off, and the other one would trip over it. A
 * request signs in and signs out; one that never does, because its plugin was
 * switched off on the way, is forgotten after a while.
 */
const RECORD = "__sharedRequestLimits";
/** longer than any request may take */
const FORGOTTEN = 45_000;

interface HostRecord {
  /** requests under way: who, and until when that is believed */
  active: Array<[id: string, until: number]>;
  /** when the next one of each kind may start */
  next: Record<string, number>;
  /** the service asked for peace until then */
  quiet: number;
}

export interface Limit {
  /** what is counted together: all of a host, or the lists of one */
  host: string;
  atOnce: number;
  /** ms from the start of one request of this kind to the next */
  every: number;
  kind: string;
}

const LIMITS: Record<string, [atOnce: number, every: number]> = {
  "api.semanticscholar.org": [2, 0],
  // ten a second are allowed
  "api.openalex.org": [4, 105],
  "export.arxiv.org": [1, 3_000],
  "eutils.ncbi.nlm.nih.gov": [3, 350],
  "kns.cnki.net": [1, 0],
  "chn.oversea.cnki.net": [1, 0],
  // A library that wants no bulk reading: never more than one a second.
  "www.ncpssd.cn": [1, 1_000],
};

/**
 * What this address allows. Crossref allows more to who leaves an e-mail.
 * `keyed`: the request has a key of its own.
 */
export function limitOf(url: string, keyed = false): Limit {
  let host = "";
  let path = "";
  try {
    ({ host, pathname: path } = new URL(url));
  } catch {
    // Not an address; it gets the common limit.
  }
  if (host === "api.crossref.org") {
    const known = /[?&]mailto=[^&]/.test(url);
    const list = !/^\/works\/./.test(path);
    return {
      host,
      atOnce: known ? 3 : 1,
      every: list ? (known ? 334 : 1_000) : 0,
      kind: list ? "list" : "one",
    };
  }
  const [atOnce, every] = LIMITS[host] ?? [4, 0];
  // Lists use up a daily allowance there: one for each key, and one for all of
  // a network without a key. Single records are free. Once an allowance is
  // gone, only its lists wait for the next day. The name of the host alone is
  // not used: up to 2.1.0 both plugins note a refused list for all of it.
  if (host === "api.openalex.org") {
    const list = /^\/[a-z-]+$/.test(path);
    host += !list ? "/records" : keyed ? "/lists with key" : "/lists";
  }
  return { host, atOnce, every, kind: "" };
}

const shared = () => Zotero as unknown as Record<string, unknown>;

function read(): Record<string, HostRecord> {
  try {
    const found = JSON.parse(String(shared()[RECORD] || "{}"));
    return found && typeof found === "object" ? found : {};
  } catch {
    return {};
  }
}

function recordOf(all: Record<string, HostRecord>, host: string): HostRecord {
  const now = Date.now();
  const { active, next, quiet } = all[host] ?? {};
  return (all[host] = {
    active: (Array.isArray(active) ? active : []).filter(
      (each) => Array.isArray(each) && each[1] > now,
    ),
    next: next && typeof next === "object" ? next : {},
    quiet: Number(quiet) || 0,
  });
}

function change<T>(host: string, task: (record: HostRecord) => T): T {
  const all = read();
  const answer = task(recordOf(all, host));
  shared()[RECORD] = JSON.stringify(all);
  return answer;
}

let count = 0;
const mine = Math.random().toString(36).slice(2, 8);

/**
 * Start a request now, or say how many ms to wait before trying again. Who
 * starts one has to call `leave` when it has ended.
 */
export function enter({
  host,
  atOnce,
  every,
  kind,
}: Limit): { leave: () => void; wait?: undefined } | { wait: number } {
  return change(host, (record) => {
    const now = Date.now();
    const pause = Math.max(record.quiet, record.next[kind] ?? 0) - now;
    if (pause > 0) return { wait: Math.min(pause, 60_000) };
    // Nobody tells the other plugin when a place is free.
    if (record.active.length >= atOnce) return { wait: 60 };
    const id = `${mine}${++count}`;
    record.active.push([id, now + FORGOTTEN]);
    if (every) record.next[kind] = now + every;
    return {
      leave: () =>
        change(host, (later) => {
          later.active = later.active.filter(([who]) => who !== id);
        }),
    };
  });
}

/** The service said that it has had enough for now. */
export function keepQuiet(host: string, until: number) {
  change(host, (record) => {
    record.quiet = Math.max(record.quiet, until);
  });
}

/** Until when, in ms since 1970; 0 when it can be asked. */
export function quietUntil(host: string): number {
  const quiet = recordOf(read(), host).quiet;
  return quiet > Date.now() ? quiet : 0;
}
