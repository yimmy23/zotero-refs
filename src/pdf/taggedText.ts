import type { PDFReadSession } from "./parserSession";

interface Tag {
  role?: string;
  type?: string;
  children?: Tag[];
  id?: string;
  alt?: string;
}

interface Page {
  getStructTree(): Promise<Tag | null>;
  getOperatorList(): Promise<{ fnArray: number[]; argsArray: unknown[][] }>;
}

// PDF.js serializes /ActualText and /Alt as alt. Accept only a text span
// bound to one marked image. Figure descriptions are not PDF text runs.
function spans(root: Tag) {
  const result = new Map<number, { text: string; link?: Tag }>();
  const pending: { node: Tag; link?: Tag }[] = [{ node: root }];
  let count = 0,
    size = 0;
  while (pending.length) {
    const { node, link } = pending.pop()!;
    if (++count > 12000) return;
    if (node.role === "Figure") continue;
    const children = node.children ?? [];
    if (pending.length + children.length + count > 12000) return;
    if (
      node.role === "Span" &&
      node.alt &&
      children.length === 1 &&
      children[0].type === "content"
    ) {
      const id = children[0].id?.match(/_mc(\d+)$/)?.[1];
      size += node.alt.length;
      if (!id || result.has(+id) || size > 120000 || node.alt.length > 2048)
        return;
      result.set(+id, { text: node.alt, link });
    }
    for (const child of children)
      pending.push({ node: child, link: node.role === "Link" ? node : link });
  }
  // Avoid requesting an operator list on ordinary image-only pages.
  const text = [...result.values()].map((s) => s.text).join(" ");
  if (
    (text.match(/\b(?:19|20)\d{2}\b/g)?.length ?? 0) >= 3 &&
    (text.match(/(?:^|\s)(?:\[\d{1,3}\]|\d{1,3}[.)])(?=\s)/g)?.length ?? 0) >= 3
  )
    return result;
}

// Stable PDF.js OPS numbers. Restrict this fallback to one axis-aligned
// unit image per marked span, in page coordinates. Never guess a transform.
const SAVE = 10,
  RESTORE = 11,
  TRANSFORM = 12,
  BEGIN = 69,
  MARK = 70,
  END = 71,
  FORM = 74,
  IMAGE = 85;
type Box = { str: string; transform: number[]; width: number; height: number };
async function reconstruct(page: Page, session: PDFReadSession, glyphs: Box[]) {
  const tree = await session.wait(() => page.getStructTree(), "page-tags");
  const text = tree && spans(tree);
  if (!text) return;
  const { fnArray, argsArray } = await session.wait(
    () => page.getOperatorList(),
    "page-images",
  );
  if (fnArray.length > 100000 || fnArray.length !== argsArray.length) return;
  const rows: Box[] = [];
  const images = new Set<number>();
  const stack: (number[] | undefined)[] = [];
  let matrix: number[] | undefined,
    id: number | undefined,
    previousLink: Tag | undefined;
  for (let i = 0; i < fnArray.length; i++) {
    const op = fnArray[i],
      args = argsArray[i];
    if (op === FORM || op === BEGIN) return;
    if (op === MARK) {
      if (id !== undefined) return;
      id = Number.isInteger(args[1]) ? Number(args[1]) : -1;
    } else if (op === END) {
      if (id === undefined) return;
      id = undefined;
    } else if (op === SAVE) stack.push(matrix);
    else if (op === RESTORE) {
      if (!stack.length) return;
      matrix = stack.pop();
    } else if (op === TRANSFORM) {
      if (
        matrix ||
        args.length !== 6 ||
        !args.every(Number.isFinite) ||
        args[1] !== 0 ||
        args[2] !== 0
      )
        return;
      matrix = args as number[];
    } else if (op === IMAGE && id !== undefined && text.has(id)) {
      if (!matrix || images.has(id)) return;
      images.add(id);
      const [width, , , height, x, y] = matrix;
      if (width <= 0 || height < 2 || height > 50) return;
      const span = text.get(id)!;
      const prev = rows.at(-1);
      const gap = prev ? x - prev.transform[4] - prev.width : Infinity;
      if (
        prev &&
        Math.abs(y - prev.transform[5]) < 0.5 &&
        Math.abs(gap) < height &&
        x >= prev.transform[4]
      ) {
        // Adjacent images can split a word or DOI at any character.
        // A symbol from another font can remain in the native text layer.
        // Keep it only when its printed box fits this specific gap.
        const inline =
          gap > 0 && !span.link
            ? glyphs.filter(
                (g) =>
                  g.str.length === 1 &&
                  Math.abs(g.transform[5] - y) < height * 0.4 &&
                  Math.abs(g.transform[4] + g.width - x) < 1 &&
                  g.width < gap + height * 0.5,
              )
            : [];
        const space =
          span.link !== previousLink || (!span.link && gap > -0.22 * height);
        prev.str +=
          (inline.length === 1 ? inline[0].str : space ? " " : "") + span.text;
        prev.width = Math.max(prev.width, x + width - prev.transform[4]);
      } else rows.push({ str: span.text, width, height, transform: matrix });
      previousLink = span.link;
    }
  }
  if (text.size !== images.size || stack.length || id !== undefined) return;
  let run = 0,
    last = 0,
    longest = 0;
  for (const row of rows) {
    row.str = row.str
      .trim()
      .replace(/\s+/g, " ")
      .replace(/^(\d{1,3}\.) \. (?=\p{Lu})/u, "$1 ");
    const label = row.str.match(
      /^(?:\[(\d{1,3})\]|(\d{1,3})[.)])\s*(?=\p{L})/u,
    );
    if (!label) continue;
    const n = Number(label[1] ?? label[2]);
    run = n === last + 1 ? run + 1 : 1;
    last = n;
    longest = Math.max(longest, run);
  }
  if (longest >= 3) return rows;
}

export async function taggedReferenceRows(
  page: Page,
  session: PDFReadSession,
  glyphs: Box[],
) {
  if (!page.getStructTree || !page.getOperatorList) return;
  try {
    return await reconstruct(page, session, glyphs);
  } catch {
    session.check("page-tags");
    return;
  }
}
