import type { BoundaryLine } from "./boundaryModel";

type Line = BoundaryLine & { url?: string };
const AUTHOR = /^\p{Lu}[\p{L}’'-]+ (?:\p{Lu} ?){1,4}[,:]/u;
const END =
  /(?:\b\d{1,4}:\s*[a-z]?\d+(?:[-–]\s*[a-z]?\d+)?,\s*(?:19|20)\d{2}(?:;\s*discussion \d+[-–]\s*\d+)?|(?:19|20)\d{2},\s*pp?\.? \d+[-–]\s*\d+)\.?\s*$/i;
const FOOTER =
  /^(?:(?:\d+\s*\|?\s*)?©\s*(?:19|20)\d\d\b|.{1,72}\|\s*Volume\b.+\bIssue\b.+\|\s*\d+\s*$)/i;
const ORNAMENT = /^(?:[■◆●n]\s*){3,5}$/;
const NOTICE =
  /^(?:Disclaimer\s*\/\s*)?(?:Publisher[’']s Note|Author Disclaimer)\s*:/i;
const HEADING = /^(?:Support|Funding|Affiliations|Acknowledg(?:e)?ments)$/i;
const YEAR = /\b(?:19|20)\d{2}\b/;
const ID = /\b(?:10\.\d{4,9}\/|PMID\s*:?\s*\d)/i;

function endsCitation(lines: readonly Line[], i: number) {
  return END.test(
    lines
      .slice(Math.max(0, i - 3), i)
      .map((l) => l.text)
      .join(" "),
  );
}

// A floated table can be emitted after the last column. Require a return
// up the page, a dense grid of numeric cells and citations on both sides.
function grid(rows: readonly Line[]) {
  if (rows.length < 12) return false;
  let numeric = 0;
  const levels = new Set<number>();
  for (const l of rows) {
    if (l.url || AUTHOR.test(l.text) || ID.test(l.text) || YEAR.test(l.text))
      return false;
    if (/\d/.test(l.text)) numeric++;
    levels.add(Math.round(l.y));
  }
  return numeric >= rows.length * 0.4 && levels.size <= rows.length * 0.6;
}

export function excludedRows(lines: readonly Line[]) {
  const ignored = new Set<number>();
  for (let start = 0; start < lines.length;) {
    let end = start + 1;
    while (end < lines.length && lines[end].page === lines[start].page) end++;
    const last = lines[end - 1];
    if (
      end - start > 1 &&
      !last.url &&
      last.y < 65 &&
      lines[end - 2].y - last.y > 2 * last.height &&
      !ID.test(last.text) &&
      (FOOTER.test(last.text) ||
        (/^\d{1,5}$/.test(last.text) && ORNAMENT.test(lines[end - 2].text)))
    )
      ignored.add(end - 1);
    const tail = end - (ignored.has(end - 1) ? 2 : 1);
    if (
      tail > start &&
      !lines[tail].url &&
      ORNAMENT.test(lines[tail].text) &&
      endsCitation(lines, tail)
    )
      ignored.add(tail);
    if (end < lines.length && AUTHOR.test(lines[end].text)) {
      for (let i = end - 12; i > start; i--) {
        if (
          lines[i].y - lines[i - 1].y < 10 * lines[i].height ||
          !endsCitation(lines, i)
        )
          continue;
        if (grid(lines.slice(i, end)))
          for (let j = i; j < end; j++) ignored.add(j);
        break;
      }
    }
    start = end;
  }
  // Only truncate a short terminal notice. Never truncate a bibliography
  // merely because a title contains a section name.
  for (let i = Math.max(1, lines.length - 16); i < lines.length; i++) {
    const notice = NOTICE.test(lines[i].text);
    if (!notice && !HEADING.test(lines[i].text)) continue;
    if (notice) {
      if (
        !lines
          .slice(Math.max(0, i - 3), i)
          .some((l) => YEAR.test(l.text) || ID.test(l.text))
      )
        continue;
    } else if (!endsCitation(lines, i)) continue;
    if (
      lines
        .slice(i)
        .some(
          (l, k) =>
            l.url ||
            ID.test(l.text) ||
            AUTHOR.test(l.text) ||
            (!ignored.has(i + k) && YEAR.test(l.text)),
        )
    )
      continue;
    for (let j = i; j < lines.length; j++) ignored.add(j);
    break;
  }
  return ignored;
}

// Use the style of this bibliography. The first line often has a small
// offset even when a column/page break destroys the previous line's gap.
export function layoutCandidates(
  lines: readonly Line[],
  cuts: Set<number>,
  neural: Set<number>,
) {
  const strong: number[] = [],
    uncertain: number[] = [];
  let examples = 0;
  for (let i = 1; i < lines.length; i++) {
    const head = lines[i],
      prev = lines[i - 1],
      next = lines[i + 1];
    if (!AUTHOR.test(head.text)) continue;
    const offset =
      next &&
      head.page === next.page &&
      head.y > next.y &&
      Math.abs(head.x - next.x) / head.height;
    const indented = offset && offset >= 0.5 && offset <= 3;
    const reset =
      prev.page !== head.page ||
      prev.y + head.height < head.y ||
      prev.column !== head.column;
    const complete = endsCitation(lines, i);
    if (complete && (cuts.has(i) || neural.has(i))) examples++;
    if (cuts.has(i)) continue;
    if (
      indented &&
      (complete || (neural.has(i) && /,\s*(?:19|20)\d{2}$/.test(prev.text)))
    )
      strong.push(i);
    else if (!neural.has(i) && (complete || (reset && YEAR.test(prev.text))))
      uncertain.push(i);
  }
  return examples >= 3
    ? { strong, uncertain }
    : {
        strong: [],
        uncertain: [...uncertain, ...strong.filter((i) => !neural.has(i))],
      };
}
