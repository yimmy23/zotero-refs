import { citationOf, identifiersToURL, isHttpUrl } from "./text";
import type { RefItem } from "./types";

export type ExportFormat = "text" | "markdown" | "csv";

/** A whole list as text to paste somewhere else. */
export function formatReferences(
  refs: RefItem[],
  format: ExportFormat,
): string {
  if (format === "text")
    return refs
      .map((r, i) => `[${r.number || i + 1}] ${citationOf(r)}`)
      .join("\n");
  if (format === "markdown")
    return refs
      .map((r, i) => {
        const label = citationOf(r)
          .replace(/[\\[\]]/g, "\\$&")
          .replace(/\r?\n/g, " ");
        const candidate = isHttpUrl(r.url)
          ? r.url
          : identifiersToURL(r.identifiers);
        const url = isHttpUrl(candidate)
          ? candidate.replace(/[<>]/g, encodeURIComponent)
          : "";
        return url
          ? `${r.number || i + 1}. [${label}](<${url}>)`
          : `${r.number || i + 1}. ${label}`;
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
        r.number || i + 1,
        esc(r.title),
        esc(r.authors?.join("; ")),
        esc(r.year),
        esc(r.primaryVenue),
        esc(r.identifiers.DOI),
        esc(r.url),
        esc(citationOf(r)),
      ].join(","),
    ),
  ].join("\n");
}
