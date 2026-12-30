import { citationOf, identifiersToURL, isHttpUrl, unnumbered } from "./text";
import type { RefItem } from "./types";

export type ExportFormat = "text" | "markdown" | "csv";

/**
 * A whole list as text to paste somewhere else. Where the paper prints
 * numbers (`printed`), an entry has its own or none; otherwise they are
 * counted.
 */
export function formatReferences(
  refs: RefItem[],
  format: ExportFormat,
  printed: (ref: RefItem) => string = () => "",
): string {
  const numbers = refs.map(printed);
  const counted = !numbers.some(Boolean);
  const numberAt = (index: number) =>
    counted ? String(refs[index].number || index + 1) : numbers[index];
  const cited = (ref: RefItem) => unnumbered(citationOf(ref));
  if (format === "text")
    return refs
      .map((r, i) => [numberAt(i) && `[${numberAt(i)}]`, cited(r)])
      .map((parts) => parts.filter(Boolean).join(" "))
      .join("\n");
  if (format === "markdown")
    return refs
      .map((r, i) => {
        const mark = numberAt(i) ? `${numberAt(i)}.` : "-";
        const label = cited(r)
          .replace(/[\\[\]]/g, "\\$&")
          .replace(/\r?\n/g, " ");
        const candidate = isHttpUrl(r.url)
          ? r.url
          : identifiersToURL(r.identifiers);
        const url = isHttpUrl(candidate)
          ? candidate.replace(/[<>]/g, encodeURIComponent)
          : "";
        return url ? `${mark} [${label}](<${url}>)` : `${mark} ${label}`;
      })
      .join("\n");
  const esc = (value?: string | number) => {
    let text = String(value ?? "");
    if (/^[=+@\-\t\r]/.test(text)) text = "'" + text;
    return `"${text.replace(/"/g, '""')}"`;
  };
  return [
    "number,title,authors,year,venue,doi,url,text",
    ...refs.map((r, i) =>
      [
        numberAt(i),
        esc(r.title),
        esc(r.authors?.join("; ")),
        esc(r.year),
        esc(r.primaryVenue),
        esc(r.identifiers.DOI),
        esc(r.url),
        esc(cited(r)),
      ].join(","),
    ),
  ].join("\n");
}
