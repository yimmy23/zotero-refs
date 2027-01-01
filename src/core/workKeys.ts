import { authorFamilyName } from "./authorNames";
import { identifierKey, isChinese, normalizeTitle } from "./text";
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
  title.length >= 10 || (title.length >= 5 && isChinese(title));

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
