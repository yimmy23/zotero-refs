import { authorFamilyName } from "../core/authorNames";
import { citationOf, cleanText, collapseText, htmlToText } from "../core/text";
import type { RefItem } from "../core/types";
import { getString } from "../utils/locale";
import { formatCitationText } from "./citationText";

/** How a paper is called in rows, notices, searches and on the clipboard. */

/** Undefined where only the printed citation is known. */
export function titleOf(ref: RefItem): string | undefined {
  return ref.title && ref.title !== ref.text
    ? htmlToText(ref.title) || undefined
    : undefined;
}

/** A citation without the number that the PDF prints in front of it. */
const unnumbered = (text: string) =>
  // Never "10.1109/…", which has no space after the dot.
  text.replace(/^\s*(?:\[\d+\]|\d{1,3}[.)])\s+/, "");

export const printedOf = (ref: RefItem) =>
  formatCitationText(unnumbered(cleanText(citationOf(ref))));

/** "Reck 2016", as far as that is known. */
export const authorYear = ({ authors, year }: RefItem) =>
  [authorFamilyName(authors?.[0]), year].filter(Boolean).join(" ");

/** Short enough for a sentence. */
export function nameOf(ref: RefItem): string {
  return ref.year && ref.authors?.[0]
    ? authorYear(ref)
    : collapseText(titleOf(ref) ?? printedOf(ref));
}

export const citedText = ({ citationCount: count }: RefItem) =>
  count === undefined ? "" : getString("row-cited", { args: { count } });

/** Its place in the printed list, where that is known. */
export function numberOf(ref: RefItem, index: number): string {
  // OpenAlex and Semantic Scholar list what a paper cites in any order.
  const printed =
    ref.page !== undefined ||
    !/^(?:openalex|semanticscholar)$/.test(ref.source ?? "");
  return printed && !isOnlineOnly(ref) ? String(ref.number || index + 1) : "";
}

/** In the online list, but not among the entries read from the PDF. */
export function isOnlineOnly(ref: RefItem): boolean {
  return !!ref.tags?.some(
    (tag) => typeof tag === "object" && tag.text === "API",
  );
}

/** Everything a search in a list may find a paper by. */
export function searchText(ref: RefItem, number: string): string {
  return [
    number,
    ref.text,
    titleOf(ref),
    printedOf(ref),
    ...(ref.authors ?? []),
    ref.year,
    ref.primaryVenue,
    ...Object.values(ref.identifiers),
    ref.retracted && getString("retracted-badge"),
  ]
    .filter(Boolean)
    .join(" ");
}

/** What goes to the clipboard for one paper: its identifier, then its citation. */
export function copyText(ref: RefItem): string {
  const id = Object.entries(ref.identifiers).find(([, value]) => value);
  return [id?.join(": "), unnumbered(citationOf(ref))]
    .filter(Boolean)
    .join("\n");
}
