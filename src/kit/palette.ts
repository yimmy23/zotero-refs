/**
 * The colours of everything that is labelled: eleven hues, each with a light
 * ground (wash), dark words for that ground (ink) and a solid tone for dots,
 * rings and bars (mark), and its own values for a dark window. In one place a
 * colour has one meaning, so a hue is chosen by what it says.
 */
export const HUES = [
  "red",
  "orange",
  "yellow",
  "green",
  "teal",
  "blue",
  "indigo",
  "violet",
  "magenta",
  "plum",
  "gray",
] as const;
export type Hue = (typeof HUES)[number];

type Shades = [wash: string, ink: string, mark: string];

export const SHADES: Record<Hue, { light: Shades; dark: Shades }> = {
  red: {
    light: ["#fee6e5", "#892d30", "#ed6869"],
    dark: ["#532c2b", "#febcb9", "#e87876"],
  },
  orange: {
    light: ["#ffe8d9", "#7a400c", "#f18f40"],
    dark: ["#4e321d", "#fbc199", "#ec995d"],
  },
  yellow: {
    light: ["#fff0c2", "#624f09", "#e8c031"],
    dark: ["#433818", "#e4ce8a", "#dfbe54"],
  },
  green: {
    light: ["#d9f6d9", "#2b5e2e", "#61b565"],
    dark: ["#274028", "#addfad", "#73bc75"],
  },
  teal: {
    light: ["#d0f6f1", "#045e57", "#3db3a8"],
    dark: ["#1a413d", "#96e0d7", "#54bfb4"],
  },
  blue: {
    light: ["#dbf1ff", "#02587d", "#3da6de"],
    dark: ["#1d3d50", "#a0d8fa", "#5cb2e3"],
  },
  indigo: {
    light: ["#e6ecff", "#364998", "#647ee0"],
    dark: ["#2d3759", "#bdceff", "#819ae9"],
  },
  violet: {
    light: ["#efe9ff", "#5b3d8e", "#a080df"],
    dark: ["#3d3254", "#d5c5fe", "#b098e7"],
  },
  magenta: {
    light: ["#fce4fb", "#753275", "#d178cf"],
    dark: ["#492e48", "#efbcec", "#d58ed3"],
  },
  plum: {
    light: ["#fee5ee", "#832d55", "#d36a96"],
    dark: ["#502d3b", "#fdb9d2", "#de7fa5"],
  },
  gray: {
    light: ["#ecedef", "#4f5156", "#97989c"],
    dark: ["#38393b", "#cecfd3", "#9d9ea2"],
  },
};

/** Ratings, and nothing else, are gold. Red text is for errors only. */
export const GOLD = { light: "#d9982f", dark: "#e0a748" };
export const ERROR = { light: "#b3363a", dark: "#f0a3a2" };

/** Zotero's own text colour, lighter, and still dark enough for small print. */
export const NOTE =
  "color-mix(in srgb, var(--fill-primary, CanvasText) 70%, transparent)";

/** `.zest-hue-red { --zest-wash: …; … }` for both themes. */
export function huesCSS(prefix: string): string {
  const rules = (theme: "light" | "dark") =>
    HUES.map((hue) => {
      const [wash, ink, mark] = SHADES[hue][theme];
      return `.${prefix}-hue-${hue} { --${prefix}-wash: ${wash}; --${prefix}-ink: ${ink}; --${prefix}-mark: ${mark}; }`;
    }).join("\n");
  return `${rules("light")}\n@media (prefers-color-scheme: dark) {\n${rules("dark")}\n}`;
}

/**
 * The icons of the item pane's sections, in the strip beside it and in the
 * headings. Zotero gives each section a colour of its own, and ours are the
 * hues that stay clear of those: its blue, green, yellow, teal, orange and
 * brown. Zotero paints every plugin's icon grey, and grey is what is left
 * should its markup change.
 */
export const SECTION_HUES = {
  references: "magenta",
  reading: "indigo",
  info: "plum",
  annots: "violet",
} as const satisfies Record<string, Hue>;

export function sectionIconsCSS(
  addonRef: string,
  panes: readonly (keyof typeof SECTION_HUES)[],
): string {
  const rules = (theme: "light" | "dark") =>
    panes
      .map((pane) => {
        // Zotero puts the plugin's ID before the pane's
        const ours = `[custom][data-pane^="${addonRef}"][data-pane$="-${pane}"]`;
        const mark = SHADES[SECTION_HUES[pane]][theme][2];
        return `item-pane-sidenav .btn${ours}, collapsible-section${ours} > .head .title::before { fill: ${mark}; stroke: ${mark}; }`;
      })
      .join("\n");
  return `${rules("light")}\n@media (prefers-color-scheme: dark) {\n${rules("dark")}\n}`;
}

/** A picture, not a label: snow on both grounds, and what a snowman wears. */
export const WINTER = {
  light: { flake: "#8fc3e6", bank: "#eaf4fb", edge: "#a9cce3" },
  dark: { flake: "#e4f1fb", bank: "#c9dbe9", edge: "#eef6fc" },
  ball: "#fff",
  line: "#9db4c6",
  coal: "#374151",
  hat: "#667085",
  twig: "#8a6a4f",
};
