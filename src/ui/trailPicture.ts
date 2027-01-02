import type { RefItem } from "../core/types";
import { keysOf, workOf } from "../core/workKeys";
import { arcs } from "../model/arcs";
import { cardBeside, clamp, HALO, namesOf, pathOf, px } from "../model/chart";
import type {
  Chart,
  Curve,
  Dot,
  Lettering,
  Link,
  Name,
  Spot,
} from "../model/chart";
import { mentionsOf } from "../model/mentions";
import type { Scene } from "../model/scene";
import { levelsFor, starMap } from "../model/starMap";
import type { Years } from "../model/years";
import { roughWidth, shortNumber } from "../utils/format";
import { guard } from "../utils/guard";
import { getString } from "../utils/locale";
import { clearTimeout, setTimeout } from "../utils/window";
import { el, freshID, take } from "./dom";
import { hueClass } from "./hues";
import { RELATION_HUE } from "./marks";
import { authorYear, journalOf, printedOf, titleOf } from "./paperText";

const SVG = "http://www.w3.org/2000/svg";
/** A click that slips a little is not a drag. */
const SLIP = 4;
/** So near to a paper, in px, the pointer means it. */
const NEAR = 7;
/** With more arcs than this nobody sees one of them. */
const MOST_ARCS = 1200;
/** With more papers than this nothing flies about. */
const MANY = 300;
/** The lines of more papers than this get fainter, or they are a surface. */
const FEW = 100;
/** The line of the disc that stands for the paper itself. */
const OWN_LINE = 6;
const LONGEST_NAME = 24;
/** So much wider are bold letters. */
const BOLD = 1.07;
/** One name for so many square pixels. */
const ROOM_FOR_NAME = 9000;
/** The height without any papers. */
const LOWEST = 120;
/** Where nothing has a size, as in tests. */
const USUAL = { width: 860, height: 700 };

export const VIEWS = ["stars", "arcs"] as const;
export type View = (typeof VIEWS)[number];

export interface PictureState extends Scene {
  view: View;
  years?: Years;
  chosen?: RefItem;
  /** Some of it is still on its way. */
  busy: boolean;
}

export interface PictureHost {
  /** Without a paper: nothing is chosen any more. */
  pick(dot?: Dot): void;
  open(dot: Dot): void;
  menu(dot: Dot, event: MouseEvent): void;
  /** Look at these years alone; at all of them without any. */
  limit(years?: Years): void;
}

type Star = Spot;
/** An SVG element, which Gecko's types do not know has a style. */
type Mark = Element & { style: CSSStyleDeclaration };

/** Lists are read in steps, each with new objects for the same papers. */
const nameOf = (ref: RefItem) => keysOf(workOf(ref))[0] ?? printedOf(ref);

/**
 * The papers around one paper as a picture, in one of two forms: 星图 and
 * 弧线. It is beside the table, which has everything for the keyboard and for
 * screen readers.
 *
 * What lies behind, the lines, those of the paper the pointer is on, and the
 * papers are four layers. So pointing at a paper redraws a few lines only.
 */
export class TrailPicture {
  readonly element: HTMLElement;
  private readonly back: Element;
  private readonly lines: Element;
  private readonly lit: Element;
  private readonly front: Element;
  private readonly band: Element;
  private readonly names: Element;
  private readonly probe: Element;
  private readonly tip: HTMLElement;
  private readonly marks = new Map<RefItem, Mark>();
  private readonly widths = new Map<string, number>();
  private readonly paint = freshID("star");
  private state?: PictureState;
  private chart?: Chart;
  private spots = new Map<Dot, Star>();
  private links = new Map<Dot, Link[]>();
  private laid = "";
  /** What the names and lines on screen were drawn for. */
  private marked?: { at: number; years: string };
  private height = 0;
  private timer?: number;
  private readonly room?: ResizeObserver;
  /** The paper the pointer is on in the table. */
  private beside?: RefItem;
  private drag?: {
    from: number;
    to: number;
    x: number;
    pointer: number;
    moved: boolean;
  };
  /** The click that ends a drag means nothing else. */
  private dragged = false;
  /** The paper the pointer is on here. The tip is about it. */
  private under?: Star;

  constructor(
    private readonly doc: Document,
    private readonly host: PictureHost,
  ) {
    const layer = (name: string, ...children: Element[]) =>
      this.node("svg", { class: `refs-picture-${name}` }, ...children);
    this.band = this.node("g", {});
    this.names = this.node("g", { class: "refs-picture-names" });
    this.probe = this.node("text", { visibility: "hidden" });
    this.back = this.node("g", {});
    this.lines = layer("lines");
    this.lit = layer("lit");
    this.front = layer("stars", this.names, this.probe);
    this.tip = el(doc, "div", "refs-picture-tip");
    this.tip.hidden = true;
    this.element = el(
      doc,
      "div",
      "refs-picture",
      layer("back", this.defs(), this.back, this.band),
      this.lines,
      this.lit,
      this.front,
      this.tip,
    );
    this.element.setAttribute("aria-hidden", "true");
    const Observer = doc.defaultView?.ResizeObserver;
    this.room = Observer && new Observer(() => this.soon());
    this.room?.observe(this.element);
    if (doc.body) this.room?.observe(doc.body);
    const on = <E extends Event>(type: string, listen: (event: E) => void) =>
      this.element.addEventListener(type, (event: Event) => listen(event as E));
    on<PointerEvent>("pointerdown", (event) => this.down(event));
    on<PointerEvent>("pointermove", (event) => this.move(event));
    on<PointerEvent>("pointerup", (event) => this.up(event));
    on("pointercancel", () => this.stop());
    on("pointerleave", () => this.point(undefined));
    on<MouseEvent>("click", (event) => this.click(event));
    on<MouseEvent>("dblclick", (event) => {
      const star = this.near(event);
      if (!star?.dot.relation) return;
      take(event);
      this.host.open(star.dot);
    });
    on<MouseEvent>("contextmenu", (event) => {
      take(event);
      this.stop();
      const star = this.near(event);
      if (star?.dot.relation) this.host.menu(star.dot, event);
    });
  }

  dispose() {
    clearTimeout(this.timer);
    this.room?.disconnect();
  }

  show(state: PictureState) {
    // Another paper, another picture: it may be lower again.
    if (state.own.ref !== this.state?.own.ref) {
      this.height = 0;
      this.point(undefined);
    }
    this.state = state;
    this.draw();
  }

  /** Zotero's letters have another size now. */
  resized() {
    this.widths.clear();
    this.laid = "";
    this.soon();
  }

  /** Light up a paper, and everything that cites it or that it cites. */
  light(ref?: RefItem) {
    if (ref === this.beside) return;
    this.beside = ref;
    this.shine();
  }

  /** However often its size changes, and however fast the pointer is. */
  private soon() {
    this.timer ??= setTimeout(
      guard("trail.picture", () => {
        this.timer = undefined;
        this.draw();
      }),
      30,
    );
  }

  // ---------- drawing ----------

  private node(
    tag: string,
    attributes: Record<string, string | number>,
    ...children: Array<Node | string>
  ): Element {
    const element = this.doc.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(attributes))
      element.setAttribute(name, String(value));
    element.append(...children);
    return element;
  }

  /** What was before on the left, what came of it on the right. */
  private defs() {
    const stops = (hue: "references" | "citations", ...at: number[]) =>
      this.node("stop", {
        offset: at[0],
        "stop-opacity": at[1] ?? 1,
        class: hueClass(RELATION_HUE[hue]),
      });
    const glow = (hue: "references" | "citations", cx: number) =>
      this.node(
        "radialGradient",
        { id: `${this.paint}-${hue}`, cx, cy: 0.45, r: 0.62 },
        stops(hue, 0, 1),
        stops(hue, 1, 0),
      );
    const both = (name: string, from: number, to: number) =>
      this.node(
        "linearGradient",
        { id: `${this.paint}-${name}` },
        stops("references", from),
        stops("citations", to),
      );
    return this.node(
      "defs",
      {},
      both("own", 0.1, 0.9),
      both("mix", 0, 1),
      glow("references", 0.3),
      glow("citations", 0.72),
    );
  }

  private letters(): Lettering {
    const win = this.doc.defaultView;
    const { widths, probe } = this;
    const size = parseFloat(win?.getComputedStyle(probe)?.fontSize ?? "");
    return {
      size: size > 6 ? size : 11.5,
      width: (text) => {
        let width = widths.get(text);
        if (width === undefined) {
          probe.textContent = text;
          const measured = (
            probe as unknown as SVGTextContentElement
          ).getComputedTextLength?.();
          width = measured || roughWidth(text) * (size || 11.5);
          probe.textContent = "";
          if (widths.size > 2000) widths.clear();
          widths.set(text, width);
        }
        return width;
      },
    };
  }

  /**
   * Enough for so many papers, and never more than a part of the page. Both
   * views have the same height: what is below stays where it is.
   */
  private heightFor({ dots }: PictureState) {
    const page = this.element.closest(".refs-trail")?.clientHeight;
    const most = Math.max(LOWEST, (page || USUAL.height) * 0.42);
    const wanted = LOWEST + 17 * Math.sqrt(dots.length);
    // While lists arrive it only grows: what is below doesn't go up and down.
    this.height = Math.min(most, Math.max(this.height, wanted));
    return Math.round(this.height);
  }

  private draw() {
    const { state, element } = this;
    // Out of sight nothing is done. It is drawn when it comes back.
    const width = element.clientWidth || (this.room ? 0 : USUAL.width);
    if (!state || !width) return;
    const { view, own, dots, links, busy } = state;
    element.classList.toggle("is-busy", busy);
    const letters = this.letters();
    const height = this.heightFor(state);
    const now = JSON.stringify([
      view,
      width,
      height,
      letters.size,
      links.length,
      [own, ...dots].map(({ ref, relation, year, cited, weight }) => [
        relation,
        year,
        cited,
        weight,
        ref.authors?.[0],
      ]),
    ]);
    const drawn = new Set(this.chart?.spots.map(({ dot }) => dot.ref));
    if (
      now !== this.laid ||
      [own, ...dots].some(({ ref }) => !drawn.has(ref))
    ) {
      this.marked = undefined;
      this.arrange(state, { width, height, letters });
      this.laid = now;
    } else this.adopt(state);
    this.mark(state, letters);
    this.shine();
  }

  /** The same papers, told once more: what was laid out stays. */
  private adopt({ own, dots, links }: PictureState) {
    const spots = this.chart?.spots ?? [];
    const places = new Map(spots.map((spot) => [spot.dot.ref, spot]));
    for (const dot of [own, ...dots]) {
      const spot = places.get(dot.ref)!;
      spot.dot = dot;
      this.marks.get(dot.ref)!.classList.toggle("is-held", dot.held);
    }
    this.connect(links);
  }

  private connect(links: PictureState["links"]) {
    this.spots = new Map(this.chart?.spots.map((spot) => [spot.dot, spot]));
    this.links = new Map();
    for (const link of links)
      for (const dot of [link.from, link.to]) {
        const some = this.links.get(dot);
        if (some) some.push(link);
        else this.links.set(dot, [link]);
      }
  }

  private arrange(
    { view, own, dots, links }: PictureState,
    page: { width: number; height: number; letters: Lettering },
  ) {
    const { width, height, letters } = page;
    const numbers = levelsFor([own, ...dots]).map((count) =>
      letters.width(shortNumber(count)),
    );
    const axis = letters.size + 5;
    const chart = (this.chart =
      view === "stars"
        ? starMap(own, dots, {
            ...page,
            gutter: axis + Math.max(letters.width("?"), ...numbers) + 7,
          })
        : arcs(own, dots, page));
    const { style } = this.element;
    style.height = `${height}px`;
    const faint = Math.min(1, Math.sqrt(FEW / dots.length));
    style.setProperty("--refs-faint", faint.toFixed(2));
    this.element.classList.toggle("is-many", dots.length > MANY);
    this.element.classList.toggle("is-arcs", view === "arcs");
    this.connect(links);

    const { ground, years, marks, levels, uncounted } = chart;
    const first = view === "stars" ? (years[0]?.left ?? 0) : 0;
    const text = (
      x: number,
      y: number,
      words: string,
      anchor = "middle",
      more = {},
    ) =>
      this.node(
        "text",
        { x: px(x), y: px(y), "text-anchor": anchor, ...more },
        words,
      );
    const line = (x1: number, y1: number, x2: number, y2: number) =>
      this.node("line", {
        class: "refs-picture-grid",
        x1: px(x1),
        y1: px(y1),
        x2: px(x2),
        y2: px(y2),
      });
    const small = letters.size;
    this.back.replaceChildren(
      ...(["references", "citations"] as const).map((hue) =>
        this.node("rect", {
          class: "refs-picture-glow",
          x: first,
          width: Math.max(0, width - first),
          height: ground,
          fill: `url(#${this.paint}-${hue})`,
        }),
      ),
      ...(view === "stars"
        ? years.map(({ left }) => line(left, 0, left, ground))
        : years.map(({ left, right }) =>
            line(left + 1, ground, right - 1, ground),
          )),
      ...levels.flatMap(({ count, y }) => [
        line(first, y, width, y),
        text(first - 5, y + small * 0.35, shortNumber(count), "end"),
      ]),
      ...(uncounted === undefined
        ? []
        : [text(first - 5, uncounted + small * 0.35, "?", "end")]),
      ...(levels.length
        ? [
            text(0, 0, getString("trail-axis"), "middle", {
              transform: `translate(${px(small * 0.9)} ${px(ground / 2)}) rotate(-90)`,
            }),
          ]
        : []),
      ...marks.map(({ year, x }) =>
        text(x, ground + small * 1.2, String(year), "middle", {
          ...(year === own.year && { class: "refs-picture-own-year" }),
        }),
      ),
    );

    this.place(chart.spots);
    // It may have moved away from under the tip.
    this.tip.hidden = true;
  }

  /** Papers that stay move to their new place, the others come and go. */
  private place(spots: readonly Star[]) {
    const { marks } = this;
    const home = spots.find(({ dot }) => !dot.relation)!;
    const shown = new Set(spots.map(({ dot }) => dot.ref));
    const left = new Map<string, RefItem>();
    for (const ref of marks.keys())
      if (!shown.has(ref)) left.set(nameOf(ref), ref);
    for (const spot of spots) {
      const { ref, relation } = spot.dot;
      const before = marks.has(ref) ? ref : left.size && left.get(nameOf(ref));
      let star = before ? marks.get(before) : undefined;
      if (before && star) {
        left.delete(nameOf(before));
        marks.delete(before);
      } else {
        star = this.node("g", {}) as Mark;
        // It comes out of the paper itself.
        star.style.setProperty(
          "--refs-from",
          `${px(home.x)}px, ${px(home.y)}px`,
        );
        // None covers another, so their order means nothing. One that is
        // put in again would jump to its place instead of moving there.
        this.front.insertBefore(star, this.names);
      }
      marks.set(ref, star);
      // The trail goes on from a paper that was one of many before.
      if (!star.firstChild || star.classList.contains("is-own") === !!relation)
        star.replaceChildren(...this.discs(spot));
      star.setAttribute("class", this.classOf(spot));
      star.style.transform = `translate(${px(spot.x)}px, ${px(spot.y)}px)`;
      if (!relation)
        star.firstElementChild!.setAttribute("r", px(spot.r + HALO));
      // Half of its line is outside.
      const inner = spot.r - (relation ? 0.75 : OWN_LINE / 2);
      star.lastElementChild!.setAttribute("r", px(inner));
    }
    for (const [ref, star] of marks)
      if (!shown.has(ref)) {
        star.remove();
        marks.delete(ref);
      }
  }

  private discs({ dot }: Star) {
    if (dot.relation) return [this.node("circle", { class: "refs-star-disc" })];
    const paint = `url(#${this.paint}-own)`;
    return [
      this.node("circle", { class: "refs-star-halo", fill: paint }),
      this.node("circle", {
        class: "refs-star-disc",
        style: `stroke: ${paint}`,
      }),
    ];
  }

  private classOf({ dot }: Star) {
    return [
      "refs-star",
      dot.relation ? hueClass(RELATION_HUE[dot.relation]) : "is-own",
      dot.held && "is-held",
    ]
      .filter(Boolean)
      .join(" ");
  }

  private isAside({ relation, year }: Dot) {
    const { years } = this.state!;
    return !!years && !!relation && (year < years[0] || year > years[1]);
  }

  /** What changes with a click or a drag: years, names and lines. */
  private mark({ years, chosen, view }: PictureState, letters: Lettering) {
    const { chart, drag } = this;
    if (!chart) return;
    const shown = drag?.moved ? this.between(drag.from, drag.to) : years;
    this.band.replaceChildren();
    const rooms = chart.years.filter(
      ({ year }) => shown && year >= shown[0] && year <= shown[1],
    );
    if (rooms.length)
      this.band.append(
        this.node("rect", {
          class: "refs-picture-years",
          x: px(rooms[0].left),
          width: px(rooms.at(-1)!.right - rooms[0].left),
          height: px(chart.ground),
          rx: 3,
        }),
      );
    const at = chart.spots.findIndex(({ dot }) => dot.ref === chosen);
    const last = this.marked;
    const now = { at, years: String(years) };
    if (last?.at === at && last.years === now.years) return;
    this.marked = now;
    // They fade in with a new picture, and not with every click.
    for (const layer of [this.lines, this.names])
      layer.classList.toggle("is-new", !last);
    this.drawNames(view, letters, chart.spots[at]);
    if (last?.years === now.years) return;
    for (const { dot } of chart.spots)
      this.marks.get(dot.ref)!.classList.toggle("is-aside", this.isAside(dot));
    this.drawLines();
  }

  private drawNames(view: View, letters: Lettering, chosen?: Star) {
    const chart = this.chart!;
    const isStrong = (spot: Star) => spot === chosen || !spot.dot.relation;
    const named = (spot: Star) => {
      const { authors, year } = spot.dot.ref;
      const full = authors?.[0] && year ? authorYear(spot.dot.ref) : "";
      const text = full.length > LONGEST_NAME ? "" : full;
      const wide = letters.width(text) * (isStrong(spot) ? BOLD : 1);
      return { spot, text, wide };
    };
    const first = chosen ? [chosen] : [];
    const names =
      view === "arcs"
        ? this.nameAbove(chosen, letters)
        : namesOf(
            chart,
            [
              ...chart.spots.filter(({ dot }) => !dot.relation),
              ...first,
              ...chart.spots
                .filter((spot) => spot !== chosen && !this.isAside(spot.dot))
                .filter(({ dot }) => dot.relation)
                .sort(
                  (a, b) =>
                    (b.dot.cited ?? 0) * (1 + b.dot.weight) -
                    (a.dot.cited ?? 0) * (1 + a.dot.weight),
                ),
            ].map(named),
            letters.size,
            Math.round((chart.width * chart.height) / ROOM_FOR_NAME),
          );
    this.names.replaceChildren(
      ...names.map(({ spot, text, x, y }) => {
        const name = this.node(
          "text",
          {
            class: `refs-picture-name${isStrong(spot) ? " is-strong" : ""}`,
            x: px(x),
            y: px(y),
          },
          text,
        );
        name.setAttribute("data-star", String(chart.spots.indexOf(spot)));
        return name;
      }),
    );
  }

  /** In a row there is only room for the name of the chosen paper. */
  private nameAbove(chosen: Star | undefined, letters: Lettering): Name[] {
    const text = chosen?.dot.relation && authorYear(chosen.dot.ref);
    if (!chosen || !text) return [];
    const wide = letters.width(text) * BOLD;
    const { width, spots } = this.chart!;
    const own = spots.find(({ dot }) => !dot.relation)!;
    return [
      {
        spot: chosen,
        text,
        x: clamp(chosen.x - wide / 2, 2, width - wide - 2),
        y: own.y - own.r - 9,
      },
    ];
  }

  /** The lines that are there all the time. */
  private drawLines() {
    const { state, links } = this;
    const { view, own } = state!;
    const lines: Element[] = [];
    const draw = (a: Dot, b: Dot, paint: object) => {
      if (this.isAside(a) || this.isAside(b)) return;
      for (const curve of this.curves(a, b))
        lines.push(this.node("path", { ...paint, d: pathOf(curve) }));
    };
    if (view === "arcs") {
      const others = [...new Set([...links.values()].flat())]
        .filter(({ from, to }) => from !== own && to !== own)
        .sort((a, b) => b.to.weight - a.to.weight)
        .slice(0, MOST_ARCS);
      for (const { from, to } of others) {
        // From what was before to what came of it, as on the paper itself.
        const mixed =
          from.relation === "citations" && to.relation === "references";
        draw(from, to, {
          class: `refs-picture-weave ${hueClass(RELATION_HUE[to.relation!])}`,
          ...(mixed && { style: `stroke: url(#${this.paint}-mix)` }),
        });
      }
      for (const { from, to } of links.get(own) ?? []) {
        const other = from === own ? to : from;
        draw(from, to, {
          class: `refs-picture-arc ${hueClass(RELATION_HUE[other.relation!])}`,
        });
      }
    } else
      for (const dot of state!.dots)
        draw(own, dot, {
          class: `refs-picture-ray ${hueClass(RELATION_HUE[dot.relation!])}`,
        });
    this.lines.replaceChildren(...lines);
  }

  /** One line, or none to a paper that isn't drawn. */
  private curves(a: Dot, b: Dot): Curve[] {
    const [from, to] = [this.spots.get(a), this.spots.get(b)];
    return from && to ? [this.chart!.curve(from, to)] : [];
  }

  /** The lines of one paper, in the colours of what it cites and who cites it. */
  private shine() {
    const { state, chart, element, drag } = this;
    if (!state || !chart) return;
    const find = (ref?: RefItem) =>
      ref && chart.spots.find(({ dot }) => dot.ref === ref);
    const star = drag?.moved
      ? undefined
      : (find(this.under?.dot.ref ?? this.beside) ?? find(state.chosen));
    const chosen = find(state.chosen);
    const near = new Set<Dot>();
    const lines: Element[] = [];
    // Of the paper itself all lines are there already.
    const dot = star?.dot.relation ? star.dot : undefined;
    if (dot) {
      near.add(dot);
      const related = dot.relation === "related" && state.own;
      if (related && state.view === "stars") near.add(related);
      for (const { from, to } of this.links.get(dot) ?? []) {
        near.add(from).add(to);
        const hue = RELATION_HUE[from === dot ? "references" : "citations"];
        for (const curve of this.curves(from, to))
          lines.push(
            this.node("path", { class: hueClass(hue), d: pathOf(curve) }),
          );
      }
    }
    this.lit.replaceChildren(...lines);
    element.classList.toggle("is-lit", !!dot);
    for (const spot of chart.spots) {
      const { classList } = this.marks.get(spot.dot.ref)!;
      classList.toggle("is-near", near.has(spot.dot));
      classList.toggle("is-chosen", spot === chosen && !!spot.dot.relation);
    }
    for (const name of this.names.children)
      name.classList.toggle(
        "is-near",
        near.has(chart.spots[Number(name.getAttribute("data-star"))].dot),
      );
  }

  // ---------- pointer ----------

  private placeOf(event: MouseEvent) {
    const { left, top } = this.element.getBoundingClientRect();
    return { x: event.clientX - left, y: event.clientY - top };
  }

  /** Small papers are hard to hit: close by is enough. */
  private near(event: MouseEvent): Star | undefined {
    const { x, y } = this.placeOf(event);
    let found: Star | undefined;
    let least = NEAR;
    for (const spot of this.chart?.spots ?? []) {
      const away = Math.hypot(spot.x - x, spot.y - y) - spot.r;
      if (away >= least) continue;
      least = away;
      found = spot;
    }
    return found;
  }

  private yearAt(event: MouseEvent): number {
    const { x } = this.placeOf(event);
    const years = this.chart?.years ?? [];
    const away = ({ left, right }: (typeof years)[number]) =>
      Math.max(left - x, x - right, 0);
    return years.reduce(
      (best, room) => (away(room) < away(best) ? room : best),
      years[0],
    ).year;
  }

  private between = (a: number, b: number): Years => (a < b ? [a, b] : [b, a]);

  private down(event: PointerEvent) {
    this.dragged = false;
    if (event.button || !this.chart?.years.length) return;
    const from = this.yearAt(event);
    const { clientX: x, pointerId: pointer } = event;
    this.drag = { from, to: from, x, pointer, moved: false };
  }

  private move(event: PointerEvent) {
    // A menu can keep to itself that the button was let go.
    if (this.drag && !(event.buttons & 1)) this.stop();
    const { drag } = this;
    if (!drag || drag.pointer !== event.pointerId)
      return this.point(this.near(event));
    if (!drag.moved && Math.abs(event.clientX - drag.x) <= SLIP) return;
    if (!drag.moved) {
      drag.moved = true;
      this.element.setPointerCapture?.(event.pointerId);
      this.point(undefined);
    }
    drag.to = this.yearAt(event);
    this.soon();
  }

  private up(event: PointerEvent) {
    const { drag } = this;
    if (!drag || drag.pointer !== event.pointerId) return;
    const years = drag.moved && this.between(drag.from, this.yearAt(event));
    this.drag = undefined;
    if (!years) return;
    this.dragged = true;
    this.host.limit(years);
  }

  private stop() {
    if (!this.drag) return;
    this.drag = undefined;
    this.soon();
  }

  private click(event: MouseEvent) {
    // The second click of a double click opens the paper.
    if (this.dragged || event.button || event.detail > 1) return;
    const { state } = this;
    const star = this.near(event);
    if (!state) return;
    if (star?.dot.relation) this.host.pick(star.dot);
    else if (star || state.chosen) this.host.pick();
    else if (state.years) this.host.limit();
  }

  private point(star?: Star) {
    const { tip } = this;
    if (star === this.under) return;
    this.under = star;
    this.element.classList.toggle("is-pointed", !!star);
    this.shine();
    if (!star) {
      tip.hidden = true;
      return;
    }
    const { dot } = star;
    const { ref, relation, cited, held } = dot;
    const mentions = relation === "references" && mentionsOf(ref);
    const links = this.links.get(dot) ?? [];
    const citing = links.filter(({ to }) => to === dot);
    const facts = [
      authorYear(ref),
      journalOf(ref),
      cited === undefined
        ? getString("trail-uncounted")
        : getString("row-cited", { args: { count: cited } }),
      // That the paper itself cites its references goes without saying.
      relation &&
        citing.length > (relation === "references" ? 1 : 0) &&
        getString("trail-linked", { args: { count: citing.length } }),
      mentions && getString("row-mentions", { args: { count: mentions } }),
      relation && getString(held ? "trail-held" : "trail-absent"),
    ];
    tip.replaceChildren(
      el(this.doc, "b", "", titleOf(ref) ?? printedOf(ref)),
      el(
        this.doc,
        "span",
        "",
        ref.retracted &&
          el(
            this.doc,
            "span",
            "refs-picture-retracted",
            `${getString("retracted-badge")} · `,
          ),
        facts.filter(Boolean).join(" · "),
      ),
    );
    tip.hidden = false;
    const [left, top] = cardBeside(
      star,
      { wide: tip.offsetWidth, high: tip.offsetHeight },
      // It may cover the bar above and the list below.
      [0, -44, this.element.clientWidth, this.height + 150],
      links.flatMap(({ from, to }) => this.curves(from, to)),
    );
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
  }
}

export const trailPictureCSS = `
.refs-picture { position: relative; z-index: 1; direction: ltr; touch-action: none; user-select: none; }
.refs-picture.is-pointed { cursor: pointer; }
.refs-picture > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.refs-picture text { fill: var(--refs-note); font-size: var(--refs-font-label); font-variant-numeric: tabular-nums; }
.refs-picture stop { stop-color: var(--refs-mark); }
.refs-picture-glow { opacity: .1; }
.refs-picture-grid { stroke: var(--fill-quinary); }
.refs-picture.is-arcs .refs-picture-grid { stroke: var(--fill-quarternary); stroke-width: 1.5; }
.refs-picture .refs-picture-own-year { fill: var(--fill-primary); font-weight: 600; }
.refs-picture-years { fill: var(--refs-accent-wash); }
.refs-picture path { fill: none; stroke: var(--refs-mark); }
.refs-picture-lines.is-new > path { animation: refs-drawn .35s .15s backwards; }
.refs-picture-lines { transition: opacity .15s; }
.refs-picture-ray { opacity: calc(.36 * var(--refs-faint)); }
.refs-picture-arc { opacity: calc(.5 * var(--refs-faint)); stroke-width: 1.15; }
.refs-picture-weave { opacity: calc(.2 * var(--refs-faint)); stroke-width: .9; }
.refs-picture.is-lit .refs-picture-lines { opacity: .22; }
.refs-picture .refs-picture-lit path { opacity: .9; stroke-width: 1.4; }
.refs-star { transition: transform .4s cubic-bezier(.3, .7, .3, 1), opacity .15s; animation: refs-star .5s cubic-bezier(.2, .8, .2, 1) backwards; }
.refs-star-disc { fill: var(--refs-wash); stroke: var(--refs-mark); stroke-width: 1.5; transition: r .4s; }
.refs-star.is-held > .refs-star-disc { fill: var(--refs-mark); }
.refs-star.is-own > .refs-star-disc { fill: var(--material-background, Canvas); stroke-width: ${OWN_LINE}; }
.refs-star-halo { opacity: .22; }
.refs-star.is-chosen > .refs-star-disc { stroke: var(--fill-primary, CanvasText); stroke-width: 2; }
.refs-picture.is-lit .refs-star:not(.is-near), .refs-picture.is-lit .refs-picture-name:not(.is-near), .refs-star.is-aside:not(.is-near) { opacity: .28; }
.refs-picture .refs-picture-name { fill: var(--fill-primary, CanvasText); stroke: var(--material-background, Canvas); stroke-width: 3px; stroke-linejoin: round; paint-order: stroke; transition: opacity .15s; }
.refs-picture-names.is-new > text { animation: refs-drawn .3s .25s backwards; }
.refs-picture .refs-picture-name.is-strong { font-weight: 600; }
.refs-picture.is-busy .refs-star-halo { animation: refs-breathe 1.6s ease-in-out infinite alternate; }
.refs-picture.is-many :is(.refs-star, .refs-star-disc, path, text) { transition: none; animation: none; }
.refs-picture-tip {
  position: absolute;
  z-index: 1;
  box-sizing: border-box;
  width: max-content;
  max-width: min(340px, 100%);
  padding: 6px 9px;
  border: 1px solid var(--refs-card-edge);
  border-radius: 6px;
  background-color: var(--refs-card);
  box-shadow: 0 3px 12px var(--refs-card-shadow);
  font-size: var(--refs-font-small);
  line-height: 1.4;
  overflow-wrap: anywhere;
  pointer-events: none;
}
.refs-picture-tip > b { display: -webkit-box; overflow: hidden; font-weight: 600; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }
.refs-picture-tip > span { color: var(--refs-note); }
.refs-picture-retracted { color: var(--refs-error); }
@keyframes refs-drawn { from { opacity: 0; } }
@keyframes refs-star { from { opacity: 0; transform: translate(var(--refs-from)) scale(.3); } }
@keyframes refs-breathe { to { opacity: .5; } }
@media (prefers-color-scheme: dark) { .refs-picture-glow { opacity: .13; } }
`;
