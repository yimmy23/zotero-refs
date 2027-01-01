import type { RefItem } from "../core/types";

/** "printed" is the order of the list itself, whatever that comes from. */
export type Order = "printed" | "mentioned" | "cited" | "newest";
export type Only = "all" | "absent" | "held";

export interface Arrangement {
  order: Order;
  only: Only;
  words: string;
}

export const PLAIN: Arrangement = { order: "printed", only: "all", words: "" };

/** What the list itself doesn't say about a paper. */
export interface Knowledge {
  /** Undefined until the library has been asked. */
  held(ref: RefItem): boolean | undefined;
  /** How often the paper in view cites it. */
  mentions(ref: RefItem): number | undefined;
  /** Everything a search may find it by. */
  text(ref: RefItem): string;
}

/** Every word has to occur, in any order. */
export function matcher(words: string): (text: string) => boolean {
  const wanted = words
    .toLowerCase()
    .split(/[\s,，]+/)
    .filter(Boolean);
  return (text) => {
    if (!wanted.length) return true;
    const found = text.toLowerCase();
    return wanted.every((word) => found.includes(word));
  };
}

function published({ publishDate, year }: RefItem): number | undefined {
  const [, y, month = "0", day = "0"] =
    String(publishDate || year || "").match(
      /(\d{4})(?:-(\d{1,2}))?(?:-(\d{1,2}))?/,
    ) ?? [];
  return y ? Number(y) * 10_000 + Number(month) * 100 + Number(day) : undefined;
}

/**
 * Sort and narrow what is on screen. The list itself is never touched: its
 * order is what the PDF prints. What nobody knows goes last instead of
 * passing for a zero, and equals keep their order.
 */
export function arrange(
  refs: readonly RefItem[],
  { order, only, words }: Arrangement,
  { held, mentions, text }: Knowledge,
): RefItem[] {
  // To gather the words of every paper takes time: only when it matters.
  const matches = words.trim() ? matcher(words) : undefined;
  const shown = refs.filter(
    (ref) =>
      (only === "all" || held(ref) === (only === "held")) &&
      (!matches || matches(text(ref))),
  );
  if (order === "printed") return shown;
  const value = {
    mentioned: mentions,
    cited: ({ citationCount }: RefItem) => citationCount,
    newest: published,
  }[order];
  return shown
    .map((ref) => ({ ref, value: value(ref) ?? -1 }))
    .sort((a, b) => b.value - a.value)
    .map(({ ref }) => ref);
}
