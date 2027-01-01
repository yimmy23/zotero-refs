import type { RefItem } from "../core/types";
import { findReaderForItem } from "./references";
import type { ReferenceList } from "./references";
import { isCurrent, tell } from "./list";

/**
 * How often a paper mentions each entry of its list. Zotero finds that out
 * itself when it turns a PDF into structured text, and keeps the result next
 * to the file. This is an internal part of Zotero (`Zotero.SDT`): whatever is
 * missing or looks different only means that there are no numbers.
 */
interface TextNode {
  text?: string;
  content?: TextNode[];
  /** The places in the text that lead to this entry. */
  backRefs?: unknown[];
}

interface StructuredText {
  getReader?(itemID: number): Promise<{
    getTopLevelBlockCount(): number;
    getBlocks(from: number, to: number): Promise<TextNode[]>;
  } | null>;
}

const counts = new WeakMap<RefItem, number>();
const asked = new WeakMap<readonly RefItem[], true>();

/** Undefined where nobody knows, never 0. */
export const mentionsOf = (ref: RefItem) => counts.get(ref);

const structured = () => (Zotero as { SDT?: StructuredText }).SDT;

/** The structured text is there already, or Zotero needs it anyway. */
async function isAtHand(file: Zotero.Item, item: Zotero.Item) {
  if (findReaderForItem(item)) return true;
  const { path } = Zotero.Attachments.getStorageDirectory(file);
  return IOUtils.exists(PathUtils.join(path, ".zotero-sdt-cache"));
}

const plain = (text: string) =>
  text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "")
    .replace(/^\d{1,4}(?=\p{L})/u, "");

/** As much of an entry as is compared, and as little as can be told apart. */
const LONG = 60;
const SHORT = 20;

const wordsOf = (node: TextNode): string =>
  (node.text ?? "") + (node.content ?? []).map(wordsOf).join("");

function entriesIn(blocks: TextNode[], found: Array<[string, number]> = []) {
  for (const block of blocks) {
    if (Array.isArray(block.backRefs) && block.backRefs.length) {
      const text = plain(wordsOf(block)).slice(0, LONG);
      if (text.length >= SHORT) found.push([text, block.backRefs.length]);
    } else if (Array.isArray(block.content)) entriesIn(block.content, found);
  }
  return found;
}

/** Look the numbers up once for each list that was read. */
export async function countMentions(list: ReferenceList) {
  const { refs, subject } = list;
  const { item } = subject;
  const sdt = structured();
  if (!item || !sdt?.getReader || asked.has(refs) || list.provisional) return;
  if (!refs.some((ref) => ref.page !== undefined)) return;
  asked.set(refs, true);
  try {
    const file = (await item.getBestAttachments()).find((one) =>
      one.isPDFAttachment(),
    );
    if (!file || !(await isAtHand(file, item))) {
      asked.delete(refs);
      return;
    }
    const text = await sdt.getReader(file.id);
    if (!text || !isCurrent(list)) return;
    const blocks = await text.getBlocks(0, text.getTopLevelBlockCount() - 1);
    const starts = new Map<string, [string, number] | undefined>();
    for (const entry of entriesIn(blocks)) {
      const start = entry[0].slice(0, SHORT);
      // Two entries that begin alike can't be told apart for certain.
      starts.set(start, starts.has(start) ? undefined : entry);
    }
    let learned = false;
    for (const ref of refs) {
      if (ref.page === undefined || !ref.text) continue;
      const own = plain(ref.text).slice(0, LONG);
      const [entry, count] = starts.get(own.slice(0, SHORT)) ?? [];
      if (!entry || !(own.startsWith(entry) || entry.startsWith(own))) continue;
      counts.set(ref, count!);
      learned = true;
    }
    if (learned && isCurrent(list)) tell(list, "facts");
  } catch (error) {
    ztoolkit.log("[mentions] not known", error);
  }
}
