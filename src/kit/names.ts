/**
 * When two records are one work. Both plugins go by the same rules, so a
 * paper that one of them finds in the library is there for the other too.
 *
 * 1. A DOI, PMID or arXiv number in common: the same work.
 * 2. Different numbers of one kind: not the same, whatever the titles say.
 * 3. No number to compare: the same title, a first author that agrees and
 *    years at most one apart (online and in print), if the title is long
 *    enough to stand for one work.
 */
export interface Named {
  doi?: string;
  pmid?: string;
  arxiv?: string;
  /** as `plainTitle` gives it */
  title?: string;
  /** the family name of the first author, as `plainTitle` gives it */
  author?: string;
  year?: number;
}

const CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\uf900-\ufaff]/;

/**
 * A title without what differs from place to place: case, accents,
 * punctuation, markup, the kind of hyphen. Signs that make a difference stay:
 * HER2+ is not HER2−.
 */
export function plainTitle(title = ""): string {
  return title
    .replace(/<\/?[a-z][^<>]*>/gi, "")
    .normalize("NFD")
    .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[‐‑‒–—﹘﹣－−]/g, "-")
    .replace(/(?<=[\p{L}])-(?=[\p{L}\p{N}])/gu, "")
    .replace(/[^\p{L}\p{M}\p{N}\p{S}-]/gu, "");
}

/** Short titles, "Introduction", stand for many works. */
export const isTelling = (title: string) =>
  title.length >= (CJK.test(title) ? 8 : 20);

/** A DOI in one spelling, without an address; "" when it is none. */
export function plainDOI(value: unknown): string {
  let doi = String(value ?? "")
    .trim()
    .replace(/^doi:\s*/i, "")
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "")
    .toLowerCase();
  try {
    if (/%[0-9a-f]{2}/.test(doi)) doi = decodeURIComponent(doi);
  } catch {
    // It was no address after all.
  }
  return /^10\.\d{4,9}\/\S+$/.test(doi) ? doi : "";
}

const NUMBERS = ["doi", "pmid", "arxiv"] as const;

/** Undefined when they have no number of one kind to compare. */
export function sameNumber(a: Named, b: Named): boolean | undefined {
  let answer: boolean | undefined;
  for (const kind of NUMBERS) {
    if (!a[kind] || !b[kind]) continue;
    if (a[kind] === b[kind]) return true;
    answer = false;
  }
  return answer;
}

/** What is not known speaks neither for it nor against. */
export const yearsAgree = (a?: number, b?: number) =>
  !a || !b || Math.abs(a - b) <= 1;
export const authorsAgree = (a?: string, b?: string) => !a || !b || a === b;

export function isSameWork(a: Named, b: Named): boolean {
  const number = sameNumber(a, b);
  if (number !== undefined) return number;
  return (
    !!a.title &&
    a.title === b.title &&
    isTelling(a.title) &&
    authorsAgree(a.author, b.author) &&
    yearsAgree(a.year, b.year)
  );
}
