import { normalizeAbstractText } from "../core/abstractText";
import { http } from "../core/http";
import { cleanText, documentKind } from "../core/text";
import type { MetaSource, RefItem, SourceRequestOptions } from "../core/types";
import { canBeTold, citedAmong } from "../core/workKeys";

/**
 * 国家哲学社会科学文献中心, the open library of Chinese journals in the social
 * sciences. It knows the abstract, volume, issue and pages of a paper, but no
 * citations. Its terms forbid reading in bulk: it is asked once for a paper
 * that the reader looks at, opens or adds, and never for a whole list. It is
 * asked for articles only: a book can share its title with a review of it.
 */

const SITE = "https://www.ncpssd.cn";
/** It has books and theses as well, with other fields and other pages. */
const ARTICLE = "中文期刊文章";

/**
 * "张三[1,2];李四[2]" or "张三 李四": the numbers are those of the addresses.
 * A short name may be spaced out, "张 三", and stand there a second time.
 */
const namesIn = (creator: string) => {
  const names = creator
    .replace(/\[[^\]]*\]/g, "")
    .replace(
      /(?<!\p{Script=Han})(\p{Script=Han})\s+(?=\p{Script=Han}(?!\p{Script=Han}))/gu,
      "$1",
    )
    .split(/[;；,，]|(?<=\p{Script=Han})\s+(?=\p{Script=Han})/u)
    .map((name) => name.trim())
    .filter(Boolean);
  return [...new Set(names)];
};

/** The record of an article; undefined for anything else. */
function readRecord(record: Record<string, unknown> | null) {
  const read = (name: string) => String(record?.[name] ?? "").trim();
  const id = read("id");
  // The number becomes part of an address.
  if (read("type") !== ARTICLE || !/^\w+$/.test(id)) return undefined;
  const query = `id=${id}&type=journalArticle&typename=${encodeURIComponent(ARTICLE)}`;
  const pages = [read("beginpage"), read("endpage")].filter(Boolean);
  const info: RefItem = {
    source: "ncpssd",
    type: "journalArticle",
    // Its DOIs are left out: one of ten was never registered.
    identifiers: {},
    url: `${SITE}/Literature/articleinfo?${query}`,
    title: cleanText(read("title")),
    authors: namesIn(read("creator")),
    primaryVenue:
      cleanText(read("cbw_name"))
        .replace(/[：:](.+)$/, "($1)")
        .replaceAll("．", "·") || undefined,
    issn: read("issn") || undefined,
    year: read("years").match(/\d{4}/)?.[0],
    // "036"; "000" stands for none.
    volume: read("vol").replace(/^0+/, "") || undefined,
    issue: read("num") || undefined,
    pages: [...new Set(pages)].join("-") || undefined,
    abstract: normalizeAbstractText(read("remark")) || undefined,
  };
  return info;
}

async function getInfoByReference(
  ref: RefItem,
  options: SourceRequestOptions = {},
): Promise<RefItem | null> {
  if (!canBeTold(ref) || (documentKind(ref.text) ?? "J") !== "J") return null;
  // IKTE is the title. Quotation marks would end the words that are sought.
  const words = (ref.title ?? "").replace(/["\\]/g, " ");
  const query = `(IKTE="${words}")`;
  const answer = await http.postForm<{ data?: { rows?: unknown } | null }>(
    `${SITE}/searchHandler/search`,
    `search=${encodeURIComponent(query)}&pageNum=1&pageSize=10&sType=0`,
    { ...options, retries: 0 },
  );
  const rows = answer?.data?.rows;
  const papers = Array.isArray(rows)
    ? rows.flatMap((row) => readRecord(row) ?? [])
    : [];
  return citedAmong(ref, papers) ?? null;
}

export const ncpssd: MetaSource = { id: "ncpssd", getInfoByReference };
