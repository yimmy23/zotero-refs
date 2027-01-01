import { MOST_DOTS, timeline } from "../model/timeline";
import type { Column, Dot, Years } from "../model/timeline";
import type { RefItem } from "../core/types";
import { getString } from "../utils/locale";
import { clearTimeout, setTimeout } from "../utils/window";
import { el } from "./dom";
import { hueClass } from "./hues";
import { RELATION_HUE } from "./marks";
import { titleOf, printedOf } from "./paperText";
import type { Relation } from "./sheet";

const SVG = "http://www.w3.org/2000/svg";
const STEP = 8;
const RADIUS = 3.2;
/** With the words "published in" above the dots. */
const heightFor = (rows: number) => rows * STEP + 14;
/** A line with a dot or two is not made lower than this. */
const FEWEST_ROWS = 3;
const SIDE = 10;
/** Between two written years, in px. */
const LABEL = 46;
/** A click that slips a little is not a drag. */
const SLIP = 4;

export interface TimelineState {
  dots: ReadonlyArray<Dot<Relation>>;
  /** The year of the paper in view. */
  own?: number;
  years?: Years;
  chosen?: RefItem;
}

export interface TimelineHost {
  pick(dot: Dot<Relation>): void;
  /** Look at these years alone; at all of them without any. */
  limit(years?: Years): void;
}

/**
 * When the papers were published: one dot each, in the colour of its list.
 * It is a picture beside the table, which has everything for the keyboard
 * and for screen readers.
 */
export class Timeline {
  readonly element: HTMLElement;
  private state: TimelineState = { dots: [] };
  private columns: Array<Column<Relation>> = [];
  private drawn = "";
  private height = heightFor(FEWEST_ROWS);
  private timer?: number;
  private readonly room?: ResizeObserver;
  private drag?: { from: number; to: number; pointer: number; x: number };

  constructor(
    private readonly doc: Document,
    private readonly host: TimelineHost,
  ) {
    this.element = el(doc, "div", "refs-timeline");
    this.element.setAttribute("aria-hidden", "true");
    const Observer = doc.defaultView?.ResizeObserver;
    this.room = Observer && new Observer(() => this.soon());
    this.room?.observe(this.element);
    const on = (type: string, listen: (event: PointerEvent) => void) =>
      this.element.addEventListener(type, listen as EventListener);
    on("pointerdown", (event) => this.down(event));
    on("pointermove", (event) => this.move(event));
    on("pointerup", (event) => this.up(event));
    on("pointercancel", () => {
      this.drag = undefined;
      this.soon();
    });
  }

  dispose() {
    clearTimeout(this.timer);
    this.room?.disconnect();
  }

  show(state: TimelineState) {
    this.state = state;
    this.soon();
  }

  /** Lists report every little thing; it is drawn once they are quiet. */
  private soon() {
    this.timer ??= setTimeout(() => {
      this.timer = undefined;
      this.draw();
    }, 30);
  }

  private get width() {
    return Math.max(120, this.element.clientWidth || 720);
  }

  private get step() {
    return (this.width - 2 * SIDE) / Math.max(1, this.columns.length);
  }

  private draw() {
    const { doc, width, drag } = this;
    const { dots, own, years, chosen } = this.state;
    this.columns = timeline(dots, own, width - 2 * SIDE);
    const { columns, step } = this;
    const most = columns.reduce((n, one) => Math.max(n, one.dots.length), 0);
    // no higher than the fullest year needs: the list below has the room
    const height = (this.height = heightFor(
      Math.min(MOST_DOTS, Math.max(FEWEST_ROWS, most)),
    ));
    const shown = drag ? this.between(drag.from, drag.to) : years;
    const now = JSON.stringify([
      width,
      own,
      shown,
      dots.map(({ relation, held, ref }) => [
        relation,
        held,
        ref === chosen,
        ref.year,
        ref.title,
      ]),
    ]);
    if (now === this.drawn) return;
    this.drawn = now;
    const node = (
      tag: string,
      attributes: Record<string, string | number>,
      ...children: Array<Node | string>
    ) => {
      const element = doc.createElementNS(SVG, tag);
      for (const [name, value] of Object.entries(attributes))
        element.setAttribute(name, String(value));
      element.append(...children);
      return element;
    };
    const svg = node("svg", {
      viewBox: `0 0 ${width} ${height + 17}`,
      width,
      height: height + 17,
    });
    if (!columns.length) return this.element.replaceChildren();
    const left = (at: number) => SIDE + at * step;
    const index = (year: number) =>
      columns.findIndex(({ from, to }) => year >= from && year <= to);
    if (shown) {
      const [a, b] = [index(shown[0]), index(shown[1])];
      if (a >= 0 && b >= a)
        svg.append(
          node("rect", {
            class: "refs-timeline-years",
            x: left(a),
            y: 0,
            width: step * (b - a + 1),
            height: height,
            rx: 3,
          }),
        );
    }
    svg.append(
      node("line", {
        class: "refs-timeline-ground",
        x1: 0,
        x2: width,
        y1: height,
        y2: height,
      }),
    );
    if (own !== undefined) {
      const at = index(own);
      const x = left(at) + step / 2;
      const end = x > width / 2;
      svg.append(
        node("line", {
          class: "refs-timeline-own",
          x1: x,
          x2: x,
          y1: 2,
          y2: height,
        }),
        node(
          "text",
          {
            x: end ? x - 5 : x + 5,
            y: 11,
            "text-anchor": end ? "end" : "start",
          },
          getString("trail-own", { args: { year: String(own) } }),
        ),
      );
    }
    columns.forEach((column, at) => {
      const middle = left(at) + step / 2;
      if (column.dots.length > MOST_DOTS)
        svg.append(...this.bar(node, column, middle, most));
      else
        column.dots.forEach((dot, row) =>
          svg.append(this.dot(node, dot, middle, row, at)),
        );
    });
    const every = Math.ceil(LABEL / step);
    columns.forEach(({ from }, at) => {
      // Round years are easier to find one's way by.
      if ((columns[0].to === columns[0].from ? from : at) % every) return;
      svg.append(
        node(
          "text",
          { x: left(at) + step / 2, y: height + 13, "text-anchor": "middle" },
          String(from),
        ),
      );
    });
    this.element.replaceChildren(svg);
  }

  private dot(
    node: Draw,
    dot: Dot<Relation>,
    x: number,
    row: number,
    at: number,
  ) {
    const { ref, relation, held } = dot;
    const y = this.height - 6 - row * STEP;
    const mark = node(
      "g",
      {
        class: `refs-timeline-dot ${hueClass(RELATION_HUE[relation])}${held ? " is-held" : ""}`,
        "data-dot": `${at}/${row}`,
      },
      node("title", {}, titleOf(ref) ?? printedOf(ref)),
      node("circle", { cx: x, cy: y, r: RADIUS }),
    );
    if (ref === this.state.chosen)
      mark.append(
        node("circle", { class: "refs-timeline-chosen", cx: x, cy: y, r: 6 }),
      );
    return mark;
  }

  /** The bar of the fullest column is as high as there is room. */
  private bar(node: Draw, { dots, from, to }: Column, x: number, most: number) {
    const full = (MOST_DOTS + 0.5) * STEP;
    const height = Math.max(
      MOST_DOTS * STEP * 0.75,
      (full * dots.length) / most,
    );
    const width = Math.min(14, this.step - 2);
    const parts: Element[] = [];
    let y = this.height;
    for (const relation of Object.keys(RELATION_HUE) as Relation[]) {
      const some = dots.filter((dot) => dot.relation === relation);
      const held = some.filter((dot) => dot.held).length;
      for (const [count, filled] of [
        [held, true],
        [some.length - held, false],
      ] as const) {
        if (!count) continue;
        const part = (height * count) / dots.length;
        y -= part;
        parts.push(
          node("rect", {
            class: `refs-timeline-bar ${hueClass(RELATION_HUE[relation])}${filled ? " is-held" : ""}`,
            x: x - width / 2,
            y,
            width,
            height: Math.max(1, part - 1),
          }),
        );
      }
    }
    return [
      node(
        "g",
        {},
        node(
          "title",
          {},
          getString("trail-bar", {
            args: {
              years: from === to ? String(from) : `${from}–${to}`,
              count: dots.length,
            },
          }),
        ),
        ...parts,
      ),
      node(
        "text",
        { x, y: y - 3, "text-anchor": "middle" },
        String(dots.length),
      ),
    ];
  }

  // ---------- pointer ----------

  private at(event: PointerEvent) {
    const { left } = this.element.getBoundingClientRect();
    const at = Math.floor((event.clientX - left - SIDE) / this.step);
    return Math.min(this.columns.length - 1, Math.max(0, at));
  }

  private between(a: number, b: number): Years | undefined {
    const [first, last] = a < b ? [a, b] : [b, a];
    const { columns } = this;
    return columns[first] && [columns[first].from, columns[last].to];
  }

  private down(event: PointerEvent) {
    if (event.button || !this.columns.length) return;
    const at = this.at(event);
    this.drag = {
      from: at,
      to: at,
      pointer: event.pointerId,
      x: event.clientX,
    };
  }

  private move(event: PointerEvent) {
    const { drag } = this;
    if (!drag || drag.pointer !== event.pointerId) return;
    if (Math.abs(event.clientX - drag.x) > SLIP)
      this.element.setPointerCapture?.(event.pointerId);
    drag.to = this.at(event);
    if (drag.to !== drag.from) this.soon();
  }

  private up(event: PointerEvent) {
    const { drag } = this;
    this.drag = undefined;
    if (!drag || drag.pointer !== event.pointerId) return;
    if (Math.abs(event.clientX - drag.x) > SLIP) {
      this.host.limit(this.between(drag.from, this.at(event)));
      this.soon();
      return;
    }
    const mark = (event.target as Element).closest?.("[data-dot]");
    const [column, row] = (mark?.getAttribute("data-dot") ?? "")
      .split("/")
      .map(Number);
    const dot = mark && this.columns[column]?.dots[row];
    if (dot) this.host.pick(dot);
    // A bar stands for its years; beside everything are all years.
    else if (this.columns[drag.from].dots.length > MOST_DOTS)
      this.host.limit(this.between(drag.from, drag.from));
    else this.host.limit();
  }
}

type Draw = (
  tag: string,
  attributes: Record<string, string | number>,
  ...children: Array<Node | string>
) => Element;

export const timelineCSS = `
.refs-timeline { min-height: ${heightFor(FEWEST_ROWS) + 17}px; overflow: hidden; touch-action: none; user-select: none; }
.refs-timeline > svg { display: block; }
.refs-timeline text { fill: var(--refs-note); font-size: var(--refs-font-label); font-variant-numeric: tabular-nums; }
.refs-timeline-ground { stroke: var(--fill-quarternary); }
.refs-timeline-own { stroke: var(--refs-accent); stroke-width: 1.5; stroke-dasharray: 3 3; }
.refs-timeline-years { fill: var(--refs-accent-wash); }
.refs-timeline :is(.refs-timeline-dot > circle:first-of-type, .refs-timeline-bar) { fill: var(--material-background, Canvas); stroke: var(--refs-mark); stroke-width: 1.5; }
.refs-timeline .is-held:is(.refs-timeline-bar), .refs-timeline .is-held > circle:first-of-type { fill: var(--refs-mark); }
.refs-timeline-chosen { fill: none; stroke: var(--refs-accent); stroke-width: 1.5; }
`;
