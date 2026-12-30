/**
 * The colours of labels and marks, the same eleven as in Zest. In one place
 * a colour has one meaning, so a hue is chosen by what it says and never to
 * decorate. Every hue has a solid tone for dots and rings (mark), a light
 * ground (wash) and dark words for that ground (ink), and its own values on
 * a dark window.
 */
const HUES = {
  //        mark       wash       ink        dark: mark, wash, ink
  red: ["#ed6869", "#fee6e5", "#892d30", "#e87876", "#532c2b", "#febcb9"],
  orange: ["#f18f40", "#ffe8d9", "#7a400c", "#ec995d", "#4e321d", "#fbc199"],
  yellow: ["#e8c031", "#fff0c2", "#624f09", "#dfbe54", "#433818", "#e4ce8a"],
  green: ["#61b565", "#d9f6d9", "#2b5e2e", "#73bc75", "#274028", "#addfad"],
  teal: ["#3db3a8", "#d0f6f1", "#045e57", "#54bfb4", "#1a413d", "#96e0d7"],
  blue: ["#3da6de", "#dbf1ff", "#02587d", "#5cb2e3", "#1d3d50", "#a0d8fa"],
  indigo: ["#647ee0", "#e6ecff", "#364998", "#819ae9", "#2d3759", "#bdceff"],
  violet: ["#a080df", "#efe9ff", "#5b3d8e", "#b098e7", "#3d3254", "#d5c5fe"],
  magenta: ["#d178cf", "#fce4fb", "#753275", "#d58ed3", "#492e48", "#efbcec"],
  plum: ["#d36a96", "#fee5ee", "#832d55", "#de7fa5", "#502d3b", "#fdb9d2"],
  gray: ["#97989c", "#ecedef", "#4f5156", "#9d9ea2", "#38393b", "#cecfd3"],
} as const;

export type Hue = keyof typeof HUES;

export const hueClass = (hue: Hue) => `refs-hue-${hue}`;

const rules = (from: 0 | 3) =>
  (Object.keys(HUES) as Hue[])
    .map((hue) => {
      const [mark, wash, ink] = HUES[hue].slice(from);
      return `.${hueClass(hue)} { --refs-mark: ${mark}; --refs-wash: ${wash}; --refs-ink: ${ink}; }`;
    })
    .join("\n");

export const huesCSS = `
${rules(0)}
@media (prefers-color-scheme: dark) {
${rules(3)}
}`;

/**
 * Zest names a label's colour by its light mark. Anything else is a colour
 * the user picked there.
 */
export function hueOf(rgb?: readonly number[]): Hue | undefined {
  if (rgb?.length !== 3) return undefined;
  const hex = `#${rgb.map((part) => part.toString(16).padStart(2, "0")).join("")}`;
  return (Object.keys(HUES) as Hue[]).find((hue) => HUES[hue][0] === hex);
}
