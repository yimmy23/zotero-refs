import { el } from "./dom";
import { hueClass } from "./hues";
import type { Hue } from "./hues";
import type { Label, Reading } from "./zest";

/** The ring or dot Zest draws for the reading status of a paper. */
export function statusMark(doc: Document, reading: Reading): HTMLElement {
  const { hue, state, share } = reading;
  const mark = el(doc, "span", `refs-status is-${state} ${hueClass(hue)}`);
  if (state === "reading") mark.style.setProperty("--refs-share", `${share}%`);
  return mark;
}

/** One of the three relations a paper can have to the one in view. */
export const RELATION_HUE = {
  references: "indigo",
  citations: "magenta",
  related: "yellow",
} as const satisfies Record<string, Hue>;

export function relationMark(
  doc: Document,
  relation: keyof typeof RELATION_HUE,
): HTMLElement {
  return el(doc, "span", `refs-dot ${hueClass(RELATION_HUE[relation])}`);
}

/** A short label: dark words on a light ground, never a border. */
export function label(doc: Document, { text, tip, hue, own }: Label) {
  const element = el(doc, "span", `refs-label ${hueClass(hue)}`, text);
  if (tip) element.title = tip;
  // A colour the user gave this label in Zest.
  if (own) {
    element.style.backgroundColor = `rgb(${own.join(" ")} / 22%)`;
    element.style.color = "inherit";
  }
  return element;
}

export const marksCSS = `
.refs-label {
  display: inline-flex;
  box-sizing: border-box;
  flex: none;
  align-items: center;
  max-width: 100%;
  min-height: 18px;
  padding: 1px 6px;
  border-radius: 4px;
  background-color: var(--refs-wash);
  color: var(--refs-ink);
  font-size: var(--refs-font-label);
  font-weight: 500;
  line-height: 16px;
  overflow-wrap: anywhere;
}
.refs-dot { display: inline-block; flex: none; width: 8px; height: 8px; border-radius: 50%; background-color: var(--refs-mark); }
.refs-status {
  display: inline-block;
  box-sizing: border-box;
  flex: none;
  width: 11px;
  height: 11px;
  border: 1.5px solid var(--refs-mark);
  border-radius: 50%;
}
.refs-status.is-reading { background-image: conic-gradient(var(--refs-mark) var(--refs-share, 50%), transparent 0); }
.refs-status.is-read { background-color: var(--refs-mark); }
.refs-status.is-not-reading { border-style: dashed; }
`;
