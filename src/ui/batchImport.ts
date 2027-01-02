import { getString } from "../utils/locale";
import { setTimeout } from "../utils/window";
import { importAll } from "../core/importer";
import { collapseText } from "../core/text";
import type { RefItem } from "../core/types";
import { itemStateKey } from "../core/storage";
import { isUnverified } from "../sources/cnki";

/** Width of a title that fits one line of the window, in Latin letters. */
const TITLE_WIDTH = 26;

/** Failed entries named in the result; the rest are only counted. */
const MAX_FAILURES = 5;

/**
 * Batch import with the two safeguards a mis-click needs: an explicit
 * confirmation (count + "attachments per your settings"), and a way to
 * stop midway — clicking the progress window ends the batch after the
 * entry in progress; the remaining references are left untouched.
 */
export async function runBatchImport(
  hostItem: Zotero.Item,
  targets: RefItem[],
  title: string,
  collections?: number[],
): Promise<{ ok: number; fail: number; stopped: number } | null> {
  if (!targets.length) return null;
  // Capture before the confirmation dialog, which can dispatch application
  // events while open. An edited host must not start an obsolete batch.
  const identity = itemStateKey(hostItem);
  const confirmed = Services.prompt.confirm(
    Zotero.getMainWindow() as any,
    title,
    getString("import-confirm", { args: { count: targets.length } }),
  );
  if (!confirmed) return null;

  let cancelled = false;
  const progress = showProgress(title, `0/${targets.length}`, () => {
    cancelled = true;
  });
  const failures: string[] = [];
  let result;
  try {
    result = await importAll(
      hostItem,
      targets,
      collections,
      (done, total, msg, failed) => {
        if (failed) failures.push(failed);
        progress.update(
          `${done}/${total} ${oneLine(msg)}`,
          (done / total) * 100,
        );
      },
      () => cancelled || !addon.data.alive,
      () => addon.data.alive && itemStateKey(hostItem) === identity,
    );
  } finally {
    progress.close();
  }
  if (addon.data.alive)
    showResult(
      title,
      result,
      failures,
      targets.some((ref) => !ref.libItemID && isUnverified(ref)),
    );
  return result;
}

/**
 * The window is sized for one line per entry; a longer title would push the
 * hint on how to stop out of it.
 */
function oneLine(text: string) {
  let width = 0;
  let out = "";
  for (const char of text) {
    // CJK and full-width characters are twice as wide.
    width += char >= "\u2e80" ? 2 : 1;
    if (width > TITLE_WIDTH) return `${out.trimEnd()}…`;
    out += char;
  }
  return out;
}

/**
 * The batch's progress window. Only a click on it stops the import: any
 * plugin can close every progress window at once, so a window that closes
 * without a click is simply opened again.
 */
function showProgress(title: string, text: string, onStop: () => void) {
  let percent = 0;
  let ended = false;
  let finished = false;
  let popup: any;
  let stopping: any;
  /** The click closed the window, but the current entry can take seconds. */
  const showStopping = () => {
    if (finished || !addon.data.alive) return;
    stopping = new ztoolkit.ProgressWindow(title, {
      closeTime: -1,
      ongoing: true,
    })
      .createLine({ text: getString("import-stopping"), type: "stopped" })
      .show();
  };
  const open = (first: boolean) => {
    const opened = new ztoolkit.ProgressWindow(title, {
      closeTime: -1,
      closeOnClick: true,
      closeOtherProgressWindows: first,
      ongoing: true,
    })
      .createLine({ text, type: "default", progress: percent })
      .show() as any;
    popup = opened;
    const inner = opened.win;
    const close = inner.close;
    let watched = true;
    const stop = () => {
      if (ended) return;
      ended = true;
      onStop();
    };
    inner.close = () => {
      close.call(inner);
      if (ended || popup !== opened) return;
      // Without access to the window its close is the only stop signal.
      if (!watched) return stop();
      setTimeout(() => {
        if (ended || popup !== opened || !addon.data.alive) return;
        const main = Zotero.getMainWindow();
        if (!main || main.closed) stop();
        else open(false);
      }, 0);
    };
    // The window's document exists only once it has loaded.
    const watch = (attempts: number) => {
      if (ended || popup !== opened) return;
      const dialog = opened.lines?.[0]?._hbox?.ownerDocument?.defaultView;
      // Capture runs before Zotero's own click handler closes the window.
      if (dialog)
        dialog.addEventListener(
          "mouseup",
          () => {
            if (ended) return;
            stop();
            setTimeout(showStopping, 0);
          },
          true,
        );
      else if (attempts) setTimeout(() => watch(attempts - 1), 50);
      else watched = false;
    };
    watch(100);
    try {
      inner.addDescription?.(getString("import-cancel-hint"));
    } catch {
      // description is cosmetic
    }
  };
  open(true);
  return {
    update(line: string, value: number) {
      text = line;
      percent = value;
      if (!ended) popup.changeLine({ text, progress: percent });
    },
    close() {
      finished = true;
      stopping?.close();
      if (ended) return;
      ended = true;
      popup.close();
    },
  };
}

function showResult(
  title: string,
  result: { ok: number; fail: number; stopped: number },
  failures: string[],
  unverified: boolean,
) {
  const { ok, fail, stopped } = result;
  // A list of failures is worth reading: it stays until it is clicked.
  const popup = new ztoolkit.ProgressWindow(title, {
    closeTime: fail ? -1 : 5000,
    ongoing: !!fail,
  }).createLine({
    text: stopped
      ? getString("import-cancelled", { args: { ok, left: stopped } })
      : getString("import-finished", { args: { ok } }),
    type: ok && !stopped ? "success" : "stopped",
  });
  if (fail) {
    popup.createLine({
      text: getString("import-failed", { args: { count: fail } }),
      type: "fail",
    });
    if (unverified)
      popup.createLine({
        text: getString("failed-verification"),
        type: "fail",
      });
    for (const label of failures.slice(0, MAX_FAILURES))
      popup.createLine({ text: collapseText(label, 60), type: "fail" });
    if (fail > MAX_FAILURES)
      popup.createLine({
        text: getString("import-failed-more", {
          args: { count: fail - MAX_FAILURES },
        }),
        type: "fail",
      });
  }
  popup.show();
}
