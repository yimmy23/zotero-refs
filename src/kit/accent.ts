/**
 * The accent is one colour the reader picks, for what can be clicked and for
 * progress. Words and icons take as much of it as they can carry and still be
 * read on every ground they are drawn on; the rest is the colour of the text.
 */
export const DEFAULT_ACCENT = "#3b6fd8";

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

/** The least favourable ground (a row under the pointer) and its text. */
const THEMES = {
  light: { ground: parse("#e6e6e6"), text: parse("#222222") },
  dark: { ground: parse("#3a3a3a"), text: parse("#d8d8d8") },
};

function share(
  accent: RGB,
  { ground, text }: { ground: RGB; text: RGB },
  wanted: number,
  most: number,
) {
  for (let part = most; part > 0; part -= 4) {
    const mixed = accent.map(
      (value, at) => (value * part + text[at] * (100 - part)) / 100,
    ) as unknown as RGB;
    if (contrast(mixed, ground) >= wanted) return `${part}%`;
  }
  return "0%";
}

/** What `accentParts` answers, as the ends of custom properties. */
export const ACCENT_PARTS = [
  "accent",
  "on-accent",
  "word-light",
  "word-dark",
  "icon-light",
  "icon-dark",
] as const;

/** 4.5:1 for words, 3:1 for icons, whatever the accent is. */
export function accentParts(
  accent: string,
): Record<(typeof ACCENT_PARTS)[number], string> {
  const rgb = parse(accent);
  return {
    accent,
    "on-accent": contrast(rgb, [255, 255, 255]) >= 4.5 ? "#fff" : "#10131a",
    "word-light": share(rgb, THEMES.light, 4.5, 84),
    "word-dark": share(rgb, THEMES.dark, 4.5, 84),
    "icon-light": share(rgb, THEMES.light, 3, 100),
    "icon-dark": share(rgb, THEMES.dark, 3, 100),
  };
}

export const isAccent = (value: unknown): value is string =>
  typeof value === "string" && /^#[\da-f]{6}$/i.test(value);
