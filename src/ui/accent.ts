import {
  ACCENT_PARTS,
  accentParts,
  DEFAULT_ACCENT,
  isAccent,
} from "../kit/accent";
import { zestAccent } from "./zest";

/**
 * The colour for what can be clicked and for progress. It is Zest's when
 * Zest is installed. Words and icons take as much of it as they can carry
 * and still be read on every ground that Refs draws on.
 */

/** The accent each window was last drawn with. */
const accents = new WeakMap<Document, string>();

/** Follow the accent the user has chosen, wherever Refs is about to draw. */
export function applyAccent(doc: Document) {
  const picked = zestAccent();
  const accent = isAccent(picked) ? picked : DEFAULT_ACCENT;
  if (accents.get(doc) === accent) return;
  accents.set(doc, accent);
  const { style } = doc.documentElement as HTMLElement;
  for (const [part, value] of Object.entries(accentParts(accent)))
    style.setProperty(`--refs-${part}`, value);
}

export function forgetAccent(doc: Document) {
  accents.delete(doc);
  const style = (doc.documentElement as HTMLElement | null)?.style;
  for (const part of ACCENT_PARTS) style?.removeProperty(`--refs-${part}`);
}
