import { config } from "../../package.json";
import { ERROR, NOTE, sectionIconsCSS } from "../kit/palette";
import { applyAccent, forgetAccent } from "./accent";
import { buttonsCSS } from "./buttons";
import { cardCSS } from "./card";
import { detailsCSS } from "./details";
import { huesCSS } from "./hues";
import { iconsCSS } from "./icons";
import { listboxCSS } from "./listbox";
import { marksCSS } from "./marks";
import { noticesCSS } from "./notices";
import { paneCSS } from "./pane";
import { paperRowCSS } from "./paperRow";

/**
 * One look for everything Refs draws, the same as Zest's.
 *
 * - Words are Zotero's own black or one grey that is dark enough for small
 *   print. Zotero's second grey is not, on the side pane.
 * - The accent is for what can be clicked and for progress, nothing else.
 *   It is Zest's when Zest is installed, so both agree.
 * - Labels take their colours from kit/palette, where one colour has one meaning.
 * - Red says that something failed or was retracted.
 */
const tokensCSS = `
:root {
  --refs-note: ${NOTE};
  --refs-accent-wash: color-mix(in srgb, var(--refs-accent) 14%, transparent);
  --refs-accent-word: color-mix(in srgb, var(--refs-accent) var(--refs-word-light), var(--fill-primary, CanvasText));
  --refs-accent-icon: color-mix(in srgb, var(--refs-accent) var(--refs-icon-light), var(--fill-primary, CanvasText));
  --refs-error: ${ERROR.light};
  --refs-raised: #fff;
  --refs-card: #fdfdfd;
  --refs-card-edge: rgb(0 0 0 / 16%);
  --refs-card-shadow: rgb(0 0 0 / 18%);
  --refs-font-control: calc(var(--zotero-font-size, 13px) * .96);
  --refs-font-small: calc(var(--zotero-font-size, 13px) * .923);
  --refs-font-label: calc(var(--zotero-font-size, 13px) * .885);
}
@media (prefers-color-scheme: dark) {
  :root {
    --refs-accent-wash: color-mix(in srgb, var(--refs-accent) 20%, transparent);
    --refs-accent-word: color-mix(in srgb, var(--refs-accent) var(--refs-word-dark), var(--fill-primary, CanvasText));
    --refs-accent-icon: color-mix(in srgb, var(--refs-accent) var(--refs-icon-dark), var(--fill-primary, CanvasText));
    --refs-error: ${ERROR.dark};
    --refs-raised: rgb(255 255 255 / 16%);
    --refs-card: #2c2c2c;
    --refs-card-edge: rgb(255 255 255 / 18%);
    --refs-card-shadow: rgb(0 0 0 / 55%);
  }
}
@media (prefers-reduced-motion: reduce) {
  .refs-ui, .refs-ui * { animation-duration: 0s !important; transition: none !important; }
}
`;

const ID = `${config.addonRef}-theme`;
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
    detailsCSS,
    cardCSS,
    paneCSS,
    sectionIconsCSS(config.addonRef, ["references"]),
  ].join("\n");
  doc.documentElement?.append(style);
}

export function unregisterTheme(win: Window) {
  const doc = win.document;
  doc.getElementById(ID)?.remove();
  forgetAccent(doc);
}
