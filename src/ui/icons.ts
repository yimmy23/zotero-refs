import { config, version } from "../../package.json";

/**
 * A picture that Zotero draws and that has to be a file. Zotero keeps pictures
 * by their address, so the version is part of it: without that, an update could
 * go on showing the old ones.
 */
export const iconFile = (path: string) =>
  `chrome://${config.addonRef}/content/icons/${path}?${version}`;

/** Line icons on a 16 px grid, as thin as Zotero's own. */
const PATHS = {
  back: "M9.5 5L6.5 8l3 3",
  book: "M8 4.5C6.5 3.3 4.5 3 2.5 3v9c2 0 4 .3 5.5 1.5C9.5 12.3 11.5 12 13.5 12V3c-2 0-4 .3-5.5 1.5zM8 4.5v9",
  check: "M3.5 8.5l3 3 6-7",
  close: "M4.5 4.5l7 7M11.5 4.5l-7 7",
  copy: "M5.5 5.5h7v7h-7zM3.5 10.5v-7h7",
  down: "M5 6.5L8 9.5l3-3",
  edit: "M3 13l.7-2.9 7-7 2.2 2.2-7 7z",
  filter: "M3 4.5h10M5 8h6M7 11.5h2",
  folder: "M2.5 4.5h4l1.5 1.5h5.5v7h-11z",
  gear: "M10 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0M8 2.5v2M8 11.5v2M2.5 8h2M11.5 8h2M4.1 4.1l1.4 1.4M10.5 10.5l1.4 1.4M11.9 4.1l-1.4 1.4M5.5 10.5l-1.4 1.4",
  import: "M8 3v7M5 7.5L8 10.5l3-3M3.5 12.5h9",
  info: "M13.5 8a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0M8 7.3v3.4M8 5.2h.01",
  library: "M2.5 13h11M4 13V7M8 13V7M12 13V7M2.5 6.5L8 3l5.5 3.5z",
  link: "M6.7 9.3l2.6-2.6M7.3 5l1.5-1.5a2.6 2.6 0 0 1 3.7 3.7L11 8.7M8.7 11l-1.5 1.5a2.6 2.6 0 0 1-3.7-3.7L5 7.3",
  list: "M3 4.5h10M3 8h10M3 11.5h10",
  more: "M4 8h.01M8 8h.01M12 8h.01",
  next: "M3 8h9.5M9 4.5L12.5 8 9 11.5",
  page: "M4 2.5h5l3 3v8H4zM9 2.5v3h3M6 8h4M6 10.5h4",
  plus: "M8 3.5v9M3.5 8h9",
  quote:
    "M6.5 8.5h-4v-4h4v4c0 1.9-.9 3-2.5 3.6M13.5 8.5h-4v-4h4v4c0 1.9-.9 3-2.5 3.6",
  refresh: "M13 8a5 5 0 1 1-1.6-3.7M13 2.5v3h-3",
  reveal: "M2.5 3.5h11v9h-11zM6 3.5v9M8 6.5h3.5M8 9h3.5",
  right: "M6.5 5L9.5 8l-3 3",
  search: "M11 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M10 10l3 3",
  sort: "M5 3.5v9M3 10.5l2 2 2-2M11 12.5v-9M9 5.5l2-2 2 2",
  undo: "M5.5 4L3 6.5 5.5 9M3 6.5h6a3.2 3.2 0 0 1 0 6.4H6",
  warning: "M8 3l5.5 10h-11zM8 6.8v3M8 11.4h.01",
  web: "M9 3h4v4M13 3L7.5 8.5M11 9.5V13H3V5h3.5",
  workbench: "M2.5 3.5h11v9h-11zM2.5 6.2h11M6 6.2v6.3",
} as const;

export type IconName = keyof typeof PATHS;

const SVG = "http://www.w3.org/2000/svg";

/** A list shows hundreds of them, and a copy is made much faster. */
const drawn = new WeakMap<Document, Map<IconName, Element>>();

/** An icon in the colour of the words around it. */
export function icon(doc: Document, name: IconName): Element {
  let icons = drawn.get(doc);
  if (!icons) drawn.set(doc, (icons = new Map()));
  let first = icons.get(name);
  if (!first) icons.set(name, (first = draw(doc, name)));
  return first.cloneNode(true) as Element;
}

function draw(doc: Document, name: IconName): Element {
  const svg = doc.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("class", `refs-icon refs-icon-${name}`);
  svg.setAttribute("aria-hidden", "true");
  const path = doc.createElementNS(SVG, "path");
  path.setAttribute("d", PATHS[name]);
  svg.append(path);
  return svg;
}

/**
 * The same icon as an image, for native menus. An image can't take the
 * colour of the menu's words, so it brings a tone for light and for dark.
 */
export function iconURL(name: IconName): string {
  const svg = `<svg xmlns="${SVG}" width="16" height="16" viewBox="0 0 16 16"><style>path{fill:none;stroke:#4a4a4a;stroke-linecap:round;stroke-linejoin:round${name === "more" ? ";stroke-width:2" : ""}}@media (prefers-color-scheme:dark){path{stroke:#d5d5d5}}</style><path d="${PATHS[name]}"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export const iconsCSS = `
.refs-icon {
  display: block;
  flex: none;
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.refs-icon-more { stroke-width: 2; }
`;
