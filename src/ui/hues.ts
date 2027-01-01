import { HUES, huesCSS as rules, SHADES, type Hue } from "../kit/palette";

/** The colours of labels and marks, the same eleven as in Zest (kit/palette). */
export type { Hue };

export const hueClass = (hue: Hue) => `refs-hue-${hue}`;

export const huesCSS = rules("refs");

/**
 * Zest names a label's colour by its light mark. Anything else is a colour
 * the user picked there.
 */
export function hueOf(rgb?: readonly number[]): Hue | undefined {
  if (rgb?.length !== 3) return undefined;
  const hex = `#${rgb.map((part) => part.toString(16).padStart(2, "0")).join("")}`;
  return HUES.find((hue) => SHADES[hue].light[2] === hex);
}
