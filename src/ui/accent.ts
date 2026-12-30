import { zestAccent } from "./zest";

/**
 * The colour for what can be clicked and for progress. It is Zest's when
 * Zest is installed. Words and icons take as much of it as they can carry
 * and still be read on every ground that Refs draws on.
 */
const ACCENT = "#3b6fd8";

/** The accent each window was last drawn with. */
const accents = new WeakMap<Document, string>();

type RGB = readonly [number, number, number];

const parse = (hex: string) =>
  [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as unknown as RGB;

const luminance = (color: RGB) => {
  const [r, g, b] = color.map((value) => {
    const part = value / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: RGB, b: RGB) => {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
};

/**
 * How much accent a word or an icon can carry and still be seen: the rest is
 * the colour of the text around it. `ground` is the least favourable one that
 * Refs draws on, a row under the pointer.
 */
function share(
  accent: RGB,
  text: RGB,
  ground: RGB,
  wanted: number,
  most = 100,
) {
  for (let part = most; part > 0; part -= 4) {
    const mixed = accent.map(
      (value, at) => (value * part + text[at] * (100 - part)) / 100,
    ) as unknown as RGB;
    if (contrast(mixed, ground) >= wanted) return `${part}%`;
  }
  return "0%";
}

/** Follow the accent the user has chosen, wherever Refs is about to draw. */
export function applyAccent(doc: Document) {
  const accent = zestAccent() ?? ACCENT;
  if (accents.get(doc) === accent) return;
  accents.set(doc, accent);
  const rgb = parse(accent);
  // What Zotero's text colours come to on these grounds.
  const [light, onLight]: RGB[] = [parse("#e6e6e6"), parse("#222222")];
  const [dark, onDark]: RGB[] = [parse("#3a3a3a"), parse("#d8d8d8")];
  const style = (doc.documentElement as HTMLElement).style;
  const set = (key: string, value: string) =>
    style.setProperty(`--refs-${key}`, value);
  set("accent", accent);
  set("on-accent", contrast(rgb, [255, 255, 255]) >= 4.5 ? "#fff" : "#10131a");
  set("word-light", share(rgb, onLight, light, 4.5, 84));
  set("word-dark", share(rgb, onDark, dark, 4.5, 84));
  set("icon-light", share(rgb, onLight, light, 3));
  set("icon-dark", share(rgb, onDark, dark, 3));
}

const PARTS = [
  "accent",
  "on-accent",
  "word-light",
  "word-dark",
  "icon-light",
  "icon-dark",
];

export function forgetAccent(doc: Document) {
  accents.delete(doc);
  const style = (doc.documentElement as HTMLElement | null)?.style;
  for (const key of PARTS) style?.removeProperty(`--refs-${key}`);
}
