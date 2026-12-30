import type { MetaSource, RefItem, SourceRequestOptions } from "../core/types";
import { htmlToText } from "../core/text";
import { normalizeAbstractText } from "../core/abstractText";
import { http } from "../core/http";

/** ReadPaper (论文阅读平台), through the addresses that its own site calls. */
const PAPERS =
  "https://readpaper.com/api/microService-app-aiKnowledge/aiKnowledge/paper";

/** One search result. Its texts carry the site's highlighting as HTML. */
interface Paper {
  id: string;
  title?: string;
  summary?: string;
  year?: number | string | null;
  publishDate?: string;
  primaryVenue?: string;
  authorList?: { name?: string }[];
  venueTags?: string[];
  citationCount?: number;
}

/** The site always answers with its best guess, however far off it is. */
async function bestGuess(
  title: string,
  options: SourceRequestOptions,
): Promise<Paper | undefined> {
  const wanted = { keywords: title, searchType: 0, page: 1, pageSize: 1 };
  const answer = await http.postJSON<{ data?: { list?: Paper[] } }>(
    `${PAPERS}/search`,
    wanted,
    options,
  );
  return answer?.data?.list?.[0];
}

function toRef(paper: Paper, doi?: string): RefItem {
  const { summary, year } = paper;
  return {
    source: "readpaper",
    type: "journalArticle",
    identifiers: doi ? { DOI: doi } : {},
    title: htmlToText(paper.title),
    authors: (paper.authorList ?? []).map(({ name }) => htmlToText(name)),
    primaryVenue: htmlToText(paper.primaryVenue),
    year: year === undefined || year === null ? undefined : `${year}`,
    publishDate: paper.publishDate,
    abstract:
      typeof summary === "string"
        ? normalizeAbstractText(summary) || undefined
        : undefined,
    // It says 0 also where it does not know.
    citationCount: paper.citationCount || undefined,
  };
}

export const readpaper = {
  id: "readpaper",

  async getInfoByTitle(title, _refText, options = {}) {
    const paper = await bestGuess(title, options);
    return paper ? toRef(paper) : null;
  },

  /** Only accepts the guess when its detail page names the same DOI. */
  async getInfoByTitleWithDOI(
    title: string,
    doi: string,
    options: SourceRequestOptions = {},
  ): Promise<RefItem | null> {
    const paper = await bestGuess(title, options);
    if (!paper) return null;
    const detail = await http.postJSON<{ data?: { doi?: string } }>(
      `${PAPERS}/getPaperDetailInfo`,
      { paperId: paper.id },
      options,
    );
    const named = detail?.data?.doi?.toLowerCase();
    return named && named === doi.toLowerCase() ? toRef(paper, doi) : null;
  },
} satisfies MetaSource & Record<string, unknown>;
