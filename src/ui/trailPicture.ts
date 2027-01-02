import type { RefItem } from "../core/types";
import { arcs } from "../model/arcs";
import { clamp, HALO, namesOf, px } from "../model/chart";
import type { Chart, Dot, Lettering, Link, Name, Spot } from "../model/chart";
import { mentionsOf } from "../model/mentions";
import { levelsUpTo, mostCited, starMap } from "../model/starMap";
import type { Years } from "../model/years";
import { shortNumber } from "../utils/format";
import { getString } from "../utils/locale";
import { clearTimeout, setTimeout } from "../utils/window";
import { el, freshID, take } from "./dom";
import { hueClass } from "./hues";
import { RELATION_HUE } from "./marks";
import { authorYear, journalOf, printedOf, titleOf } from "./paperText";
import type { Relation } from "./sheet";

const SVG = "http://www.w3.org/2000/svg";
/** A click that slips a little is not a drag. */
const SLIP = 4;
/** So near to a paper, in px, the pointer means it. */
const NEAR = 7;
/** With more arcs than this nobody sees one of them. */
const MOST_ARCS = 1200;
/** With more papers than this nothing flies about. */
const MANY = 300;
/** An SVG element, which Gecko's types do not know has a style. */
type Mark = Element & { style: CSSStyleDeclaration };

const OWN_LINE = 6;
const LONGEST_NAME = 24;
/** One name for so many square pixels. */
const ROOM_FOR_NAME = 9000;
/** Where nothing has a size, as in tests. */
const USUAL = { width: 860, height: 700 };

export const VIEWS = ["stars", "arcs"] as const;
export type View = (typeof VIEWS)[number];

export interface PictureState {
  view: View;
  own: Dot<Relation>;
  dots: Array<Dot<Relation>>;
  links: Array<Link<Relation>>;
  years?: Years;
  chosen?: RefItem;
  /** Some of it is still on its way. */
  busy: boolean;
}

export interface PictureHost {
  /** Without a paper: nothing is chosen any more. */
  pick(dot?: Dot<Relation>): void;
  open(dot: Dot<Relation>): void;
  menu(dot: Dot<Relation>, event: MouseEvent): void;
  /** Look at these years alone; at all of them without any. */
  limit(years?: Years): void;
}

type Star = Spot<Relation>;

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
  private chart?: Chart<Relation>;
  private spots = new Map<Dot<Relation>, Star>();
  private links = new Map<Dot<Relation>, Array<Link<Relation>>>();
  private laid = "";
  private marked = "";
  private height = 0;
  private timer?: number;
  private readonly room?: ResizeObserver;
  /** The paper the pointer is on, here or in the table. */
  private under?: RefItem;
  private drag?: {
    from: number;
    to: number;
    x: number;
    pointer: number;
    moved: boolean;
  };
  /** The click that ends a drag means nothing else. */
  private dragged = false;

  constructor(
    private readonly doc: Document,
    private readonly host: PictureHost,
  ) {
    const layer = (name: string, ...children: Element[]) =>
      this.node("svg", { class: `refs-picture-${name}` }, ...children);
    this.band = this.node("g", {});
    this.names = this.node("g", {});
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
      this.under = undefined;
      this.tip.hidden = true;
    }
    this.state = state;
    this.soon();
  }

  /** Zotero's letters have another size now. */
  resized() {
    this.widths.clear();
    this.laid = "";
    this.soon();
  }

  /** Light up a paper, and everything that cites it or that it cites. */
  light(ref?: RefItem) {
    if (ref === this.under) return;
    this.under = ref;
    this.shine();
  }

  /** Lists report every little thing; it is drawn once they are quiet. */
  private soon() {
    this.timer ??= setTimeout(() => {
      this.timer = undefined;
      this.draw();
    }, 30);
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
          // Chinese letters are as wide as high, others about half of that.
          width =
            measured ||
            text.replace(/[^\x20-\u024f]/g, "xx").length * size * 0.56 ||
            text.length * 7;
          probe.textContent = "";
          if (widths.size > 2000) widths.clear();
          widths.set(text, width);
        }
        return width;
      },
    };
  }

  /** Enough for so many papers, and never more than a part of the page. */
  private heightFor({ view, dots }: PictureState) {
    const page = this.element.closest(".refs-trail")?.clientHeight;
    const [few, each, share] =
      view === "stars" ? [126, 17, 0.42] : [104, 14, 0.38];
    const most = Math.max(few, (page || USUAL.height) * share);
    const wanted = few + each * Math.sqrt(dots.length);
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
      [own, ...dots].map(({ ref, relation, year, held, cited, weight }) => [
        relation,
        year,
        held,
        cited,
        weight,
        ref.title,
      ]),
    ]);
    const drawn = new Set(this.chart?.spots.map(({ dot }) => dot.ref));
    if (
      now !== this.laid ||
      [own, ...dots].some(({ ref }) => !drawn.has(ref))
    ) {
      this.laid = now;
      this.marked = "";
      this.arrange(state, { width, height, letters });
    } else this.adopt(state);
    this.mark(state, letters);
    this.shine();
  }

  /** The same papers, told once more: what was laid out stays. */
  private adopt({ own, dots, links }: PictureState) {
    const spots = this.chart?.spots ?? [];
    const places = new Map(spots.map((spot) => [spot.dot.ref, spot]));
    for (const dot of [own, ...dots]) {
      const spot = places.get(dot.ref);
      if (spot) spot.dot = dot;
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
    const numbers = levelsUpTo(mostCited([own, ...dots])).map((count) =>
      letters.width(shortNumber(count)),
    );
    const axis = letters.size + 5;
    const chart = (this.chart =
      view === "stars"
        ? starMap(own, dots, {
            ...page,
            gutter: axis + Math.max(letters.width("?"), ...numbers) + 7,
          })
        : arcs(own, dots, page, "references"));
    this.element.style.height = `${height}px`;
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

    const home = this.spots.get(own)!;
    const gone = new Set(this.marks.keys());
    for (const spot of chart.spots) {
      const { ref } = spot.dot;
      gone.delete(ref);
      let star = this.marks.get(ref);
      if (!star) {
        star = this.node("g", {}) as Mark;
        // It comes out of the paper itself.
        star.style.setProperty(
          "--refs-from",
          `${px(home.x)}px, ${px(home.y)}px`,
        );
        star.append(...this.discs(spot));
        this.marks.set(ref, star);
        // None covers another, so their order means nothing. One that is
        // put in again would jump to its place instead of moving there.
        this.front.insertBefore(star, this.names);
      }
      star.setAttribute("class", this.classOf(spot));
      star.style.transform = `translate(${px(spot.x)}px, ${px(spot.y)}px)`;
      // Half of its line is outside.
      const inner = spot.r - (spot.dot.relation ? 0.75 : OWN_LINE / 2);
      star.lastElementChild!.setAttribute("r", px(inner));
    }
    for (const ref of gone) {
      this.marks.get(ref)!.remove();
      this.marks.delete(ref);
    }
  }

  private discs({ dot, r }: Star) {
    if (dot.relation) return [this.node("circle", { class: "refs-star-disc" })];
    const paint = `url(#${this.paint}-own)`;
    return [
      this.node("circle", {
        class: "refs-star-halo",
        r: r + HALO,
        fill: paint,
      }),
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

  private isAside({ relation, year }: Dot<Relation>) {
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
    const now = JSON.stringify([at, years]);
    if (now === this.marked) return;
    this.marked = now;
    for (const { dot } of chart.spots)
      this.marks.get(dot.ref)!.classList.toggle("is-aside", this.isAside(dot));
    this.drawNames(view, letters, chart.spots[at]);
    this.drawLines();
  }

  private drawNames(view: View, letters: Lettering, chosen?: Star) {
    const chart = this.chart!;
    const named = (spot: Star) => {
      const { authors, year } = spot.dot.ref;
      const text = authors?.[0] && year ? authorYear(spot.dot.ref) : "";
      return { spot, text: text.length > LONGEST_NAME ? "" : text };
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
            letters,
            Math.round((chart.width * chart.height) / ROOM_FOR_NAME),
          );
    this.names.replaceChildren(
      ...names.map(({ spot, text, x, y }) => {
        const strong = spot === chosen || !spot.dot.relation;
        const name = this.node(
          "text",
          {
            class: `refs-picture-name${strong ? " is-strong" : ""}`,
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
  private nameAbove(
    chosen: Star | undefined,
    letters: Lettering,
  ): Array<Name<Relation>> {
    const text = chosen?.dot.relation && authorYear(chosen.dot.ref);
    if (!chosen || !text) return [];
    const wide = letters.width(text);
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
    const draw = (a: Dot<Relation>, b: Dot<Relation>, paint: object) => {
      if (this.isAside(a) || this.isAside(b)) return;
      const path = this.curve(a, b, paint);
      if (path) lines.push(path);
    };
    if (view === "arcs") {
      const others = [...new Set([...links.values()].flat())]
        .filter(({ from, to }) => from !== own && to !== own)
        .sort((a, b) => b.to.weight - a.to.weight)
        .slice(0, MOST_ARCS);
      for (const { from, to } of others)
        draw(from, to, {
          class: `refs-picture-weave ${hueClass(RELATION_HUE[to.relation!])}`,
          ...(from.relation !== to.relation && {
            style: `stroke: url(#${this.paint}-mix)`,
          }),
        });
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

  private curve(a: Dot<Relation>, b: Dot<Relation>, paint: object) {
    const [from, to] = [this.spots.get(a), this.spots.get(b)];
    if (!from || !to) return undefined;
    return this.node("path", { ...paint, d: this.chart!.curve(from, to) });
  }

  /** The lines of one paper, in the colours of what it cites and who cites it. */
  private shine() {
    const { state, chart, element, drag } = this;
    if (!state || !chart) return;
    const find = (ref?: RefItem) =>
      ref && chart.spots.find(({ dot }) => dot.ref === ref);
    const star = drag?.moved
      ? undefined
      : (find(this.under) ?? find(state.chosen));
    const chosen = find(state.chosen);
    const near = new Set<Dot<Relation>>();
    const lines: Element[] = [];
    // Of the paper itself all lines are there already.
    const dot = star?.dot.relation ? star.dot : undefined;
    if (dot) {
      near.add(dot);
      const related = dot.relation === "related" && state.own;
      if (related && state.view === "stars") near.add(related);
      for (const { from, to } of this.links.get(dot) ?? []) {
        near.add(from).add(to);
        const line = this.curve(from, to, {
          class: hueClass(
            RELATION_HUE[from === dot ? "references" : "citations"],
          ),
        });
        if (line) lines.push(line);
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
    this.stop();
    if (!years) return;
    this.dragged = true;
    this.host.limit(years);
  }

  private stop() {
    this.drag = undefined;
    this.soon();
  }

  private click(event: MouseEvent) {
    // The second click of a double click opens the paper.
    if (this.dragged || event.button || event.detail > 1) return;
    const { state } = this;
    const star = this.near(event);
    if (!state) return;
    if (star?.dot.relation && star.dot.ref !== state.chosen)
      this.host.pick(star.dot);
    else if (star || state.chosen) this.host.pick();
    else if (state.years) this.host.limit();
  }

  private point(star?: Star) {
    this.element.classList.toggle("is-pointed", !!star);
    this.light(star?.dot.ref);
    const { tip } = this;
    if (!star) {
      tip.hidden = true;
      return;
    }
    const { dot, x, y } = star;
    const { ref, relation, cited, held, weight } = dot;
    const mentions = relation === "references" && mentionsOf(ref);
    const facts = [
      authorYear(ref),
      journalOf(ref),
      cited === undefined
        ? getString("trail-uncounted")
        : getString("row-cited", { args: { count: cited } }),
      relation &&
        weight > 0 &&
        this.hasLinks &&
        getString("trail-linked", { args: { count: weight } }),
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
    const wide = this.element.clientWidth;
    const { offsetWidth, offsetHeight } = tip;
    const above = y - star.r - 9 - offsetHeight;
    tip.style.left = `${Math.round(clamp(x - offsetWidth / 2, 0, Math.max(0, wide - offsetWidth)))}px`;
    tip.style.top = `${Math.round(above > -44 ? above : y + star.r + 9)}px`;
  }

  /** Does the size of a paper say how many others here cite it? */
  private get hasLinks() {
    const { own, links = [] } = this.state ?? {};
    return links.some(({ from, to }) => from !== own && to !== own);
  }
}

export const trailPictureCSS = `
.refs-picture { position: relative; z-index: 1; min-height: 104px; direction: ltr; touch-action: none; user-select: none; }
.refs-picture.is-pointed { cursor: pointer; }
.refs-picture > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.refs-picture text { fill: var(--refs-note); font-size: var(--refs-font-label); font-variant-numeric: tabular-nums; }
.refs-picture stop { stop-color: var(--refs-mark); }
.refs-picture-glow { opacity: .1; }
.refs-picture-grid { stroke: var(--fill-quinary); }
.refs-picture.is-arcs .refs-picture-grid { stroke: var(--fill-quarternary); stroke-width: 1.5; }
.refs-picture .refs-picture-own-year { fill: var(--fill-primary); font-weight: 600; }
.refs-picture-years { fill: var(--refs-accent-wash); }
.refs-picture path { fill: none; stroke: var(--refs-mark); animation: refs-drawn .35s .15s backwards; }
.refs-picture-lines { transition: opacity .15s; }
.refs-picture-ray { opacity: .36; }
.refs-picture-arc { opacity: .5; stroke-width: 1.15; }
.refs-picture-weave { opacity: .2; stroke-width: .9; }
.refs-picture.is-lit .refs-picture-lines { opacity: .22; }
.refs-picture .refs-picture-lit path { opacity: .9; stroke-width: 1.4; animation: none; }
.refs-star { transition: transform .4s cubic-bezier(.3, .7, .3, 1), opacity .15s; animation: refs-star .5s cubic-bezier(.2, .8, .2, 1) backwards; }
.refs-star-disc { fill: var(--refs-wash); stroke: var(--refs-mark); stroke-width: 1.5; transition: r .4s; }
.refs-star.is-held > .refs-star-disc { fill: var(--refs-mark); }
.refs-star.is-own > .refs-star-disc { fill: var(--material-background, Canvas); stroke-width: ${OWN_LINE}; }
.refs-star-halo { opacity: .22; }
.refs-star.is-chosen > .refs-star-disc { stroke: var(--fill-primary, CanvasText); stroke-width: 2; }
.refs-picture.is-lit .refs-star:not(.is-near), .refs-picture.is-lit .refs-picture-name:not(.is-near), .refs-star.is-aside { opacity: .28; }
.refs-picture .refs-picture-name { fill: var(--fill-primary, CanvasText); stroke: var(--material-background, Canvas); stroke-width: 3px; stroke-linejoin: round; paint-order: stroke; transition: opacity .15s; animation: refs-drawn .3s .25s backwards; }
.refs-picture .refs-picture-name.is-strong { font-weight: 600; }
.refs-picture.is-busy .refs-star-halo { animation: refs-breathe 1.6s ease-in-out infinite alternate; }
.refs-picture.is-many :is(.refs-star, .refs-star-disc, path) { transition: none; animation: none; }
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
