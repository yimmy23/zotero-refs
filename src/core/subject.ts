import { itemStateKey } from "./storage";
import { hostIdentifiers, identifierKey, normalizeTitle } from "./text";
import type { Identifiers, RefItem } from "./types";

/**
 * The paper whose references and citations are being looked at. Usually it
 * is a library item. A paper found in one of the lists can be followed too,
 * before anyone has decided to collect it.
 */
export interface Subject {
  /**
   * Which paper the lists belong to. Editing an item into another paper
   * changes its identity, so the lists of the old one never show for it.
   */
  readonly key: string;
  readonly libraryID: number;
  /** The library item. */
  readonly item?: Zotero.Item;
  /** What a list says about a paper that is not in the library. */
  readonly ref?: RefItem;
}

/** What the online sources need to know about a paper. */
export interface PaperQuery {
  identifiers: Identifiers;
  title: string;
  year?: string;
  /** Only read when the paper has to be found through its title. */
  authors: () => string[];
}

export function itemSubject(item: Zotero.Item): Subject {
  return { key: itemStateKey(item), libraryID: item.libraryID, item };
}

/** Undefined when nothing about the paper could ever be looked up. */
export function refSubject(
  ref: RefItem,
  libraryID: number,
): Subject | undefined {
  const paper = paperKey(ref);
  return paper ? { key: `${libraryID}/${paper}`, libraryID, ref } : undefined;
}

/**
 * One name per paper, by its strongest identifier. A paper that two lists
 * know by different identifiers is loaded twice, which is only slower.
 */
function paperKey(ref: RefItem): string | undefined {
  const ids = ref.identifiers;
  for (const kind of ["DOI", "PMID", "arXiv"] as const)
    if (ids[kind]) return `${kind}:${identifierKey(kind, ids[kind])}`;
  for (const kind of ["openAlex", "s2", "CNKI"] as const)
    if (ids[kind]) return `${kind}:${ids[kind]}`;
  const title = normalizeTitle(ref.title);
  return title
    ? `title:${JSON.stringify([title, ref.year || "", normalizeTitle(ref.authors[0])])}`
    : undefined;
}

/** Does the subject still name the paper its lists were loaded for? */
export function isSameSubject(subject: Subject): boolean {
  const { item } = subject;
  return !item || (!item.deleted && itemStateKey(item) === subject.key);
}

export function subjectIdentifiers(subject: Subject): Identifiers {
  return subject.item
    ? hostIdentifiers(subject.item)
    : { ...subject.ref?.identifiers };
}

export function subjectTitle({ item, ref }: Subject): string {
  return (item ? String(item.getField("title") || "") : ref?.title) || "";
}

/** Its authors, without editors, translators and others. */
export function itemAuthors(item: Zotero.Item): string[] {
  return item
    .getCreatorsJSON()
    .filter(({ creatorType }) => creatorType === "author")
    .map(
      ({ name, firstName, lastName }) =>
        name || [firstName, lastName].filter(Boolean).join(" "),
    );
}

export function itemQuery(item: Zotero.Item): PaperQuery {
  const field = (name: string) => String(item.getField(name as any) || "");
  const identifiers = hostIdentifiers(item);
  const url = field("url");
  if (/cnki/i.test(url)) identifiers.CNKI = url;
  return {
    identifiers,
    title: field("title"),
    year: field("date").match(/\b\d{4}\b/)?.[0],
    authors: () => itemAuthors(item),
  };
}

export function subjectQuery(subject: Subject): PaperQuery {
  if (subject.item) return itemQuery(subject.item);
  const ref = subject.ref;
  return {
    identifiers: { ...ref?.identifiers },
    title: ref?.title || "",
    year: ref?.year,
    authors: () => ref?.authors ?? [],
  };
}
