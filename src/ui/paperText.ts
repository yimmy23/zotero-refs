import { authorFamilyName } from "../core/authorNames";
import {
  citationOf,
  cleanText,
  collapseText,
  htmlToText,
  unnumbered,
} from "../core/text";
import { libraryIndex } from "../core/libmatch";
import { SOURCE_NAME } from "../core/types";
import type { RefItem } from "../core/types";
import { holdingOf } from "../model/holdings";
import { getString } from "../utils/locale";
import { formatCitationText } from "./citationText";

/** How a paper is called in rows, notices, searches and on the clipboard. */

export const sourceName = (source: string) => SOURCE_NAME[source] || source;

/** Undefined where only the printed citation is known. */
export function titleOf(ref: RefItem): string | undefined {
  return ref.title && ref.title !== ref.text
    ? htmlToText(ref.title) || undefined
    : undefined;
}

/** The citation as it was read, to be corrected. */
export const rawOf = (ref: RefItem) => unnumbered(cleanText(citationOf(ref)));

export const printedOf = (ref: RefItem) => formatCitationText(rawOf(ref));

/** "Reck 2016", as far as that is known. */
export const authorYear = ({ authors, year }: RefItem) =>
  [authorFamilyName(authors?.[0]), year].filter(Boolean).join(" ");

/**
 * As short as it is known: the item, the journal itself, another item.
 * `known` is what the sources say about the paper.
 */
export function journalOf(ref: RefItem, known = ref): string {
  const { primaryVenue = "", venueShort } = known;
  const own = holdingOf(ref)?.item?.getField("journalAbbreviation");
  return (
    String(own || "") ||
    venueShort ||
    libraryIndex.abbreviationOf(primaryVenue) ||
    primaryVenue
  );
}

/** Short enough for a sentence. */
export function nameOf(ref: RefItem): string {
  return ref.year && ref.authors?.[0]
    ? authorYear(ref)
    : collapseText(titleOf(ref) ?? printedOf(ref));
}

export const citedText = ({
  citationCount: count,
}: Pick<RefItem, "citationCount">) =>
  count === undefined ? "" : getString("row-cited", { args: { count } });

/** Its place in the printed list, where that is known. */
export function numberOf(ref: RefItem, index: number): string {
  // OpenAlex and Semantic Scholar list what a paper cites in any order.
  const printed =
    ref.page !== undefined ||
    !/^(?:openalex|semanticscholar)$/.test(ref.source ?? "");
  return printed && !ref.onlineOnly ? String(ref.number || index + 1) : "";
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
    ref.venueShort,
    ...Object.values(ref.identifiers),
    ref.retracted && getString("retracted-badge"),
  ]
    .filter(Boolean)
    .join(" ");
}

/** The identifiers that can be used in most places come first. */
const BEST = ["DOI", "PMID", "arXiv", "CNKI"];

/** What goes to the clipboard for one paper: its identifier, then its citation. */
export function copyText(ref: RefItem): string {
  const { identifiers } = ref;
  const name = [...BEST, ...Object.keys(identifiers)].find(
    (one) => identifiers[one],
  );
  return [name && `${name}: ${identifiers[name]}`, unnumbered(citationOf(ref))]
    .filter(Boolean)
    .join("\n");
}
