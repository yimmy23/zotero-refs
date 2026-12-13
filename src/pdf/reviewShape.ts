import type { BoundaryLine } from "./boundaryModel";

// Closed alphabet shared with the blinded review experiment. Never interpolate
// a source word, identifier, absolute coordinate or document/page number.
const MARK =
  /^(?:\[\s*\d{1,3}\s*\]|\(\d{1,3}\)|\d{1,3}[.)](?!\d))\s*(?=\p{L})/u;
const TOKEN =
  /https?:\/\/\S+|\b10\.\d{4,9}\/\S+|\bpmid\s*:?\s*\d+|\bet\s+al\b|\p{Nd}+|[\p{L}\p{Nl}\p{No}]+|[.,;:?!()[\]/-]/giu;

function symbol(token: string) {
  if (/^(?:https?:|10\.)/i.test(token)) return "D";
  if (/^pmid\d*/i.test(token) && /\d$/.test(token)) return "P";
  if (/^et\s/i.test(token)) return "E";
  if (/^\p{Nd}/u.test(token))
    return /^(?:1[6-9]|20)\d{2}$/.test(token) ? "Y" : "#";
  if (/^[.,;:?!()[\]/-]$/.test(token)) return token;
  if (/[一-鿿]/.test(token)) return "C";
  if (/^\p{Lu}+$/u.test(token)) return token.length === 1 ? "A" : "U";
  if (/^\p{Lu}\p{Ll}+$/u.test(token)) return "N";
  return /^\p{Ll}+$/u.test(token) ? "l" : "M";
}

function shape(text: string) {
  const s = text
    .normalize("NFKC")
    .trim()
    .replace(/。/g, ".")
    .replace(/[–—]/g, "-");
  const prefix = s.match(MARK)?.[0] ?? "";
  const tokens = (s.slice(prefix.length).match(TOKEN) ?? []).map(symbol);
  if (tokens.length > 23) tokens.splice(13, tokens.length - 22, "~");
  return (prefix ? "!" : "") + tokens.join("");
}

// Match the lab's nearest-even rounding at half-unit boundaries.
function round(n: number) {
  const r = Math.round(n);
  return r - n === 0.5 && r % 2 !== 0 ? r - 1 : r;
}

export function reviewWindow(lines: readonly BoundaryLine[], target: number) {
  const start = Math.max(0, target - 2);
  const window = lines.slice(start, target + 3);
  const widest = Math.max(1, ...window.map((l) => l.width));
  const chunks: BoundaryLine[][] = [];
  for (const [i, row] of window.entries()) {
    const prev = window[i - 1];
    if (!prev || row.page !== prev.page || row.y > prev.y + row.height)
      chunks.push([]);
    chunks.at(-1)!.push(row);
  }
  const result: string[] = [];
  for (const chunk of chunks) {
    const left = Math.min(...chunk.map((l) => l.x));
    for (const [i, row] of chunk.entries()) {
      const scale = 10 / Math.max(0.1, row.height);
      const gap = i ? round((chunk[i - 1].y - row.y) * scale) : "X";
      const indent = round((row.x - left) * scale);
      const width = round((100 * row.width) / widest);
      const mark = start + result.length === target ? "*" : "";
      result.push(
        mark + "(" + [indent, gap, width, shape(row.text)].join(",") + ")",
      );
    }
  }
  return result.join(" ");
}
