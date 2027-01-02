import type {
  Identifiers,
  MetaSource,
  RefItem,
  SourceRequestOptions,
} from "../core/types";
import type { PaperQuery } from "../core/subject";
import {
  documentKind,
  isChinese,
  isHttpUrl,
  parseCNKIURL,
  refTextToInfo,
  titlesMatch,
} from "../core/text";
import { http } from "../core/http";
import { canBeTold, citedAmong } from "../core/workKeys";
import type { Cited } from "../core/workKeys";
import { getPref, setPref } from "../utils/prefs";
import { getSecret } from "../utils/credentials";
import { searchForms } from "./cnkiForms";

/**
 * 中国知网 CNKI.
 *
 *  - Search: the result pages of its two sites, see cnkiForms.ts.
 *  - Import: Zotero's own CNKI translator, else the EndNote export.
 *  - Reference lists: the reader 知网研学, which needs an account.
 */

/** Without a browser's name the site answers with a captcha at once. */
const BROWSER =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0";

const SITE = "https://kns.cnki.net";
const SITES = [SITE, "https://chn.oversea.cnki.net"];
const READER = "https://x.cnki.net/readApi/api/v1";
const ACCOUNTS =
  "https://apix.cnki.net/databusapi/api/v1.0/credential/namepasswithcleartext/personalaccount";

/** Translators that Zotero ships, by their fixed IDs. */
const CNKI_PAGE = "5c95b67b-41c5-4f55-b71a-48d5d7183063";
const ENDNOTE_TEXT = "7b6b135a-ed39-4d90-8e38-65516671c5bc";

/** Titles of the pages that ask for a captcha instead of showing a paper. */
const CAPTCHA_PAGES = new Set(["知网节超时验证", "安全验证", "captcha"]);

const isCaptcha = (page: string) =>
  CAPTCHA_PAGES.has(/<title[^>]*>([^<]*)/i.exec(page)?.[1].trim() ?? "");

/** A search can also answer with the way to such a page, mostly as a 403. */
const isCaptchaSearch = (page: string) =>
  isCaptcha(page) ||
  (/安全验证|验证码|captcha|\/verify\//i.test(page) &&
    !page.includes("result-table-list"));

/** Who asked for a captcha is left alone for so long, in ms. */
const PAUSE = 10 * 60_000;
/** Until when: each of the sites for searches, and "pages" for papers. */
const pauses = new Map<string, number>();
const isPaused = (what: string) => (pauses.get(what) ?? 0) > Date.now();
const pause = (what: string) => pauses.set(what, Date.now() + PAUSE);

/** Whether a captcha may be why nothing is known about a Chinese paper. */
export const isUnverified = ({ title, text }: RefItem) =>
  isChinese(title || text || "") && SITES.some(isPaused);

const textOf = (within: ParentNode, selector: string) =>
  within.querySelector(selector)?.textContent?.trim() ?? "";

const parseHTML = (html: string): Document =>
  ztoolkit.getDOMParser().parseFromString(html, "text/html");

/* ---------------------------------------------------------------- search */

/** One line of a result page. */
export interface CNKISearchRow {
  url: string;
  title: string;
  authors: string[];
  venue?: string;
  year?: string;
  /** how often it is cited, as printed */
  citation?: string;
  /** the record's place in the databases, for the export */
  dbname?: string;
  filename?: string;
  exportID?: string;
}

function readRow(line: Element, site: string): CNKISearchRow | null {
  const address = line.querySelector("a.fz14")?.getAttribute("href");
  if (!address) return null;
  let url: string;
  try {
    url = new URL(address, site).href;
  } catch {
    return null;
  }
  // The address is opened and fetched later, and comes from a web page.
  if (!isHttpUrl(url)) return null;
  const record = line.querySelector(".operat [data-dbname]");
  const box = line.querySelector(".seq input");
  return {
    url,
    title: textOf(line, ".name a"),
    authors: textOf(line, ".author").match(/[^;,\s]+/g) ?? [],
    venue: textOf(line, ".source"),
    year: textOf(line, ".date").match(/\d{4}/)?.[0],
    citation: textOf(line, ".quote"),
    dbname: record?.getAttribute("data-dbname") || undefined,
    filename: record?.getAttribute("data-filename") || undefined,
    exportID: box?.getAttribute("value") || undefined,
  };
}

/**
 * Papers for a title; null when neither site finds or answers anything. One
 * that wants a captcha is only asked again by a reader who tries again, and
 * then with one request. For one of many papers that is the end of it.
 */
async function searchCNKI(
  title: string,
  author?: string,
  options: SourceRequestOptions = {},
): Promise<CNKISearchRow[] | null> {
  if (options.bulk && SITES.some(isPaused)) return null;
  let again = options.cachePolicy === "refresh";
  for (const { site, url, headers, body } of searchForms(title, author)) {
    if (isPaused(site)) {
      if (!again) continue;
      again = false;
    }
    let captcha = false;
    const page = await http.postForm<string>(url, body, {
      ...options,
      responseType: "text",
      credentials: true,
      // A second try at once only brings the captcha closer.
      retries: 0,
      keep: (page) => !isCaptchaSearch(String(page)),
      onRefusal: (text) => (captcha = isCaptchaSearch(text)),
      headers: {
        ...headers,
        "User-Agent": BROWSER,
        "X-Requested-With": "XMLHttpRequest",
      },
    });
    if (captcha || (page && isCaptchaSearch(page))) {
      pause(site);
      if (options.bulk) return null;
      continue;
    }
    if (!page) continue;
    pauses.delete(site);
    const found: CNKISearchRow[] = [];
    try {
      const lines = parseHTML(page).querySelectorAll(
        ".result-table-list tbody tr",
      );
      for (const line of Array.from(lines)) {
        const row = readRow(line as Element, site);
        if (row) found.push(row);
      }
    } catch (e) {
      ztoolkit.log("[cnki] unreadable result page", e);
    }
    if (found.length) return found;
  }
  return null;
}

/** What is in which of its databases, by how their names begin. */
const DATABASES: Record<string, [kind: string, type: string]> = {
  CJF: ["J", "journalArticle"],
  CAPJ: ["J", "journalArticle"],
  CDFD: ["D", "thesis"],
  CMFD: ["D", "thesis"],
  CPFD: ["C", "conferencePaper"],
  IPFD: ["C", "conferencePaper"],
  CCND: ["N", "newspaperArticle"],
};

/** What a paper is, as far as its record says so. */
const databaseOf = ({ dbname = "" }: CNKISearchRow) =>
  Object.entries(DATABASES).find(([name]) => dbname.startsWith(name))?.[1];

/**
 * The cited paper among those with its title. An article that shares it with
 * the cited book or thesis is another work. Too many searches get the
 * address blocked: ask for Chinese papers only, and for none that could not be
 * told from its namesakes.
 */
export async function findInCNKI(
  ref: Cited & Pick<RefItem, "text">,
  options?: SourceRequestOptions,
): Promise<CNKISearchRow | undefined> {
  if (!canBeTold(ref)) return undefined;
  const rows = await searchCNKI(ref.title ?? "", undefined, options);
  const printed = documentKind(ref.text);
  return citedAmong(
    ref,
    (rows ?? []).filter((row) => {
      const [kind] = databaseOf(row) ?? [];
      return !kind || !printed || kind === printed;
    }),
  );
}

/* ---------------------------------------------------------------- import */

const newItemOptions = (libraryID: number, collections: number[]) => ({
  libraryID,
  collections,
  saveAttachments: false,
});

/** Lets Zotero read the paper's page, unless the page asks for a captcha. */
async function importFromPage(
  url: string,
  options: ReturnType<typeof newItemOptions>,
): Promise<Zotero.Item | undefined> {
  const answer = await Zotero.HTTP.request("GET", url, {
    responseType: "document",
    timeout: 15000,
    headers: {
      "User-Agent": BROWSER,
      "Accept-Language": "zh-CN,en-US;q=0.7,en;q=0.3",
      Referer: `${SITE}/kns8s/AdvSearch`,
    },
  });
  let page = answer.response as Document | null;
  if (!page) return undefined;
  if (CAPTCHA_PAGES.has(page.title)) {
    pause("pages");
    return undefined;
  }
  // Translators resolve links against the location, which a fetched page lacks.
  if (!page.location)
    page = (Zotero.HTTP as any).wrapDocument(page, answer.responseURL || url);
  const translation = new (Zotero.Translate as any).Web();
  translation.setDocument(page);
  translation.setTranslator(CNKI_PAGE);
  return (await translation.translate(options))?.[0];
}

/** The record as EndNote text, from the export button of the result page. */
async function exportedText(row: CNKISearchRow): Promise<string | undefined> {
  const record = row.exportID
    ? encodeURIComponent(row.exportID)
    : row.filename && `${row.dbname}!${row.filename}!1!0`;
  if (!record) return undefined;
  const formats = encodeURIComponent("GBTREFER,elearning,EndNote");
  const answer = await Zotero.HTTP.request(
    "POST",
    `${SITE}/dm8/API/GetExport`,
    {
      body: `filename=${record}&uniplatform=NZKPT&displaymode=${formats}`,
      timeout: 10000,
      successCodes: [200],
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": BROWSER,
        Origin: "https://www.cnki.net",
        Referer: row.url,
      },
    },
  );
  const { code, data } = JSON.parse(answer.responseText || "{}") as {
    code?: number | string;
    data?: { key: string; value?: string[] }[];
  };
  if (Number(code) !== 1) return undefined;
  const endnote = data?.find(({ key }) => key === "EndNote");
  return endnote?.value?.[0]?.replaceAll("<br>", "\n");
}

async function importFromExport(
  row: CNKISearchRow,
  options: ReturnType<typeof newItemOptions>,
): Promise<Zotero.Item | undefined> {
  const text = await exportedText(row);
  if (!text) return undefined;
  const translation = new (Zotero.Translate as any).Import();
  translation.setString(text);
  translation.setTranslator(ENDNOTE_TEXT);
  const item: Zotero.Item | undefined = (
    await translation.translate(options)
  )?.[0];
  if (item && !item.getField("url")) {
    item.setField("url", row.url);
    await item.saveTx();
  }
  return item;
}

/** Adds a search hit to the library with everything CNKI knows about it. */
export async function importCNKIItem(
  row: CNKISearchRow,
  libraryID: number,
  collections: number[] = [],
  bulk = false,
): Promise<Zotero.Item | null> {
  if (!isHttpUrl(row.url)) return null;
  const options = newItemOptions(libraryID, collections);
  const ways = {
    page: async () =>
      bulk && isPaused("pages") ? undefined : importFromPage(row.url, options),
    export: () => importFromExport(row, options),
  };
  for (const [name, run] of Object.entries(ways)) {
    try {
      const item = await run();
      if (item) return item;
    } catch (e) {
      ztoolkit.log(`[cnki] import by ${name} failed`, e);
    }
  }
  return null;
}

/* -------------------------------------------------------------- metadata */

/** Adds what only the paper's own page says. Often it is a captcha instead. */
function addDetails(info: RefItem, page: Document) {
  info.title = textOf(page, ".brief h1, .wx-tit h1") || info.title;
  info.abstract = textOf(page, "#ChDivSummary") || undefined;
}

async function getInfoByReference(
  ref: RefItem,
  options: SourceRequestOptions = {},
): Promise<RefItem | null> {
  const hit = await findInCNKI(ref, options);
  if (!hit) return null;

  const cited = hit.citation?.trim() ?? "";
  const info: RefItem = {
    source: "cnki",
    type: databaseOf(hit)?.[1] ?? "journalArticle",
    identifiers: { CNKI: hit.url },
    url: hit.url,
    title: hit.title,
    authors: hit.authors,
    primaryVenue: hit.venue,
    year: hit.year,
    citationCount: /^\d+$/.test(cited) ? Number(cited) : undefined,
  };
  if (options.bulk && isPaused("pages")) return info;
  let captcha = false;
  const page = await http.getText(hit.url, {
    ...options,
    credentials: true,
    keep: (text) => !isCaptcha(String(text)),
    onRefusal: (text) => (captcha = isCaptchaSearch(text)),
    headers: { "User-Agent": BROWSER },
  });
  if (captcha || (page && isCaptcha(page))) pause("pages");
  else if (page)
    try {
      addDetails(info, parseHTML(page));
    } catch (e) {
      ztoolkit.log("[cnki] unreadable paper page", e);
    }
  return info;
}

/* ------------------------------------------------------------ references */

/** A record of the reader's own reference list. */
interface ReaderRecord {
  title: string;
  author?: string;
  source?: string;
  year?: string;
  volumn?: string; // the service spells it this way
  pageNumber?: string;
  type?: string;
  citationNumber?: string;
  fileName: string;
  tableName: string;
  dbSource: string;
}

interface ReaderAnswer<T> {
  code?: number | string;
  promptMessage?: string;
  content?: T;
}

const succeeded = (answer: ReaderAnswer<unknown> | null | undefined) =>
  Number(answer?.code) === 200;

/** Signs in to 知网研学 and keeps the pass for the next requests. */
async function signIn(
  username: string,
  password: string,
  options: SourceRequestOptions,
): Promise<boolean> {
  // The form wants the address of the computer; it is not checked.
  const part = () => Math.floor(Math.random() * 256);
  const address = [part(), part(), part(), part()].join(".");
  const answer = await http.postJSON<{ Content?: string }>(
    ACCOUNTS,
    { Username: username, Password: password, Clientip: address },
    // Zotero would write the request, password included, into the debug log
    // that users paste into bug reports.
    { ...options, logBodyLength: 0, ttl: 0 },
  );
  if (answer?.Content) setPref("CNKI.token", answer.Content);
  return !!answer?.Content;
}

const recordURL = ({ fileName, tableName, dbSource }: ReaderRecord) => {
  const [database] = String(dbSource).split("_");
  return `${SITE}/kcms/detail/detail.aspx?FileName=${fileName}&DbName=${tableName}&DbCode=${database}`;
};

const withoutNumber = (text: unknown) => String(text).replace(/^\[\d+\]/, "");

/** The citation of a record in the national style, without its gaps. */
function printed(record: ReaderRecord): string {
  const list = (parts: (string | undefined)[], separator: string) =>
    parts.filter(Boolean).join(separator);
  const kind = record.type ? `[${record.type[0]}]` : "";
  const pages = list([record.volumn, record.pageNumber], ":");
  const place = list([record.source, record.year, pages], ", ");
  const title = withoutNumber(record.title) + kind;
  return `${list([record.author, title, place], ". ")}.`;
}

/** The paper's bibliography as printed, with the records found for it. */
function fromBibliography(
  lines: { title: string }[],
  records: ReaderRecord[],
): RefItem[] {
  return lines.map((line) => {
    const parsed = refTextToInfo(withoutNumber(line.title));
    // A short title can be part of another one. A record belongs to a line
    // only if its whole title agrees, and no other record's does.
    const same = records.filter(({ title }) =>
      titlesMatch(parsed.title, title),
    );
    if (same.length !== 1) return { ...parsed, source: "cnki" };
    const url = recordURL(same[0]);
    return {
      source: "cnki",
      type: "journalArticle",
      identifiers: { CNKI: url },
      url,
      text: parsed.text,
      title: same[0].title,
      authors: parsed.authors,
      year: parsed.year,
      primaryVenue: parsed.primaryVenue,
    };
  });
}

/** The records alone, in the order in which the paper cites them. */
function fromRecords(records: ReaderRecord[]): RefItem[] {
  const numbered = records.map((record) => ({
    record,
    number: Number(record.citationNumber),
  }));
  numbered.sort((a, b) => a.number - b.number);
  return numbered.map(({ record, number }) => {
    const url = recordURL(record);
    return {
      source: "cnki",
      type: "journalArticle",
      identifiers: { CNKI: url },
      url,
      number,
      text: printed(record),
      title: record.title,
      authors: record.author?.split(";").filter(Boolean) ?? [],
      year: record.year,
    };
  });
}

async function fetchReaderList(
  fileName: string,
  username: string,
  password: string,
  options: SourceRequestOptions = {},
): Promise<RefItem[] | null> {
  const ask = <T>(path: string, query: Record<string, string>) => {
    const pairs = Object.entries(query).map((pair) => pair.join("="));
    return http.getJSON<ReaderAnswer<T>>(
      `${READER}/${path}?${pairs.join("&")}`,
      {
        ...options,
        noCache: true,
        headers: { token: getPref("CNKI.token") || "", "user-agent": BROWSER },
      },
    );
  };
  const askForRecords = () =>
    ask<{ refer?: ReaderRecord[] }>("paperRefreNotes", {
      appId: "CRSP_BASIC_PSMC",
      dbcode: "CJFD",
      tablename: "CJFDTOTAL",
      filename: fileName,
      type: "1",
      page: "1",
    });

  // The kept pass runs out after a while, and a fresh one can need a moment.
  let list = await askForRecords();
  for (let tries = 0; !succeeded(list) && tries < 3; tries++) {
    if (!(await signIn(username, password, options))) return null;
    list = await askForRecords();
  }
  if (!succeeded(list)) {
    ztoolkit.log("[cnki] no reference list", list?.code, list?.promptMessage);
    return null;
  }
  const records = list?.content?.refer ?? [];

  const paper = await ask<{
    paper?: { bibliography?: { title: string }[] };
  }>("paperInfo", {
    fileName,
    tableName: "CJFDTOTAL",
    dbCode: "CJFD",
    from: "ReadingHistory",
    type: "psmc",
    fsType: "1",
    taskId: "0",
  });
  const lines = succeeded(paper) && paper?.content?.paper?.bibliography;
  const refs =
    Array.isArray(lines) && lines.length
      ? fromBibliography(lines, records)
      : fromRecords(records);
  return refs.length ? refs : null;
}

/** The record name of a paper, from its address or else by its title. */
async function recordName(
  address: string | undefined,
  title: string | undefined,
  paper: PaperQuery | undefined,
  options: SourceRequestOptions,
): Promise<string | undefined> {
  const known = parseCNKIURL(address)?.fileName;
  if (known || !title) return known;
  const authors = paper?.authors() ?? [];
  const hit = await findInCNKI({ title, authors, year: paper?.year }, options);
  return hit?.filename || parseCNKIURL(hit?.url)?.fileName;
}

async function getReferences(
  ids: Identifiers,
  title?: string,
  options: SourceRequestOptions = {},
  paper?: PaperQuery,
): Promise<RefItem[] | null> {
  // Without an account the panel explains how to enter one.
  const username = (getPref("CNKI.username") || "").trim();
  if (!username) return null;
  const password = await getSecret("CNKI");
  if (!password) return null;
  const name = await recordName(ids.CNKI, title, paper, options);
  if (!name) return null;
  try {
    return await fetchReaderList(name, username, password, options);
  } catch (e) {
    ztoolkit.log("[cnki] reference list failed", e);
    return null;
  }
}

export const cnki: MetaSource = {
  id: "cnki",
  getInfoByReference,
  getReferences,
};
