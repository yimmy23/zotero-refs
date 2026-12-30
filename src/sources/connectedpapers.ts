import type {
  MetaSource,
  RefItem,
  RefTag,
  SourceRequestOptions,
} from "../core/types";
import { CITED_CHIP_COLOR, REFCOUNT_CHIP_COLOR } from "../core/types";
import { cleanText, isDOI } from "../core/text";
import { normalizeAbstractText } from "../core/abstractText";
import { http } from "../core/http";
import { getString } from "../utils/locale";

/**
 * Connected Papers. The site has no public API; these are the addresses its
 * own pages call. It sometimes answers 403 to anything that does not look
 * like a browser, which counts as "nothing found" here.
 */
const API = "https://rest.connectedpapers.com";

const BROWSER = {
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
    "(KHTML, like Gecko) Chrome/107.0.0.0 Safari/537.36",
};

/** The site's own number for a paper, which its graph pages are named by. */
export async function translateDOI(
  doi: string,
  options: SourceRequestOptions = {},
): Promise<{ paperId: string; title?: string } | null> {
  const known = await http.getJSON<{ paperId?: string; title?: string }>(
    `${API}/id_translator/doi/${encodeURIComponent(doi)}`,
    { ...options, headers: BROWSER },
  );
  const paperId = known?.paperId;
  return paperId ? { paperId, title: known.title } : null;
}

/** Most values of a search result are wrapped together with highlighting. */
interface Highlighted {
  text?: string;
}

interface Hit {
  title?: Highlighted;
  year?: Highlighted;
  venue?: Highlighted;
  paperAbstract?: Highlighted;
  /** every author is a list of spellings, the first one is shown */
  authors?: { name?: string }[][];
  doiInfo?: { doi?: string; doiUrl?: string };
  citationStats?: { numCitations: number; numReferences: number };
}

function countsOf({ citationStats: stats }: Hit): RefTag[] {
  if (!stats) return [];
  const args = { source: "Connected Papers" };
  return [
    {
      text: stats.numCitations,
      color: CITED_CHIP_COLOR,
      tip: getString("tag-cited-tip", { args }),
    },
    {
      text: stats.numReferences,
      color: REFCOUNT_CHIP_COLOR,
      tip: getString("tag-refcount-tip", { args }),
    },
  ];
}

function toRef(hit: Hit): RefItem {
  const title = cleanText(hit.title?.text);
  const summary = hit.paperAbstract?.text;
  const names = (hit.authors ?? []).map(([shown] = []) => shown?.name);
  return {
    source: "connectedpapers",
    type: "journalArticle",
    identifiers: { DOI: hit.doiInfo?.doi },
    url: hit.doiInfo?.doiUrl,
    title,
    text: title,
    authors: names.filter((name): name is string => !!name),
    year: hit.year?.text,
    primaryVenue: cleanText(hit.venue?.text),
    abstract:
      typeof summary === "string"
        ? normalizeAbstractText(summary) || undefined
        : undefined,
    tags: countsOf(hit),
  };
}

export const connectedpapers: MetaSource = {
  id: "connectedpapers",

  async getInfoByTitle(title, _refText, options = {}) {
    let words = title;
    // The search knows words only, so a DOI is turned into its title first.
    if (isDOI(title)) {
      const known = await translateDOI(title, options);
      if (!known) return null;
      words = known.title || title;
    }
    const firstPage = `${API}/search/${encodeURIComponent(words)}/1`;
    const answer = await http.postJSON<{ results?: Hit[] }>(
      firstPage,
      {},
      options,
    );
    const best = answer?.results?.[0];
    return best ? toRef(best) : null;
  },
};
