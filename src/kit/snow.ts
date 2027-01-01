import type { Feature } from "./features";
import { fireworks } from "./fireworks";
import { GOLD, SHADES, WINTER } from "./palette";

/**
 * Winter: snow falls over the library for a moment when a window opens. It
 * stays on the ground until the pointer sweeps it away, and a snowman stays in
 * the corner. A click on that one brings more snow and fireworks.
 *
 * Nothing of it takes part in the layout or can be in the way of a click,
 * except the snowman. The flakes are only moved and faded, which the graphics
 * card does by itself. All a script does meanwhile is to let the snow on the
 * ground grow, a few times a second.
 */

/** Each plugin has its switch, and the two always say the same. */
const PREFS = ["extensions.zotero.zest.snow", "extensions.zotero.refs.snow"];
/** ms from the opening of a window, which has enough to do until then */
const SETTLED = 2_000;

/** From 20 December to the end of January. */
export const isWinter = (date: Date) =>
  date.getMonth() === 0 || (date.getMonth() === 11 && date.getDate() >= 20);

const ID = "kit-winter";
const SVG = "http://www.w3.org/2000/svg";
/** ms until the last flake is down */
const SNOWFALL = 15_000;
const MOST_FLAKES = 130;
/** the ground: its most height, and from one place on it to the next, in px */
const BANK = 24;
const GRAIN = 5;
/** how far the pointer sweeps to each side */
const BROOM = 16;
/** ms from one layer to the next while it snows */
const LAYER = 300;
const FIRE = [
  "red",
  "orange",
  "yellow",
  "green",
  "teal",
  "blue",
  "violet",
  "magenta",
] as const;

const colors = (theme: "light" | "dark") =>
  [
    ...Object.entries(WINTER[theme]),
    ...FIRE.map((hue) => [`fire-${hue}`, SHADES[hue][theme][2]]),
    ["fire-gold", GOLD[theme]],
  ]
    .map(([name, color]) => `--${name}: ${color};`)
    .join(" ");

const CSS = `
#${ID} { position: fixed; inset: 0; z-index: 1000; overflow: hidden; contain: strict; pointer-events: none; ${colors("light")} }
#${ID}[hidden] { display: none; }
#${ID} > i { position: absolute; top: 0; left: 0; border-radius: 50%; background-color: var(--flake); opacity: 0; }
#${ID} > svg.kit-flake { position: absolute; top: 0; left: 0; fill: none; stroke: var(--flake); stroke-width: 1.3; stroke-linecap: round; opacity: 0; }
#${ID} > button { appearance: none; position: absolute; inset-block-end: 6px; inset-inline-end: 3px; width: 31px; min-width: 0; height: 40px; min-height: 0; margin: 0; padding: 0; border: 0; border-radius: 6px; background: none; cursor: default; pointer-events: auto; transform-origin: 50% 100%; }
#${ID} > button:focus-visible { outline: 2px solid AccentColor; }
#${ID} > button > svg { display: block; width: 31px; height: 40px; }
#${ID} > svg.kit-bank { position: absolute; inset-inline-start: 0; inset-block-end: 0; width: 100%; height: ${BANK}px; fill: var(--bank); stroke: var(--edge); stroke-width: 1; }
@media (prefers-color-scheme: dark) { #${ID} { ${colors("dark")} } }
`;

/**
 * The snow that stays on the ground: how high it lies, every few px from one
 * side to the other. It grows while flakes fall and is swept aside by the
 * pointer, which pushes a part of it on.
 */
export class Bank {
  private readonly full: number[] = [];
  readonly heights: number[] = [];

  constructor(readonly width: number) {
    // Three long waves that never meet look like drifts.
    const from = Math.random() * 100;
    for (let i = 0; i <= Math.ceil(width / GRAIN) + 1; i++) {
      const at = from + i * GRAIN;
      this.full.push(
        10 +
          2.6 * Math.sin(at / 97) +
          1.8 * Math.sin(at / 41) +
          0.8 * Math.sin(at / 13),
      );
      this.heights.push(0);
    }
  }

  /** `share` of what a whole snowfall brings */
  grow(share: number) {
    this.full.forEach((full, i) => {
      if (this.heights[i] < full)
        this.heights[i] = Math.min(full, this.heights[i] + full * share);
    });
  }

  /** From one place to another; says whether there was any snow. */
  sweep(from: number, to: number): boolean {
    const [left, right] = from < to ? [from, to] : [to, from];
    let taken = 0;
    this.heights.forEach((height, i) => {
      const x = i * GRAIN;
      if (!height || x < left - BROOM || x > right + BROOM) return;
      taken += height;
      this.heights[i] = 0;
    });
    if (!taken) return false;
    // What is pushed on lies as a small heap before the broom.
    const ahead = Math.round(
      (to + (to < from ? -1 : 1) * (BROOM + 12)) / GRAIN,
    );
    for (let step = -2; step <= 2; step++) {
      const i = ahead + step;
      if (this.heights[i] !== undefined)
        this.heights[i] = Math.min(
          BANK - 4,
          this.heights[i] + (taken * 0.3 * (3 - Math.abs(step))) / 9,
        );
    }
    return true;
  }

  path(): string {
    const ground = BANK + 2;
    return `M-2 ${ground}${this.heights
      .map(
        (height, i) =>
          `L${i * GRAIN} ${height ? (BANK + 1 - height).toFixed(1) : ground}`,
      )
      .join("")}L${this.width + 2} ${ground}z`;
  }
}

/** Two balls of snow, a hat, a scarf and a carrot. */
const SNOWMAN: Array<[tag: string, attributes: Record<string, string>]> = [
  ["path", { d: "M7 24L1.5 19.5M24 24l5.5-5", stroke: WINTER.twig }],
  ["circle", { cx: "15.5", cy: "29", r: "9.8" }],
  ["circle", { cx: "15.5", cy: "15.5", r: "7" }],
  ["path", { d: "M9 7.8h13", stroke: WINTER.hat, "stroke-width": "2.2" }],
  ["path", { d: "M11.3 1.5h8.4v6h-8.4z", fill: WINTER.hat, stroke: "none" }],
  ["path", { d: "M11.3 5.2h8.4v2h-8.4z", fill: "{scarf}", stroke: "none" }],
  [
    "path",
    {
      d: "M10 20.6q5.5 2.9 11 0M19 21.8l1.4 5.2",
      stroke: "{scarf}",
      "stroke-width": "2.8",
    },
  ],
  [
    "path",
    {
      d: "M12.8 14h.01M18.2 14h.01M15.5 28h.01M15.5 32h.01",
      stroke: WINTER.coal,
      "stroke-width": "1.8",
    },
  ],
  [
    "path",
    {
      d: "M15.2 15.4l5.6 1.3-5.6 1.1z",
      fill: SHADES.orange.light[2],
      stroke: "none",
    },
  ],
];

function draw(
  doc: Document,
  size: string,
  parts: Array<[string, Record<string, string>]>,
) {
  const svg = doc.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", size);
  svg.setAttribute("aria-hidden", "true");
  for (const [tag, attributes] of parts) {
    const part = doc.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(attributes))
      part.setAttribute(name, value.replace("{scarf}", SHADES.red.light[2]));
    svg.append(part);
  }
  return svg;
}

function flake(doc: Document) {
  const d =
    "M8 1v14M1.9 4.5l12.2 7M14.1 4.5l-12.2 7M6.3 2.3L8 4l1.7-1.7M6.3 13.7L8 12l1.7 1.7";
  const svg = draw(doc, "0 0 16 16", [["path", { d }]]);
  svg.setAttribute("class", "kit-flake");
  return svg;
}

export interface Winter {
  /** out of sight while something is read */
  show(on: boolean): void;
  end(): void;
}

/** Undefined when the other plugin has already brought it to this window. */
export function bringWinter(
  win: Window,
  options: {
    /** what the snowman says when pointed at */
    wish: string;
    /** the way to be rid of it */
    menu?(event: MouseEvent): void;
  },
): Winter | undefined {
  const doc = win.document;
  if (doc.getElementById(ID)) return undefined;
  const root = doc.createElement("div");
  root.id = ID;
  const style = doc.createElement("style");
  style.textContent = CSS;
  const snowman = doc.createElement("button");
  snowman.type = "button";
  snowman.title = options.wish;
  snowman.setAttribute("aria-label", options.wish);
  snowman.tabIndex = -1;
  const figure = draw(doc, "0 0 31 40", SNOWMAN);
  for (const [name, value] of Object.entries({
    fill: WINTER.ball,
    stroke: WINTER.line,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
  }))
    figure.setAttribute(name, value);
  snowman.append(figure);
  const line = doc.createElementNS(SVG, "path");
  const ground = doc.createElementNS(SVG, "svg");
  ground.setAttribute("class", "kit-bank");
  ground.setAttribute("aria-hidden", "true");
  ground.append(line);
  root.append(style, snowman, ground);
  doc.documentElement!.append(root);

  const between = (least: number, most: number) =>
    least + Math.random() * (most - least);
  const moving = new Set<Animation>();
  /** Move something once; it is gone when it has arrived. */
  const send = (
    node: Element,
    frames: Array<Record<string, string | number>>,
    timing: KeyframeAnimationOptions,
  ) => {
    root.append(node);
    const animation = node.animate(frames, timing);
    moving.add(animation);
    animation.onfinish = animation.oncancel = () => {
      moving.delete(animation);
      node.remove();
    };
  };
  const still = () =>
    !root.animate ||
    doc.hidden ||
    !!win.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

  let bank = new Bank(win.innerWidth);
  let layers = 0;
  let growing: number | undefined;
  const paint = () => line.setAttribute("d", bank.path());
  /** So much more snow on the ground; with 1 all of it is there. */
  const lie = (share: number) => {
    bank.grow(share);
    if (growing !== undefined && (share === 1 || --layers <= 0)) {
      win.clearInterval(growing);
      growing = undefined;
    }
    paint();
  };
  const gather = () => {
    if (still()) return lie(1);
    layers = Math.ceil(SNOWFALL / LAYER);
    growing ??= win.setInterval(() => lie(LAYER / SNOWFALL), LAYER);
  };
  let endFireworks: (() => void) | undefined;
  const calm = () => {
    for (const animation of [...moving]) animation.cancel();
    endFireworks?.();
    if (growing !== undefined) lie(1);
  };

  let last: number | undefined;
  const swept = (event: Event) => {
    const { clientX: x, clientY: y } = event as MouseEvent;
    const from = last ?? x;
    // Most of the time the pointer is somewhere else.
    last = y > win.innerHeight - BANK && !root.hidden ? x : undefined;
    if (last === undefined || !bank.sweep(from, x)) return;
    paint();
    if (still()) return;
    for (let i = 0; i < 3; i++) {
      const puff = doc.createElement("i");
      const size = between(2, 5);
      puff.style.cssText = `width: ${size}px; height: ${size}px`;
      const aside = between(-22, 22) + Math.sign(x - from) * 16;
      const at = (share: number, up: number) =>
        `translate(${x + aside * share}px, ${win.innerHeight - 6 - up}px)`;
      send(
        puff,
        [
          { transform: at(0, 0), opacity: 0.9 },
          { transform: at(0.6, between(12, 26)), opacity: 0.9 },
          { transform: at(1, 0), opacity: 0 },
        ],
        { duration: between(350, 600), easing: "ease-out" },
      );
    }
  };
  /** The snow reaches from side to side, also of a window that grew. */
  const resized = () => {
    if (win.innerWidth === bank.width) return;
    const { heights } = bank;
    bank = new Bank(win.innerWidth);
    bank.heights.forEach((_none, i, all) => {
      all[i] = heights[Math.floor((i * heights.length) / all.length)];
    });
    paint();
  };
  function snow() {
    gather();
    if (still()) return;
    const { innerWidth: width, innerHeight: height } = win;
    const count = Math.min(MOST_FLAKES, Math.round(width / 10));
    for (let i = 0; i < count; i++) {
      // What is near is larger, clearer and faster.
      const near = Math.random();
      const crystal = i % 5 === 0;
      const size = crystal ? 10 + near * 7 : 3 + near * 4;
      const node = crystal ? flake(doc) : doc.createElement("i");
      (node as HTMLElement).style.cssText =
        `width: ${size}px; height: ${size}px`;
      const fall = 10_500 - near * 4_500;
      const from = between(-40, width);
      const drift = between(10, 60);
      const sway = between(8, 26) * (i % 2 ? 1 : -1);
      const turn = crystal ? between(-200, 200) : 0;
      const opacity = 0.45 + near * 0.5;
      const at = (share: number, aside: number) =>
        `translate(${from + drift * share + aside}px, ${-20 + (height + 40) * share}px) rotate(${turn * share}deg)`;
      send(
        node,
        [
          { transform: at(0, 0), opacity },
          { transform: at(0.25, sway), opacity },
          { transform: at(0.5, 0), opacity },
          { transform: at(0.75, -sway), opacity },
          { transform: at(1, 0), opacity: opacity * 0.4 },
        ],
        {
          duration: fall,
          delay: between(0, SNOWFALL - fall),
          easing: "linear",
        },
      );
    }
  }

  function fire() {
    endFireworks?.();
    if (still()) return;
    const style = win.getComputedStyle(root)!;
    const color = (hue: string) =>
      style.getPropertyValue(`--fire-${hue}`).trim();
    const { left, top, width } = snowman.getBoundingClientRect();
    endFireworks = fireworks(
      win,
      root,
      [left + width / 2, top],
      FIRE.map(color),
      color("gold"),
    );
  }

  const clicked = (event: Event) => {
    event.stopPropagation();
    calm();
    if (!still())
      snowman.animate(
        [
          { transform: "none" },
          { transform: "scale(1.12, .84)", offset: 0.25 },
          { transform: "translateY(-9px) scale(.95, 1.06)", offset: 0.55 },
          { transform: "none" },
        ],
        { duration: 520, easing: "ease-out" },
      );
    snow();
    fire();
  };
  const menu = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
    options.menu?.(event as MouseEvent);
  };
  const hidden = () => {
    if (doc.hidden) calm();
  };
  snowman.addEventListener("click", clicked);
  snowman.addEventListener("contextmenu", menu);
  doc.addEventListener("visibilitychange", hidden);
  win.addEventListener("mousemove", swept, { capture: true, passive: true });
  win.addEventListener("resize", resized);
  snow();
  return {
    show(on) {
      root.hidden = !on;
      if (!on) calm();
    },
    end() {
      doc.removeEventListener("visibilitychange", hidden);
      win.removeEventListener("mousemove", swept, true);
      win.removeEventListener("resize", resized);
      calm();
      root.remove();
    },
  };
}

/**
 * In every main window while it is winter and switched on. When both plugins
 * are there, the first one to come brings it and the other leaves it alone.
 */
export function winter(options: {
  wish(): string;
  /** a menu with the one line that switches it off */
  menu(win: Window, event: MouseEvent, off: () => void): void;
}): Feature {
  const windows = new Map<Window, { timer?: number; winter?: Winter }>();
  const wanted = () =>
    PREFS.every((name) => Zotero.Prefs.get(name, true) !== false);
  const say = (on: boolean) => {
    for (const name of PREFS)
      if (Zotero.Prefs.get(name, true) !== on) Zotero.Prefs.set(name, on, true);
  };
  const look = (win: Window) => {
    const type = String((win as any).Zotero_Tabs?.selectedType ?? "");
    windows.get(win)?.winter?.show(!/^(reader|note)/.test(type));
  };
  const leave = (win: Window) => {
    const place = windows.get(win);
    if (!place) return;
    win.clearTimeout(place.timer);
    place.winter?.end();
    place.timer = place.winter = undefined;
  };
  const arrange = (win: Window, wait: number) => {
    const place = windows.get(win);
    if (!place) return;
    if (!wanted() || !isWinter(new Date())) return leave(win);
    if (place.winter || place.timer) return;
    place.timer = win.setTimeout(() => {
      place.timer = undefined;
      if (!windows.has(win) || !wanted()) return;
      place.winter = bringWinter(win, {
        wish: options.wish(),
        menu: (event) => options.menu(win, event, () => say(false)),
      });
      look(win);
    }, wait);
  };
  return {
    id: "winter",
    start() {
      // One that was installed later has not heard of it yet.
      if (!wanted()) say(false);
      const observers = PREFS.map((name) =>
        Zotero.Prefs.registerObserver(
          name,
          () => {
            say(Zotero.Prefs.get(name, true) !== false);
            for (const win of windows.keys()) arrange(win, 0);
          },
          true,
        ),
      );
      const tabs = Zotero.Notifier.registerObserver(
        {
          notify: (event: string) => {
            if (event === "select") for (const win of windows.keys()) look(win);
          },
        },
        ["tab"],
      );
      return () => {
        for (const id of observers) Zotero.Prefs.unregisterObserver(id);
        Zotero.Notifier.unregisterObserver(tabs);
      };
    },
    window(main) {
      const win = main as unknown as Window;
      windows.set(win, {});
      arrange(win, SETTLED);
      return () => {
        leave(win);
        windows.delete(win);
      };
    },
  };
}
