export { getWin, getDoc, setTimeout, clearTimeout, setInterval, clearInterval };

/** The active Zotero main window. */
function getWin(): _ZoteroTypes.MainWindow {
  return Zotero.getMainWindow();
}

function getDoc(): Document {
  return getWin().document;
}

/*
 * The plugin sandbox has no timers of its own. Gecko's timer module keeps
 * shared requests and delayed work alive when an individual window closes.
 */
type TimerHost = Pick<
  Window,
  "setTimeout" | "clearTimeout" | "setInterval" | "clearInterval"
>;
const nativeTimers: TimerHost | undefined =
  typeof Zotero !== "undefined" && Zotero.platformMajorVersion >= 153
    ? (ChromeUtils.importESModule(
        "resource://gre/modules/Timer.sys.mjs",
      ) as TimerHost)
    : undefined;
const timers = new Map<
  number,
  { host: TimerHost; id: number; repeating: boolean }
>();
let timerSeq = 0;

function schedule(fn: () => void, ms: number, repeating: boolean): number {
  const handle = ++timerSeq;
  const host = nativeTimers ?? (getWin() as unknown as Window);
  const cb = () => {
    if (!repeating) timers.delete(handle);
    fn();
  };
  const id = repeating ? host.setInterval(cb, ms) : host.setTimeout(cb, ms);
  timers.set(handle, { host, id, repeating });
  return handle;
}

function cancel(handle: number | undefined) {
  if (handle === undefined) return;
  const entry = timers.get(handle);
  timers.delete(handle);
  if (!entry) return;
  const { host, id, repeating } = entry;
  if (
    !nativeTimers &&
    (Components.utils.isDeadWrapper(host) || (host as Window).closed)
  )
    return;
  if (repeating) host.clearInterval(id);
  else host.clearTimeout(id);
}

function setTimeout(fn: () => void, ms = 0): number {
  return schedule(fn, ms, false);
}
function clearTimeout(id?: number) {
  cancel(id);
}
function setInterval(fn: () => void, ms: number): number {
  return schedule(fn, ms, true);
}
function clearInterval(id?: number) {
  cancel(id);
}

export function cancelAllTimers() {
  for (const id of timers.keys()) cancel(id);
}
