import { doiResolverTarget, extractIdentifiers } from "../core/text";

/** Text evidence about citations and about the matter that follows them. */

/**
 * Headings that introduce the blocks which follow a bibliography
 * (back matter, legends, tables, appendices). Anchored at the line start;
 * nothing in here may plausibly start a wrapped line INSIDE an entry
 * ("Published online…" or "Available from:" would, so they are absent).
 */
const TAIL_HEADING_SRC =
  "acknowledg|authors?'?\\s*(contributions?|disclosures?|disclaimers?\\b)|contributors|author information|additional information|competing (interests?|financial)|conflicts? of interest|disclosures?\\b|disclaimer|declarations? of|role of the funding|financial (support|disclosure)|grant support|sources? of (support|funding)|supplementary|supporting information|supplemental|funding|data availability|availability of data|data sharing|code availability|ethics (approval|statement|committee)|ethical (approval|statement)|informed consent|patient consent|consent for publication|trial registration|correspondence|abbreviations|key ?words|footnotes|affiliations|article (info|history)|online content|extended data|reporting summary|peer review|web resources|key resources|star\\W*methods|source data|figure legends?|figure \\d|fig\\. \\d|table \\d|e-table|e-figure|appendix|notes?:?$|[［[（(【]?(致谢|基金项目|作者贡献|利益冲突|作者简介|收稿日期|修回日期|责任编辑|通信作者|通讯作者|编辑[:：])";
/**
 * Licence / copyright / running-head boilerplate. Ends the list when it
 * sits directly below the entry; on a later page it is more likely the
 * running head above the entry's real continuation and is only dropped.
 */
const TAIL_BOILER_SRC =
  "open access|©|copyright|creative commons|cc by|licensee\\b|licen[cs]ed under|licen[cs]e:|publisher'?s note|springer nature remains|received:|accepted:|accepted article|cite this article|how to cite|citation:|reprints and permissions|the author\\(s\\)|this (article|work|journal)|for personal use only|no part of this|all rights reserved|downloaded from|author manuscript|ready to submit|biomedcentral|check for updates|crossmark|orcid|e-?mail:";
const TAIL_HEADING = new RegExp(`^(${TAIL_HEADING_SRC})`, "i");
const TAIL_BOILER = new RegExp(`^(${TAIL_BOILER_SRC})`, "i");
/** the same patterns without the inter-word spaces, for text with all
 * whitespace removed (Science and Wiley letter-space their headings:
 * "AC KNOWLED GME NTS", "S U P P O R T I N G I N F O R M A T I O N") */
const TAIL_HEADING_COMPACT = new RegExp(
  `^(${TAIL_HEADING_SRC.replace(/ /g, "")})`,
  "i",
);
const TAIL_BOILER_COMPACT = new RegExp(
  `^(${TAIL_BOILER_SRC.replace(/ /g, "")})`,
  "i",
);

export type TailKind = "heading" | "boilerplate" | null;
export function tailNoiseKind(text: string): TailKind {
  const t = text.trim().replace(/[‘’]/g, "'");
  const c = t.replace(/\s+/g, "");
  if (TAIL_HEADING.test(t) || TAIL_HEADING_COMPACT.test(c)) return "heading";
  if (TAIL_BOILER.test(t) || TAIL_BOILER_COMPACT.test(c)) return "boilerplate";
  return null;
}

/**
 * A reference line that ends the way complete entries end: page range,
 * volume:pages, a DOI / URL / PMID / e-locator, or a bracketed lookup link
 * ("[PubMed: …]"). Citation-type marks such as [J], [M] and [EB/OL] are
 * followed by publication metadata, so their bracket is not an ending.
 * Deliberately NOT a bare year or number — titles end in
 * those ("Cancer statistics, 2019", "RECIST 1.1", "COVID-19").
 */
export const ENTRY_END =
  /(\d\s*[-–‒]\s*\d+(?:\.e\d+)?\.?|;\s*\d+(?:\s*\(\d+\))?\s*:\s*\d+\.?|\[\s*(?:PubMed\b|PMC\d*\b|Crossref\b|Web of Science\b|Google Scholar\b)[^\]]*\]\.?|\bdoi[:\s]*\S+|https?:\/\/\S+|\bPMID:?\s*\d+\.?|\bPMC\d+\.?|\be\d{4,}\.?|print\]\.?)\s*$/i;

/** A year or range alone also occurs in tables; require citation syntax. */
export function hasCitationEvidence(text: string): boolean {
  return (
    /\b10\.\s?\d{4,9}\s?\/\S+/i.test(text) ||
    /\bPMID\s*:?\s*\d{6,9}\b/i.test(text) ||
    // Require a year immediately followed by bibliographic volume/pages.
    // Ratios ("allocation ratio 1:1") are common in dated clinical tables.
    /\b(?:19|20)\d{2}\s*[).,;]\s*\d{1,4}\s*(?:\(\d[^)]{0,20}\))?\s*:\s*(?:\d{1,7}[-–‒]\d+|\d{2,7}|e\d{3,})\b/i.test(
      text,
    ) ||
    // Chemistry journals: "2007, 111 (5), 4335−4341".
    /\b(?:19|20)\d{2}\s*,\s*\d{1,4}\s*(?:\(\d[^)]{0,20}\)\s*)?,\s*[a-z]?\d{1,7}\s*[-–‒−]\s*[a-z]?\d+\b/i.test(
      text,
    )
  );
}

/** Place/publisher/year syntax, used only inside the guarded title look-ahead. */
export function hasBookPublicationEvidence(text: string): boolean {
  return /(?:^|[.!?]\s+)[\p{L}][\p{L}\s,.'’()-]{1,60}:\s*[\p{L}][\p{L}\d\s&,'’().-]{1,90}[;,]\s*(?:1\d|20)\d{2}[a-z]?[.。]?\s*$/u.test(
    text,
  );
}

/** Preserve literal ranges/identifiers while repairing ordinary word wraps. */
export function joinReferenceText(
  left: string,
  right: string,
  leftURL?: string,
  rightURL?: string,
): string {
  const a = left.trimEnd();
  const b = right.trim();
  if (!a) return b;
  if (!a.endsWith("-")) return `${a} ${b}`;
  const urlToken = a.match(/https?:\/\/\S*$/i)?.[0];
  const doiToken = a.match(/\b10\.\d{4,9}\/\S*[a-z]-$/)?.[0];
  if (
    doiToken &&
    /^[a-z]/.test(b) &&
    (!urlToken ||
      (!/[?#]/.test(urlToken) && doiResolverTarget(urlToken) !== undefined))
  ) {
    // A lower-case DOI word wrap is ambiguous. Retain the printed hyphen
    // only when a neighboring resolver annotation supports exactly that
    // candidate; unrelated or conflicting links cannot choose its identity.
    const joined = extractIdentifiers(
      doiToken.slice(0, -1) + b,
    ).DOI?.toLowerCase();
    const retained = extractIdentifiers(doiToken + b).DOI?.toLowerCase();
    const targets = [doiResolverTarget(leftURL), doiResolverTarget(rightURL)];
    const keep =
      retained !== undefined &&
      joined !== retained &&
      targets.includes(retained) &&
      !targets.includes(joined);
    return (keep ? a : a.slice(0, -1)) + b;
  }
  const literal =
    (/\d-$/.test(a) && /^\d/.test(b)) ||
    /(?:https?:\/\/|\b10\.\d{4,9}\/)\S*-$/.test(a);
  return (literal ? a : a.slice(0, -1)) + b;
}

export const STANDALONE_TAIL_HEADING =
  /^(?:acknowledg(?:e?ments?)?|funding|author[s’']*\s+(?:contributions?|disclosures?|disclaimers?)|contributors|disclosures?|conflicts? of interest|competing interests?|supplement(?:ary|al)(?:\s+(?:information|materials?|data|methods|references))?|correspondence|abbreviations|appendi(?:x|ces))\s*[:：.]?$/i;

/**
 * A line that starts like a new block rather than the wrapped tail of an
 * entry: a capital letter that is not one of the tokens references do put
 * at a line start after the citation proper.
 */
const CONTINUATION_START =
  /^(DOI|PMID|PMCID|URL|Available|Accessed|Epub|Retrieved|Published|Cited|Updated|Online|Erratum|Corrigendum|Comment|Reply|Discussion|In:|Vol\b|Suppl|Abstract|Chapter|Pages?\b|Et al|Eds?\b|Translated|Reprinted)/;
export function startsNewBlock(text: string): boolean {
  const t = text.trim();
  return /^[A-Z]/.test(t) && !CONTINUATION_START.test(t);
}

export function continuationEvidence(text: string): boolean {
  return hasCitationEvidence(
    text
      .normalize("NFKC")
      .replace(/\(\s+(?=\d)/g, "(")
      .replace(/(?<=\d)\s+\)/g, ")")
      .replace(/(?<=\d)\s*([-–‒])\s*(?=\d)/g, "$1"),
  );
}
