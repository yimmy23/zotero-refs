import { findReaderForItem } from "../model/references";

/** A place on a page, in the coordinates of the PDF. */
export interface PDFPosition {
  /** 0-based. */
  pageIndex: number;
  /** left, bottom, right, top */
  rects: number[][];
}

/** Go to a place in the paper's PDF, opening it first if need be. */
export async function showInPDF(item: Zotero.Item, position: PDFPosition) {
  const location = { position } as any;
  const reader = findReaderForItem(item);
  if (!reader) {
    const file = await item.getBestAttachment();
    if (file && file.isPDFAttachment())
      await Zotero.Reader.open(file.id, location);
    return;
  }
  if (reader.tabID) reader._window?.Zotero_Tabs?.select(reader.tabID);
  else reader._window?.focus();
  await reader.navigate(location);
}
