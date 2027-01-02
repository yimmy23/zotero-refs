import {
  addRelation,
  importPapers,
  removeRelation,
  undoImport,
} from "../core/importer";
import type { Added, BatchResult } from "../core/importer";
import { libraryIndex } from "../core/libmatch";
import { formatReferences } from "../core/refExport";
import { subjectTitle } from "../core/subject";
import {
  collapseText,
  identifiersToURL,
  isChinese,
  isHttpUrl,
} from "../core/text";
import type { RefItem } from "../core/types";
import { beginWork, holdingOf, isWorking, takeStock } from "../model/holdings";
import { isCurrent } from "../model/list";
import type { PaperList } from "../model/list";
import { showInPDF } from "../pdf/locate";
import { resolveDOIByTitle, sources } from "../sources";
import { findInCNKI, isUnverified } from "../sources/cnki";
import { getString } from "../utils/locale";
import {
  captureLibrarySelection,
  clearTimeout,
  setTimeout,
} from "../utils/window";
import { shortcut } from "./menu";
import type { MenuEntry } from "./menu";
import type { Notice, NoticeStack } from "./notices";
import { copyText, nameOf, titleOf } from "./paperText";
import { readingOf, showInZest } from "./zest";

/**
 * Everything that can be done with papers of a list. Each action is the same
 * wherever it is started: a button, a menu, a key, the card.
 */

export interface Place {
  list: PaperList;
  /** Papers are opened and shown in the window and library tab of this. */
  element: HTMLElement;
  notices: NoticeStack;
  /** The window of Zotero it belongs to, where it is shown in another one. */
  main?(): MainWindow;
  /** Is this list still what the user sees here? */
  current(): boolean;
  /** Choose rows and bring them into view. */
  point(refs: RefItem[]): void;
  /** The papers in the order the user sees them. */
  shown?(): readonly RefItem[];
  /** Say on the rows that they were copied. */
  copied(refs: RefItem[]): void;
  /** The number of an entry in the printed list. */
  number?(ref: RefItem): string;
  /** How often the paper in view mentions it, where that is known. */
  mentions?(ref: RefItem): number | undefined;
  /** How many papers of the library cite it, as far as their lists were read. */
  within?(ref: RefItem): number;
  /** Look at what this paper cites and who cites it. */
  follow?(ref: RefItem): void;
  /** Correct a printed citation, where the list allows it. */
  correct?(ref: RefItem): void;
  /** Why the list has this paper, where that isn't obvious. */
  reason?(ref: RefItem): string;
  /**
   * The library item from which the user came to a paper that is not in the
   * library. What is found there is filed where that item is.
   */
  origin?: Zotero.Item;
}

type MainWindow = _ZoteroTypes.MainWindow;

const windowOf = ({ element, main }: Place) =>
  main?.() ?? (element.ownerDocument!.defaultView as unknown as MainWindow);

/** From a window of our own the user is taken to Zotero's. */
const cameFromAfar = (place: Place) => {
  if (place.main) windowOf(place).focus();
};

/** Asked again: an item may have been edited or removed in the meantime. */
const itemOf = ({ list }: Place, ref: RefItem) =>
  libraryIndex.match(ref, list.subject.libraryID);

export function canEdit(libraryID: number): boolean {
  const library = Zotero.Libraries.get(libraryID);
  return !!library && library.editable;
}

/** Actions start from a click or a key: nobody waits for them to end. */
export function run(place: Place, action: Promise<void>) {
  action.catch((error) => {
    ztoolkit.log("[actions] failed", error);
    if (addon.data.alive)
      report(place, "done", {
        kind: "error",
        text: getString("failed-action"),
        closable: true,
      });
  });
}

// ---------- what happened ----------

let tasks = 0;

/** Say it above the list, and where that is out of sight, in a window. */
function report(place: Place, key: string, notice: Notice) {
  const text = place.current()
    ? notice.text
    : getString("notice-elsewhere", {
        args: {
          paper: collapseText(subjectTitle(place.list.subject), 40),
          text: notice.text,
        },
      });
  place.notices.show(key, { ...notice, text });
  if (notice.kind === "busy" || place.notices.inSight()) return;
  new ztoolkit.ProgressWindow("Refs")
    .createLine({ text, type: notice.kind === "error" ? "fail" : "success" })
    .show();
}

const passed = (
  text: string,
  undo?: () => Promise<void>,
  place?: Place,
): Notice => ({
  kind: "done",
  text,
  passing: true,
  action: undo && {
    label: getString("undo"),
    icon: "undo",
    run: () => run(place!, undo()),
  },
});

/** What failed, and why, if that is the captcha of CNKI. */
const failure = (text: string, refs: readonly RefItem[]) =>
  refs.some(isUnverified)
    ? getString("failed-because", {
        args: { text, reason: getString("failed-verification") },
      })
    : text;

/** The name of one paper, or how many there are. */
const about = (refs: readonly RefItem[]) => ({
  args: { count: refs.length, name: refs[0] ? nameOf(refs[0]) : "" },
});

// ---------- look at a paper ----------

/** A paper's page on the web, as far as it is known without asking. */
function pageOf(ref: RefItem, item?: Zotero.Item): string | undefined {
  return [
    ref.url,
    identifiersToURL(ref.identifiers),
    item && String(item.getField("url") || ""),
  ].find((url) => isHttpUrl(url || undefined)) as string | undefined;
}

async function searchPage(ref: RefItem): Promise<string | undefined> {
  const title = ref.title || ref.text || "";
  if (isChinese(title)) {
    const cited = { ...ref, title };
    const found =
      (await findInCNKI(cited)) ??
      (await sources.ncpssd.getInfoByReference!(cited));
    return found?.url;
  }
  const DOI = ref.title && (await resolveDOIByTitle(ref));
  return DOI ? identifiersToURL({ DOI }) : undefined;
}

export async function openPage(place: Place, ref: RefItem) {
  const known = pageOf(ref, holdingOf(ref)?.item);
  if (known) {
    Zotero.launchURL(known);
    return;
  }
  // Only worth a word if it takes a while.
  const wait = setTimeout(
    () =>
      place.notices.show("page", {
        kind: "busy",
        icon: "web",
        text: getString("busy-page"),
      }),
    500,
  );
  let found: string | undefined;
  try {
    found = await searchPage(ref);
  } finally {
    clearTimeout(wait);
    place.notices.hide("page");
  }
  if (found && isHttpUrl(found)) {
    Zotero.launchURL(found);
    return;
  }
  const words = titleOf(ref) ?? ref.text ?? "";
  report(place, "done", {
    kind: "info",
    text: failure(getString("failed-page", about([ref])), [ref]),
    passing: true,
    action: {
      label: getString("search-scholar"),
      icon: "web",
      run: () =>
        Zotero.launchURL(
          `https://scholar.google.com/scholar?q=${encodeURIComponent(words)}`,
        ),
    },
  });
}

/** Its PDF if it is in the library and has one, else its page on the web. */
export async function openPaper(place: Place, ref: RefItem) {
  const pane = windowOf(place).ZoteroPane as any;
  const item = await itemOf(place, ref);
  const file = item && (await item.getBestAttachment());
  if (file) {
    await pane.viewAttachment(file.id);
    cameFromAfar(place);
  } else if (item && !pageOf(ref, item)) await revealPaper(place, ref);
  else await openPage(place, ref);
}

/** The PDF of the paper in view itself. */
export async function openOwnPDF(place: Place) {
  const file = await place.list.subject.item?.getBestAttachment();
  if (!file) return;
  await (windowOf(place).ZoteroPane as any).viewAttachment(file.id);
  cameFromAfar(place);
}

export async function revealPaper(place: Place, ref: RefItem) {
  const select = captureLibrarySelection(
    windowOf(place).document,
    place.main ? undefined : place.element,
  );
  const item = await itemOf(place, ref);
  if (!item) return;
  await select(item.id);
  cameFromAfar(place);
}

/** Can the PDF be opened at this entry? */
export const isLocated = ({ list }: Place, ref: RefItem) =>
  !!list.subject.item && ref.page !== undefined && ref.y !== undefined;

/** Go to where the PDF prints this entry. */
export async function findEntry(place: Place, ref: RefItem) {
  const { item } = place.list.subject;
  const { page: pageIndex, x = 0, y } = ref;
  if (!item || pageIndex === undefined || y === undefined) return;
  // The parser keeps where the first line starts, on its base line.
  await showInPDF(item, { pageIndex, rects: [[x, y - 3, x + 220, y + 9]] });
}

export function copyPapers(place: Place, refs: RefItem[]) {
  if (!refs.length) return;
  const text =
    refs.length === 1
      ? copyText(refs[0])
      : formatReferences(refs, "text", place.number);
  copyWords(text);
  place.copied(refs);
}

export function copyWords(text: string) {
  new ztoolkit.Clipboard().addText(text, "text/unicode").copy();
}

// ---------- the library ----------

/** From here on it is easier to stop than to undo, so ask first. */
const MANY = 5;

/** Can this still be added to the library, or linked to the paper in view? */
function isLoose({ list }: Place, ref: RefItem): boolean {
  const holding = holdingOf(ref);
  return !holding?.item || (!!list.subject.item && !holding.linked);
}

export const looseOf = (place: Place, refs: readonly RefItem[]) =>
  refs.filter((ref) => isLoose(place, ref));

function confirmMany(
  place: Place,
  refs: readonly RefItem[],
  collections: number[],
): boolean {
  const prompt = Services.prompt as any;
  const { args } = about(refs);
  const retracted = refs.filter((ref) => ref.retracted).length;
  const into = Zotero.Collections.get(collections[0]);
  const text = [
    getString(place.list.subject.item ? "confirm-add-linked" : "confirm-add", {
      args: {
        collections: collections.length,
        collection: (into && into.name) || "",
      },
    }),
    getString("confirm-add-files"),
    retracted &&
      getString("confirm-add-retracted", { args: { count: retracted } }),
  ];
  return (
    prompt.confirmEx(
      windowOf(place),
      getString("confirm-add-title", { args }),
      text.filter(Boolean).join("\n"),
      prompt.BUTTON_POS_0 * prompt.BUTTON_TITLE_IS_STRING +
        prompt.BUTTON_POS_1 * prompt.BUTTON_TITLE_CANCEL,
      getString("confirm-add-yes", { args }),
      null,
      null,
      null,
      {},
    ) === 0
  );
}

const confirmRetracted = (place: Place) =>
  Services.prompt.confirm(
    windowOf(place) as any,
    getString("retracted-badge"),
    getString("retracted-import-confirm"),
  );

/** Lists that are being added as a whole. */
const adding = new WeakSet<PaperList>();
export const isAdding = (list: PaperList) => adding.has(list);

/**
 * Add papers to the library and link them to the paper in view. What is
 * there already is only linked. `all` asks first, however few there are.
 */
export async function addPapers(
  place: Place,
  wanted: readonly RefItem[],
  {
    collections,
    all = false,
    again,
  }: { collections?: number[]; all?: boolean; again?: boolean } = {},
) {
  const { list } = place;
  const { item: host, libraryID } = list.subject;
  const refs = wanted.filter((ref) => !isWorking(ref));
  const many = refs.length > 1;
  if (!refs.length || (many && adding.has(list))) return;
  const filing =
    collections ?? (host ? undefined : place.origin?.getCollections());
  const agreed =
    all || refs.length > MANY
      ? confirmMany(place, refs, filing ?? host?.getCollections() ?? [])
      : !refs.some((ref) => ref.retracted) || confirmRetracted(place);
  // The question let everything else go on, too.
  if (!agreed || !isCurrent(list)) return;

  const key = many ? `task-${++tasks}` : "done";
  let stopped = false;
  let done = 0;
  let finish: (() => Promise<void>) | undefined;
  const show = () => {
    if (!many) return;
    report(place, key, {
      kind: "busy",
      text: getString(stopped ? "busy-stopping" : "busy-adding", {
        args: { done, total: refs.length },
      }),
      progress: done / refs.length,
      action: stopped
        ? undefined
        : {
            label: getString("stop"),
            run: () => {
              stopped = true;
              show();
            },
          },
    });
  };
  if (many) adding.add(list);
  else place.notices.hide(key);
  let result: BatchResult;
  try {
    result = await importPapers({ libraryID, host }, refs, {
      collections: filing,
      retractionAccepted: true,
      again,
      onProgress: (count) => {
        void finish?.();
        finish = refs[count] && beginWork(list, refs[count]);
        done = count;
        show();
      },
      shouldStop: () => stopped || !addon.data.alive,
      canFinish: () => addon.data.alive && isCurrent(list),
    });
  } finally {
    await finish?.();
    adding.delete(list);
  }
  if (!addon.data.alive) return;
  await takeStock(list);
  reportAdded(place, key, result, filing);
}

function reportAdded(
  place: Place,
  key: string,
  { added, failed, left }: BatchResult,
  collections?: number[],
) {
  const { item: host, libraryID } = place.list.subject;
  const undo = async () => {
    report(place, key, {
      kind: "busy",
      icon: "undo",
      text: getString("busy-undo"),
    });
    try {
      await undoImport({ libraryID, host }, added);
    } finally {
      place.notices.hide(key);
      await takeStock(place.list);
    }
  };
  if (left.length)
    return report(place, key, {
      ...passed(
        getString("done-stopped", {
          args: { added: added.length, left: left.length },
        }),
        added.length ? undo : undefined,
        place,
      ),
      kind: "info",
      passing: false,
      closable: true,
    });
  if (failed.length)
    return report(place, key, {
      kind: added.length ? "info" : "error",
      text: failure(
        added.length
          ? getString("done-partly", {
              args: { added: added.length, failed: failed.length },
            })
          : getString("failed-add", about(failed)),
        failed,
      ),
      closable: true,
      action:
        failed.length > 1
          ? place.current()
            ? {
                label: getString("show-failed", about(failed)),
                run: () => place.point(failed),
              }
            : undefined
          : {
              label: getString("retry"),
              icon: "refresh",
              run: () =>
                run(
                  place,
                  addPapers(place, failed, { collections, again: true }),
                ),
            },
    });
  report(place, key, {
    ...passed(
      getString(outcome(added, !!host), about(added.map(({ ref }) => ref))),
      undo,
      place,
    ),
    // Many papers are worth a second look, and time for it.
    ...(added.length > MANY && { passing: false, closable: true }),
  });
}

function outcome(added: readonly Added[], linked: boolean) {
  if (!linked) return "done-added";
  return added.some(({ created, filed }) => created || filed.length)
    ? "done-added-linked"
    : "done-linked";
}

/** Take the link away. The items stay in the library. */
export async function unlinkPapers(place: Place, wanted: readonly RefItem[]) {
  const { list } = place;
  const host = list.subject.item;
  if (!host) return;
  const pairs: { ref: RefItem; item: Zotero.Item }[] = [];
  for (const ref of wanted) {
    const item = !isWorking(ref) && (await itemOf(place, ref));
    if (item && isCurrent(list)) pairs.push({ ref, item });
  }
  if (!pairs.length) return;
  const each = async (change: typeof addRelation) => {
    for (const { ref, item } of pairs) {
      const finish = beginWork(list, ref);
      try {
        await change(host, item);
      } finally {
        await finish();
      }
    }
    await takeStock(list);
  };
  await each(removeRelation);
  report(
    place,
    "done",
    passed(
      getString("done-unlinked", about(pairs.map(({ ref }) => ref))),
      async () => {
        place.notices.hide("done");
        await each(addRelation);
      },
      place,
    ),
  );
}

/** The button at the end of a row does whatever is next for the paper. */
export async function nextStep(place: Place, ref: RefItem) {
  const item = holdingOf(ref)?.item;
  if (isLoose(place, ref)) await addPapers(place, [ref]);
  // The mark is its reading status, and that is kept by Zest.
  else if (!item || !readingOf(item) || !(await showInZest(item.id, "reading")))
    await revealPaper(place, ref);
}

// ---------- the menu ----------

function collectionLines(
  collections: Zotero.Collection[],
  pick: (id: number) => void,
): MenuEntry[] {
  return [...collections]
    .sort((a, b) =>
      a.name.localeCompare(b.name, Zotero.locale, { numeric: true }),
    )
    .map((collection) => {
      const line: MenuEntry = {
        label: collection.name,
        icon: "folder",
        run: () => pick(collection.id),
      };
      const inner = collection.getChildCollections(false);
      // The collection itself is the first line of its own submenu.
      return inner.length
        ? {
            label: collection.name,
            icon: "folder",
            lines: () => [line, null, ...collectionLines(inner, pick)],
          }
        : line;
    });
}

export const hasPDF = (item: Zotero.Item) =>
  item
    .getAttachments()
    .some((id) => (Zotero.Items.get(id) || undefined)?.isPDFAttachment());

const enter = () => (Zotero.isMac ? "↩" : "Enter");

/** The same menu wherever a paper is shown. */
export function paperMenu(place: Place, refs: RefItem[]): MenuEntry[] {
  const { list, follow, correct } = place;
  const { item: host, libraryID } = list.subject;
  const go = (action: () => Promise<void>) => () => run(place, action());
  const one = refs.length === 1 ? refs[0] : undefined;
  const item = one && holdingOf(one)?.item;
  const loose = looseOf(place, refs);
  const linked = refs.filter((ref) => holdingOf(ref)?.linked);
  const editable = canEdit(libraryID);
  const pdf = !!item && hasPDF(item);
  const own: MenuEntry[] = [];
  if (one && pdf)
    own.push({
      label: getString("do-open-pdf"),
      icon: "book",
      key: enter(),
      run: go(() => openPaper(place, one)),
    });
  if (one && item)
    own.push({
      label: getString("do-reveal"),
      icon: "reveal",
      run: go(() => revealPaper(place, one)),
    });
  if (loose.length && editable) {
    own.push({
      label: item
        ? getString("row-link")
        : getString(host ? "do-add-linked" : "do-add", about(loose)),
      icon: item ? "link" : "plus",
      run: go(() => addPapers(place, loose)),
    });
    const collections = Zotero.Collections.getByLibrary(libraryID);
    if (!item && collections.length)
      own.push({
        label: getString("do-collection"),
        icon: "folder",
        lines: () =>
          collectionLines(collections, (id) =>
            run(place, addPapers(place, loose, { collections: [id] })),
          ),
      });
  }
  if (linked.length && host && editable)
    own.push({
      label: getString("do-unlink", about(linked)),
      icon: "link",
      run: go(() => unlinkPapers(place, linked)),
    });
  const look: MenuEntry[] = one
    ? [
        follow && {
          label: getString("do-follow"),
          icon: "next" as const,
          run: () => follow(one),
        },
        isLocated(place, one) && {
          label: getString("do-find-entry", {
            args: { number: place.number?.(one) ?? "" },
          }),
          icon: "page" as const,
          run: go(() => findEntry(place, one)),
        },
        {
          label: getString("do-open-page"),
          icon: "web" as const,
          key: pdf ? undefined : enter(),
          run: go(() => openPage(place, one)),
        },
      ].filter((line) => !!line)
    : [];
  const text: MenuEntry[] = [
    {
      label: getString("do-copy", about(refs)),
      icon: "copy",
      key: shortcut("C"),
      run: () => copyPapers(place, refs),
    },
  ];
  if (one && correct)
    text.push({
      label: getString("do-correct"),
      icon: "edit",
      key: "F2",
      run: () => correct(one),
    });
  return [own, look, text]
    .filter((group) => group.length)
    .flatMap((group, index) => (index ? [null, ...group] : group));
}
