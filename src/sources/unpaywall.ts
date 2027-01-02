import { http, politeEmail } from "../core/http";
import { cleanText } from "../core/text";
import type { RefItem } from "../core/types";
import { getPref } from "../utils/prefs";

/**
 * Unpaywall (api.unpaywall.org) says where a paper can be read for free. It
 * wants an address with every request, so nobody is asked before the user has
 * left one and allowed this as well. What it knows is what OpenAlex knows; it
 * helps where that one can't be reached. "Nothing free" is an answer, too.
 */
export async function getFreeCopy(doi: string): Promise<RefItem | null> {
  const email = politeEmail();
  if (!email || !getPref("askUnpaywall")) return null;
  const found = await http.getJSON(
    `https://api.unpaywall.org/v2/${encodeURIComponent(doi)}?email=${encodeURIComponent(email)}`,
  );
  if (!found?.doi) return null;
  const best = found.best_oa_location;
  return {
    identifiers: { DOI: found.doi },
    title: cleanText(found.title),
    authors: [],
    oaUrl: best?.url_for_pdf || best?.url || undefined,
    source: "unpaywall",
  };
}
