import { config } from "../../package.json";

/**
 * One stylesheet for all plugin UI, injected per main window.
 *
 * Design rules (keep them, they are what makes the panes look native):
 * - Zotero CSS variables only (--fill-*, --color-*, --zotero-font-size);
 *   never hardcode greys. Light/dark then come for free.
 * - Icons are context-fill/context-stroke SVGs; the element carrying them
 *   sets `-moz-context-properties` and the fill/stroke color.
 * - Base text inherits Zotero's item-pane size (13px by default); secondary
 *   text is one notch smaller via calc(var(--zotero-font-size) * .923).
 * - Everything inside a section is inset 12px like Zotero's own lists.
 * - `.references-button` must set background-COLOR, never the `background`
 *   shorthand: the shorthand resets background-image and blanks the icons.
 */
export function registerStyles(win: Window) {
  const doc = win.document;
  const id = `${config.addonRef}-styles`;
  if (doc.getElementById(id)) return;
  const style = doc.createElement("style");
  style.id = id;
  const icons = `chrome://${config.addonRef}/content/icons`;
  style.textContent = `
    /* ---------- accent ----------
       Refs' own accent, shared with Zest: a light GitHub green. Zotero's
       --color-accent is the system selection blue, so the plugin draws its
       own surfaces from these tokens instead. --refs-accent-strong mixes
       toward the theme's text colour, so it darkens on light and lightens
       on dark and stays readable in both. */
    :root {
      --refs-accent: #40c463;
      --refs-accent-strong: color-mix(in srgb, var(--refs-accent) 72%, var(--fill-primary, #000));
      --refs-accent-wash: color-mix(in srgb, var(--refs-accent) 26%, transparent);
    }
    .references-panel {
      display: flex;
      flex-direction: column;
      width: 100%;
      --refs-font-secondary: calc(var(--zotero-font-size, 13px) * .923);
    }
    .references-panel { box-sizing: border-box; min-width: 0; padding: 8px 10px 12px 12px; gap: 8px; }
    /* Native collapsible sections keep their body in the layout while closed.
       Remove only our panel's vertical inset in that state; the native head,
       transition and horizontal alignment remain owned by Zotero. */
    collapsible-section:not([open]) > [data-type="body"].references-panel { padding-block: 0; }
    .references-panel > * { min-width: 0; }

    /* ---------- toolbar ---------- */
    .references-toolbar {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      padding: 0;
      min-height: 24px;
    }
    .references-count {
      font-size: var(--refs-font-secondary);
      color: var(--fill-secondary);
      cursor: default;
      user-select: none;
      flex: 1 1 auto;
      min-width: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .references-count:empty { display: none; }

    .references-button {
      box-sizing: border-box;
      font-size: var(--refs-font-secondary);
      padding: 3px 8px;
      border-radius: 5px;
      border: 1px solid var(--fill-quinary);
      background-color: transparent;
      color: inherit;
      cursor: pointer;
    }
    .references-button:hover { background-color: var(--fill-quinary); }
    .references-button:active { background-color: var(--fill-quarternary); }
    .references-button:disabled { opacity: .5; cursor: default; }

    .references-icon-button {
      appearance: none;
      box-sizing: border-box;
      flex: 0 0 20px;
      width: 20px;
      min-width: 20px;
      height: 20px;
      margin: 0;
      padding: 0;
      border: none;
      border-radius: 4px;
      background-color: transparent;
      background-position: center;
      background-repeat: no-repeat;
      background-size: 16px 16px;
      -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity;
      fill: var(--fill-secondary);
      stroke: var(--fill-secondary);
    }
    button.references-icon-button:hover { background-color: var(--fill-quinary); }
    button.references-icon-button:active { background-color: var(--fill-quarternary); }
    .references-icon-refresh { background-image: url("${icons}/refresh.svg"); }
    .references-icon-import  { background-image: url("${icons}/import.svg"); }
    .references-icon-more    { background-image: url("${icons}/more.svg"); }

    /* entries only the online list has */
    .references-apitag {
      display: inline-block;
      padding: 0 4px;
      border-radius: 4px;
      font-size: calc(var(--refs-font-secondary) * .9);
      font-weight: 600;
      color: var(--refs-accent-strong);
      background-color: var(--refs-accent-wash);
    }

    /* ---------- search ---------- */
    .references-search {
      display: flex;
      align-items: center;
      border: 1px solid var(--fill-quinary);
      border-radius: 5px;
      padding: 2px 7px;
      margin: 0;
      min-height: 26px;
      background-color: var(--material-background);
    }
    .references-search:focus-within {
      border-color: transparent;
      box-shadow: 0 0 0 2px var(--color-focus-border, var(--fill-secondary));
    }
    .references-search input {
      border: none;
      outline: none;
      background: transparent;
      color: inherit;
      width: 100%;
      font-size: inherit;
    }

    /* ---------- rows ---------- */
    .references-list {
      display: flex;
      flex-direction: column;
      overflow-y: auto;
      max-height: 600px;
      container-type: inline-size;
    }
    .references-row {
      display: flex;
      align-items: flex-start;
      gap: 6px;
      padding: 5px 4px;
      border-radius: 5px;
      cursor: default;
    }
    .references-row:hover, .references-row.active {
      background-color: var(--fill-quinary);
    }
    .references-row .cell-icon {
      flex: 0 0 16px;
      width: 16px;
      height: 16px;
      margin-top: 1px;
    }
    .references-row-label {
      flex: 1;
      font-size: inherit;
      line-height: 1.4;
      word-break: break-word;
      user-select: none;
      /* The hover card and the details button show the whole citation. */
      display: -webkit-box;
      -webkit-line-clamp: 4;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .references-row.compact .references-row-label { -webkit-line-clamp: 2; }
    .references-related-row {
      display: grid;
      grid-template-columns: 16px minmax(0, 1fr) auto;
      column-gap: 6px;
      row-gap: 2px;
    }
    .references-related-reason {
      grid-column: 2;
      font-size: .85em;
      color: var(--fill-secondary);
      line-height: 1.45;
      overflow-wrap: anywhere;
    }
    .references-related-status {
      color: var(--fill-secondary);
      font-size: .9em;
      line-height: 1.5;
      margin: 0 2px 6px;
      overflow-wrap: anywhere;
    }
    .references-related-status:empty { display: none; }
    .references-related-panel .references-toolbar > .references-count {
      flex: 1 1 auto;
      padding-bottom: 0;
    }
    .references-retracted {
      display: inline-block;
      vertical-align: 1px;
      padding: 0 5px;
      border-radius: 4px;
      font-size: calc(var(--zotero-font-size, 13px) * .77);
      font-weight: 600;
      letter-spacing: .02em;
      color: #fff;
      background-color: #c8102e;
    }
    /* One narrow column, so the citation keeps the width of the pane. The
       details button appears with the row, like Zotero's own row buttons. */
    .references-row-actions {
      display: flex;
      flex: 0 0 20px;
      flex-direction: column;
      gap: 1px;
    }
    /* A wide pane has short rows: side by side, the buttons add no height. */
    @container (min-width: 440px) {
      .references-row-actions { flex: 0 0 41px; flex-direction: row-reverse; justify-content: flex-start; }
    }
    .references-related-row > .references-row-actions { grid-row: 1 / span 2; grid-column: 3; }
    .references-row-details { opacity: 0; background-image: url("${icons}/info.svg"); }
    .references-row:is(:hover, :focus-within, .active) .references-row-details { opacity: 1; }
    .references-row-action[data-state="import"] { background-image: url("${icons}/plus.svg"); }
    .references-row-action[data-state="relate"] { background-image: url("${icons}/link.svg"); }
    .references-row-action[data-state="unlink"] { background-image: url("${icons}/minus.svg"); }
    .references-row-action[data-state="busy"] { background-image: url("${icons}/refresh.svg"); opacity: .4; }
    .references-row-action[data-state="unlink"]:hover { fill: var(--accent-red); stroke: var(--accent-red); }
    .references-row-edit {
      flex: 1;
      font-size: inherit;
      background: var(--material-background);
      color: inherit;
      border: 1px solid var(--fill-quinary);
      border-radius: 4px;
    }

    /* ---------- graph ---------- */
    .references-graph-legend {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 2px 10px;
      font-size: var(--refs-font-secondary);
      color: var(--fill-secondary);
      padding: 0 1px 4px 1px;
      user-select: none;
    }
    .references-graph-legend-entry {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      max-width: 100%;
      white-space: normal;
      overflow-wrap: anywhere;
    }
    .references-graph-legend-dot {
      flex-shrink: 0;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      display: inline-block;
    }
    .references-graph-legend-hint { color: var(--fill-tertiary); min-width: 0; overflow-wrap: anywhere; }
    .references-graph-container {
      box-sizing: border-box;
      width: 100%;
      height: 380px;
      overflow: hidden;
      border: 1px solid var(--fill-quinary);
      border-radius: 10px;
      position: relative;
    }
    .references-graph-tip {
      font-size: var(--refs-font-secondary);
      color: var(--fill-secondary);
      padding: 3px 1px;
      min-height: 1.2em;
    }
    .references-toolbar > .references-count { flex-basis: 100%; font-variant-numeric: tabular-nums; }
    .references-actions { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; width: 100%; }
    .references-labeled-button { display: inline-flex; align-items: center; justify-content: center; gap: 4px; min-height: 26px; max-height: none; font: inherit; font-size: var(--refs-font-secondary); white-space: nowrap; margin: 0; }
    .references-labeled-button > .references-icon-button { flex: 0 0 16px; width: 16px; height: 16px; }
    .references-more { margin-inline-start: auto; }
    .references-help { background: var(--fill-quinary); padding: 6px 8px; border-radius: 5px; line-height: 1.5; margin: 0; font-size: .92em; white-space: pre-line; }
    .references-help button { float: right; cursor: pointer; color: inherit; border: none; background: transparent; font: inherit; padding: 0 5px; }
    .references-help button:hover { background: var(--fill-quarternary); }
    .references-ranks { display:flex; gap:5px; flex-wrap:wrap; }
    .references-ranks span { padding:1px 6px; font-size:.9em; line-height:1.5; border-radius:4px; overflow-wrap:anywhere; }
    .references-search input { min-width: 0; margin: 0; padding: 0; }
    .references-search-clear { font: inherit; border: 0; border-radius: 4px; background-color: transparent; color: var(--fill-secondary); width: 24px; height: 24px; cursor: pointer; padding: 0; }
    .references-search[hidden], .references-search-clear[hidden], .references-row[hidden] { display: none; }
    .references-filter-count { font-size: var(--refs-font-secondary); color: var(--fill-secondary); white-space: nowrap; font-variant-numeric: tabular-nums; }
    .references-empty { padding: 4px 0; line-height: 1.5; color: var(--fill-secondary); }
    .references-row-label, .references-row > .cell-icon { opacity: var(--refs-row-opacity, 1); }
    .references-row:focus-within .references-row-label, .references-row:hover .references-row-label { opacity: 1; }
    .references-row:focus-within { background-color: var(--fill-quinary); }
    .references-row-label { min-width: 0; }
    .references-row-edit { box-sizing: border-box; min-width: 0; padding: 4px 6px; line-height: 1.4; }
    .references-load-more { align-self: flex-start; min-height: 26px; max-height: none; margin: 0; }
    .references-panel :is(button, summary, select, textarea, [role="button"]):focus-visible,
    .references-popup-container :is(button, [tabindex]):focus-visible { outline: 2px solid var(--color-focus-border, var(--fill-secondary)); outline-offset: 1px; }
    .references-popup-container { box-sizing: border-box; padding: 5px; border: 1px solid var(--fill-quarternary); border-radius: 8px; box-shadow: 0 6px 24px color-mix(in srgb, var(--fill-primary) 16%, transparent); max-width: calc(100vw - 24px); max-height: min(720px, calc(100vh - 24px)); overflow: hidden; }
    .references-popup-container #content-container { min-height: 0; min-width: 0; width: 100%; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; scrollbar-width: thin; border-radius: 5px; }
    .references-popup-tip { display: flex; flex-direction: column; gap: 14px; min-width: 0; padding: 12px 13px; }
    .references-popup-container .title { display: block; color: #2270d9; margin: 0; font-size: 1.16em; font-weight: 650; line-height: 1.45; overflow-wrap: anywhere; }
    .references-popup-container .descriptions { display: flex; flex-direction: column; gap: 6px; }
    .references-popup-detail { display: grid; grid-template-columns: minmax(0, 6em) minmax(0, 1fr); align-items: baseline; gap: 4px 9px; min-width: 0; }
    .references-popup-caption { font-size: .78em; line-height: 1.4; font-weight: 600; color: color-mix(in srgb, currentColor 62%, transparent); }
    .references-popup-detail-value { font-size: .93em; line-height: 1.55; overflow-wrap: anywhere; cursor: pointer; border-radius: 3px; }
    .references-popup-detail-value:hover { text-decoration: underline; text-decoration-color: var(--fill-quarternary); text-underline-offset: 3px; }
    .references-popup-container .tags { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; }
    .references-popup-chip { font: inherit; font-size: .82em; min-height: 26px; max-width: 100%; overflow-wrap: anywhere; line-height: 1.4; appearance: none; box-sizing: border-box; display: inline-flex; align-items: center; margin: 0; padding: 0 8px; border: 1px solid transparent; border-radius: 5px; background-color: color-mix(in srgb, currentColor 7%, transparent); color: inherit; cursor: default; user-select: text; }
    .references-popup-chip.is-action { cursor: pointer; user-select: none; }
    .references-popup-chip.is-action:hover { background-color: color-mix(in srgb, currentColor 14%, transparent); }
    .references-popup-body { display: flex; flex-direction: column; gap: 7px; padding-top: 12px; border-top: 1px solid var(--fill-quinary); }
    .references-popup-body-heading { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; justify-content: space-between; }
    .references-popup-body-label { display: flex; flex-wrap: wrap; align-items: baseline; gap: 7px; }
    .references-popup-inline-source { font-size: .75em; line-height: 1.4; color: color-mix(in srgb, currentColor 55%, transparent); }
    .references-popup-body-actions { display: flex; flex-wrap: wrap; gap: 4px; }
    .references-popup-text-action { appearance: none; font: inherit; font-size: .78em; line-height: 1.4; padding: 3px 6px; margin: 0; border: 1px solid var(--fill-quinary); border-radius: 5px; background-color: transparent; color: inherit; cursor: pointer; }
    .references-popup-text-action:hover, .references-popup-text-action[aria-pressed="true"] { background-color: var(--fill-quinary); }
    .references-popup-text-action:disabled { opacity: .55; cursor: progress; }
    .references-popup-container .abstract { display: block; font-size: 1em; line-height: 1.75; text-align: start; white-space: pre-wrap; overflow-wrap: anywhere; }
    .references-popup-container .abstract p { margin: 0; }
    .references-popup-container .abstract p + p { margin-top: .9em; }
    .references-abstract-heading { display: block; margin-bottom: .2em; font-size: .9em; font-weight: 600; line-height: 1.5; color: inherit; }
    .references-popup-provenance { display: flex; flex-direction: column; gap: 5px; border-top: 1px solid var(--fill-quinary); padding-top: 10px; }
    .references-popup-provenance-links { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: center; }
    .references-popup-source-link { appearance: none; font: inherit; font-size: .78em; line-height: 1.6; border: 0; padding: 0; margin: 0; background-color: transparent; color: color-mix(in srgb, currentColor 72%, transparent); overflow-wrap: anywhere; }
    button.references-popup-source-link { cursor: pointer; text-decoration: underline; text-decoration-color: var(--fill-quarternary); text-underline-offset: 3px; }
    button.references-popup-source-link:hover { color: inherit; text-decoration-color: currentColor; }
    @media (prefers-color-scheme: dark) { .references-popup-container .title { color: #7fb0ff; } }
    @media (max-width: 420px) { .references-popup-tip { padding: 9px; gap: 12px; } }
    @media (prefers-reduced-motion: reduce) { .references-popup-container, .references-popup-container * { transition: none !important; } }
  `;
  doc.documentElement?.appendChild(style);
}

export function unregisterStyles(win: Window) {
  win.document.getElementById(`${config.addonRef}-styles`)?.remove();
}
