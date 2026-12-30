import { config } from "../../package.json";
import { buttonsCSS } from "./buttons";
import { huesCSS } from "./hues";
import { iconsCSS } from "./icons";
import { listboxCSS } from "./listbox";
import { marksCSS } from "./marks";
import { noticesCSS } from "./notices";
import { paperRowCSS } from "./paperRow";
import { zestAccent } from "./zest";

/**
 * One look for everything Refs draws, the same as Zest's.
 *
 * - Words are Zotero's own black or one grey that is dark enough for small
 *   print. Zotero's second grey is not, on the side pane.
 * - The accent is for what can be clicked and for progress, nothing else.
 *   It is Zest's when Zest is installed, so both agree.
 * - Labels take their colours from hues.ts, where one colour has one meaning.
 * - Red says that something failed or was retracted.
 */
const tokensCSS = `
:root {
  --refs-note: color-mix(in srgb, var(--fill-primary, CanvasText) 70%, transparent);
  --refs-accent-wash: color-mix(in srgb, var(--refs-accent) 14%, transparent);
  --refs-accent-word: color-mix(in srgb, var(--refs-accent) var(--refs-word-light), var(--fill-primary, CanvasText));
  --refs-accent-icon: color-mix(in srgb, var(--refs-accent) var(--refs-icon-light), var(--fill-primary, CanvasText));
  --refs-error: #b3363a;
  --refs-raised: #fff;
  --refs-font-control: calc(var(--zotero-font-size, 13px) * .96);
  --refs-font-small: calc(var(--zotero-font-size, 13px) * .923);
  --refs-font-label: calc(var(--zotero-font-size, 13px) * .885);
}
@media (prefers-color-scheme: dark) {
  :root {
    --refs-accent-wash: color-mix(in srgb, var(--refs-accent) 20%, transparent);
    --refs-accent-word: color-mix(in srgb, var(--refs-accent) var(--refs-word-dark), var(--fill-primary, CanvasText));
    --refs-accent-icon: color-mix(in srgb, var(--refs-accent) var(--refs-icon-dark), var(--fill-primary, CanvasText));
    --refs-error: #f0a3a2;
    --refs-raised: rgb(255 255 255 / 16%);
  }
}
@media (prefers-reduced-motion: reduce) {
  .refs-ui, .refs-ui * { animation-duration: 0s !important; transition: none !important; }
}
`;

const ID = `${config.addonRef}-theme`;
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

export function registerTheme(win: Window) {
  const doc = win.document;
  applyAccent(doc);
  if (doc.getElementById(ID)) return;
  const style = doc.createElement("style");
  style.id = ID;
  style.textContent = [
    tokensCSS,
    huesCSS,
    iconsCSS,
    buttonsCSS,
    marksCSS,
    noticesCSS,
    listboxCSS,
    paperRowCSS,
  ].join("\n");
  doc.documentElement?.append(style);
}

export function unregisterTheme(win: Window) {
  const doc = win.document;
  doc.getElementById(ID)?.remove();
  accents.delete(doc);
  const style = (doc.documentElement as HTMLElement | null)?.style;
  for (const key of [
    "accent",
    "on-accent",
    "word-light",
    "word-dark",
    "icon-light",
    "icon-dark",
  ])
    style?.removeProperty(`--refs-${key}`);
}
