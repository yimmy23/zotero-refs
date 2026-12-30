/**
 * The search requests of CNKI (中国知网), which has no public API. What is
 * sent here is what its own result page sends for an expert search; field
 * names and codes are the site's, and it rejects a form that lacks them.
 */

/** Databases that one search of the mainland site covers. */
const MAINLAND_BASES =
  "YSTT4HG0,LSTPFY1C,JUP3MUPD,MPMFIG1A,WQ0UVIAA,BLZOG7CK,PWFIRAGL,EMRPGLPA,NLBO1Z6R,NN3FJMUV";

/** Everything the mainland site offers, ticked or not. */
const MAINLAND_PRODUCTS =
  "YSTT4HG0,LSTPFY1C,RMJLXHZ3,JQIRZIYA,JUP3MUPD,1UR4K4HZ,BPBAFJ5S,R79MZMCB," +
  "MPMFIG1A,WQ0UVIAA,NB3BWEHK,XVLO76FD,HR1YT1Z9,BLZOG7CK,PWFIRAGL,EMRPGLPA," +
  "J708GVCE,ML4DRIDX,NLBO1Z6R,NN3FJMUV,";

/** The overseas mirror still runs the older system with readable codes. */
const OVERSEAS_FIRST = "CJFQ,CDMD,CIPD,CCND";
const OVERSEAS_REST = "CCJD,BDZK,CISD";
const OVERSEAS_BASES = [
  ...[OVERSEAS_FIRST, "CYFD", OVERSEAS_REST],
  ...[OVERSEAS_FIRST, "CYFD", OVERSEAS_REST, "CJFN"],
].join(",");

export interface SearchForm {
  /** where relative links of the answer lead to */
  site: string;
  url: string;
  headers: Record<string, string>;
  body: string;
}

/** An expert search for a title, in CNKI's own query language. */
export function expertQuery(title: string, author?: string): string {
  // A quotation mark would end the text that is searched for.
  const words = title.split(/[\s'"‘’“”]+/).filter(Boolean);
  const byTitle = `TI %= '${words.join(" ")}'`;
  const query = words.length > 1 ? `(${byTitle})` : byTitle;
  return author ? `${query} AND AU='${author.replace(/['"]/g, "")}'` : query;
}

/** Form fields; a field that holds an object travels as JSON. */
function encodeForm(fields: Record<string, string | object>): string {
  const pairs: string[] = [];
  for (const [name, value] of Object.entries(fields)) {
    const text = typeof value === "string" ? value : JSON.stringify(value);
    pairs.push(`${name}=${encodeURIComponent(text)}`);
  }
  return pairs.join("&");
}

/** The tree the site keeps its search boxes in: one box, no side filters. */
const queryTree = (logic: [number, number], box: object) => ({
  QGroup: [
    {
      Key: "Subject",
      Title: "",
      Logic: logic[0],
      Items: [box],
      ChildItems: [],
    },
    {
      Key: "ControlGroup",
      Title: "",
      Logic: logic[1],
      Items: [],
      ChildItems: [],
    },
  ],
});

function mainlandForm(query: string): SearchForm {
  const site = "https://kns.cnki.net";
  const bases = encodeURIComponent(MAINLAND_BASES);
  const box = {
    Key: "Expert",
    Title: "",
    Logic: 0,
    Field: "EXPERT",
    Operator: 0,
    Value: query,
    Value2: "",
  };
  return {
    site,
    url: `${site}/kns8s/brief/grid`,
    headers: {
      Accept: "*/*",
      "Accept-Language": "zh-CN,en-US;q=0.9,en;q=0.8",
      Origin: site,
      Referer: `${site}/kns8s/defaultresult/index?crossids=${bases}&korder=SU&kw=`,
    },
    body: encodeForm({
      boolSearch: "true",
      QueryJson: {
        Platform: "",
        Resource: "CROSSDB",
        Classid: "WD0FTY92",
        Products: "",
        QNode: queryTree([0, 0], box),
        ExScope: "1",
        SearchType: 4,
        Rlang: "CHINESE",
        KuaKuCode: MAINLAND_BASES,
        SearchFrom: 1,
      },
      pageNum: "1",
      pageSize: "20",
      sortField: "",
      sortType: "",
      dstyle: "listmode",
      productStr: MAINLAND_PRODUCTS,
      aside: `(${query.replaceAll("'", "&#39;")})`,
      searchFrom: "资源范围：总库;++中英文扩展;++时间范围：更新时间：不限;++",
      CurPage: "1",
    }),
  };
}

function overseasForm(query: string): SearchForm {
  const site = "https://chn.oversea.cnki.net";
  const front = "https://www.cnki.net";
  const box = {
    Key: "Expert",
    Title: "",
    Logic: 0,
    Name: "",
    Operate: "",
    Value: query,
    ExtendType: 12,
    ExtendValue: "中英文对照",
    Value2: "",
    BlurType: "",
  };
  return {
    site,
    url: `${site}/kns/Brief/GetGridTableHtml`,
    headers: {
      Accept: "text/html, */*; q=0.01",
      "Accept-Language": "zh-CN,zh;q=0.9",
      Origin: front,
      Referer: `${front}/kns/defaultresult/index`,
    },
    body: encodeForm({
      IsSearch: "true",
      QueryJson: {
        Platform: "",
        DBCode: "CFLS",
        KuaKuCode: OVERSEAS_BASES,
        QNode: queryTree([4, 1], box),
        ExScope: 1,
        CodeLang: "",
      },
      PageName: "AdvSearch",
      DBCode: "CFLS",
      KuaKuCodes: OVERSEAS_BASES,
      CurPage: "1",
      RecordsCntPerPage: "20",
      CurDisplayMode: "listmode",
      CurrSortField: "",
      CurrSortFieldType: "desc",
      IsSentenceSearch: "false",
      Subject: "",
    }),
  };
}

/** The same search for both sites, in the order in which to try them. */
export function searchForms(title: string, author?: string): SearchForm[] {
  const query = expertQuery(title, author);
  return [mainlandForm(query), overseasForm(query)];
}
