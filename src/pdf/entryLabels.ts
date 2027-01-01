/** Labels and lead words that open a bibliography entry. */

/**
 * Leading bibliography number of a line: "12. ", "12) ", "[12] ", "(12) ",
 * "12 Author". 0 when absent. Rejects "10.1016/…" (digit after the dot),
 * years ("2019 …", four digits) and page numbers glued to text.
 */
export const REFERENCE_NUMBER_PREFIX =
  /^(?:[[(]\d{1,3}[\])](?:\s*[.．])?\s*|\d{1,3}(?:\s*[.)．）]\s*|\s+))/;

export function numAtStart(text: string): number {
  // JAMA sets the number in bold as its own text run: "1 . Sung H" — allow
  // whitespace between the number and its punctuation; Chinese PDFs use
  // the full-width period ("33 ．Lin B")
  // Punctuated forms ("12." "12)" "[12]" "(12)") may be followed by any
  // non-digit; the bare form ("12 Author") must be followed by a letter or
  // an opening quote, otherwise wrapped volume/page fragments ("41 , 1103")
  // and table cells ("25 (12%)") pass as entry starts.
  // some PDFs emit every digit of the number as its own glyph run, which
  // mergeSameLine joins with spaces ("1 0 . Hosny A") — close them up
  const m = compactLeadingDigits(text.trim()).match(
    /^(?:[[(](\d{1,3})[\])](?:\s*[.．])?\s*(?=[^\d０-９\s.．])|(\d{1,3})\s*[.)．）]\s*(?=[^\d０-９\s.．])|(\d{1,3})\s+(?=[\p{L}“"']))/u,
  );
  return m ? Number(m[1] || m[2] || m[3]) : 0;
}

/**
 * Normalize only a punctuated bibliography-number prefix, including full-width
 * brackets/digits and separately drawn digit glyphs. The citation body retains
 * its original typography. Bare "1 7 insight.jci.org" remains unchanged: closing
 * that running footer once made it look like the next reference number 17.
 */
export function compactLeadingDigits(t: string): string {
  if (!/^[\d０-９[(［（]/.test(t)) return t;
  const digits = (value: string) =>
    value
      .replace(/\s+/g, "")
      .replace(/[０-９]/g, (digit) =>
        String(digit.charCodeAt(0) - "０".charCodeAt(0)),
      );
  return (
    t
      // An unmapped superscript glyph can leave a control code after an AIP
      // reference number. Keep the recovery confined to the numbered prefix.
      .replace(/^(\d{1,3}\s+)\p{Cc}+\s*(?=\p{L})/u, "$1")
      .replace(
        /^([[(［（])\s*([0-9０-９](?:\s*[0-9０-９]){0,2})\s*([\])］）])/,
        (prefix, open, value, close) => {
          const square = open === "[" || open === "［";
          if (square ? !/[\]］]/.test(close) : !/[)）]/.test(close))
            return prefix;
          return `${square ? "[" : "("}${digits(value)}${square ? "]" : ")"}`;
        },
      )
      .replace(
        /^([0-9０-９](?:\s*[0-9０-９]){0,2})(?=\s*[.)．）])/,
        (_, value) => digits(value),
      )
  );
}

/** How an entry is labelled, or that it opens with a name. */
export type EntryStyle =
  "bracket" | "parenthesis" | "stop" | "closing" | "bare" | "key" | "name";

const LABELS: [EntryStyle, RegExp][] = [
  ["bracket", /^\[\s*\d{1,3}\s*\]/],
  ["parenthesis", /^\(\s*\d{1,4}\s*\)/],
  ["stop", /^\d{1,3}\s*[.．,，](?!\d)/],
  ["closing", /^\d{1,3}\s*[)）]/],
  // citation keys such as [RCK+20]
  ["key", /^\[\s*\p{L}[^\]]{0,30}\]/u],
  ["bare", /^\d{1,3}\s+\S/],
  // surnames, also behind a particle, and organisations
  [
    "name",
    /^["“'‘*]?(?:(?:v[ao]n|de[rnl]?|d[aiou]s?|la|le|el|al|ter|ten|zu[rm]?|af|bin|ibn)[\s-]+){0,3}(?:[dl]['’])?(?=\p{L})\P{Ll}/u,
  ],
];

/** Classifies the opening of a row; null when no entry opens like this. */
export function entryStyle(text: string): EntryStyle | null {
  const opening = compactLeadingDigits(text.trim());
  return LABELS.find(([, pattern]) => pattern.test(opening))?.[0] ?? null;
}

/** Share of the rows that open like an entry. */
export const entryShare = (rows: { text: string }[]) =>
  rows.filter((row) => entryStyle(row.text)).length / rows.length;
