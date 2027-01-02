import { authorFamilyName } from "./authorNames";
import { identifierKey, isHan, normalizeTitle, titlesMatch } from "./text";
import type { RefItem } from "./types";

/** What is known about a work, in whatever spelling. */
export interface Work {
  doi?: string | null;
  openAlex?: string | null;
  pmid?: string | number | null;
  arxiv?: string | null;
  title?: string | null;
  authors?: readonly string[] | null;
  year?: string | number | null;
}

/** The identifiers of a work in one spelling each. */
export function identify({ doi, openAlex, pmid, arxiv }: Work) {
  const name = identifierKey("DOI", (doi ?? "").replace(/^\s*doi:/i, ""));
  return {
    doi: /^10\.\d{4,9}\/\S+$/.test(name) ? name : undefined,
    openAlex: openAlex?.match(/W\d+$/)?.[0],
    pmid: String(pmid ?? "").match(/\d+$/)?.[0],
    arxiv:
      identifierKey("arXiv", arxiv ?? "").replace(/^arxiv:/, "") ||
      // It gives its papers a DOI as well.
      name.match(/^10\.48550\/arxiv\.(\S+)$/)?.[1],
  };
}

export const yearOf = (year: unknown) =>
  Number(String(year ?? "").match(/\d{4}/)?.[0]) || undefined;

/** A title says enough about a paper of a known year and first author. */
const isTelling = (title: string) =>
  title.length >= 10 || (title.length >= 5 && isHan(title));

/** The names a work goes by. Two that share one are the same work. */
export function keysOf(work: Work): string[] {
  const { doi, openAlex, pmid, arxiv } = identify(work);
  const keys = Object.entries({ doi, openalex: openAlex, pmid, arxiv })
    .filter(([, id]) => id)
    .map(([kind, id]) => `${kind}:${id}`);
  // A line break in a PDF can add a hyphen or take one away.
  const title = normalizeTitle(work.title ?? "").replaceAll("-", "");
  const family = normalizeTitle(authorFamilyName(work.authors?.[0]));
  const year = yearOf(work.year);
  if (year && family && isTelling(title))
    keys.push(`title:${year}:${family}:${title}`);
  return keys;
}

/** What tells a paper from others with the same title. */
export type Cited = Pick<RefItem, "title" | "authors" | "year">;

const HAN = /\p{Script=Han}/u;

/** A name to compare. Some lists put the family name of a Chinese one last. */
export function nameKey(name?: string): string {
  const key = normalizeTitle(name);
  return HAN.test(key) ? [...key].sort().join("") : key;
}

/** The same of the family name. A Chinese name counts as a whole. */
export const authorKey = (name?: string) => nameKey(authorFamilyName(name));

const isNamed = ({ authors }: Cited) => HAN.test(authorKey(authors[0]));

/** Without its author, a title shorter than this is that of many papers. */
const ALONE = 12;

/** Nothing tells a bare title from others: nobody has to be asked about it. */
export const canBeTold = (cited: Cited) =>
  !!cited.title &&
  (isNamed(cited) ||
    (!!yearOf(cited.year) && [...normalizeTitle(cited.title)].length >= ALONE));

/**
 * The paper that a citation means, among those that a search for its title
 * found. Short Chinese titles repeat: for three of eleven the first one found
 * was a paper by others. So the first author has to be one of the authors, and
 * the years are at most one apart. If none is of just that year, nothing may
 * speak for another year as well. Where the citation has no Chinese name, only
 * the one paper of just that year will do.
 */
export function citedAmong<T extends Cited>(
  cited: Cited,
  papers: readonly T[],
): T | undefined {
  if (!canBeTold(cited)) return undefined;
  const first = authorKey(cited.authors[0]);
  const named = isNamed(cited);
  const wanted = yearOf(cited.year);
  const apart = (paper: T) => {
    const its = yearOf(paper.year);
    // What isn't known neither fits nor contradicts.
    return its && wanted ? Math.abs(its - wanted) : 1;
  };
  const fits = papers
    .filter(
      (paper) =>
        titlesMatch(paper.title, cited.title) &&
        (named
          ? apart(paper) <= 1 &&
            paper.authors.some((name) => authorKey(name) === first)
          : apart(paper) === 0),
    )
    .sort((a, b) => apart(a) - apart(b));
  if (!named) return fits.length === 1 ? fits[0] : undefined;
  const years = new Set(fits.map(({ year }) => yearOf(year)));
  return fits.length && (apart(fits[0]) === 0 || years.size === 1)
    ? fits[0]
    : undefined;
}

export const workOf = ({
  identifiers,
  title,
  authors,
  year,
}: RefItem): Work => ({
  doi: identifiers.DOI,
  openAlex: identifiers.openAlex,
  pmid: identifiers.PMID,
  arxiv: identifiers.arXiv,
  title,
  authors,
  year,
});
