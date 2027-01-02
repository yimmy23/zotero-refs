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
const STEP = 9;
const RADIUS = 3;
/** With its line it still stays clear of the dots around it. */
const CHOSEN_RADIUS = 3.6;
/** From the middle of a dot to the first thing that may come near it. */
const CLEAR = 7;
/** With the words "published in" above the dots. */
const heightFor = (rows: number) => rows * STEP + 14;
/** A line with a dot or two is not made lower than this. */
const FEWEST_ROWS = 3;
const SIDE = 10;
/** Between two written years, in px. */
const LABEL = 46;
/** A digit of a small number, and the height of its line. */
const DIGIT = 6.5;
const LINE = 11;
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
          // what was published that year stands on the same spot
          y2: Math.max(2, this.topOf(columns[at], most)),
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
        svg.append(this.bar(node, column, middle, most));
      else
        column.dots.forEach((dot, row) =>
          svg.append(this.dot(node, dot, middle, row, at)),
        );
    });
    svg.append(...this.numbers(node, most));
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
    const chosen = ref === this.state.chosen;
    return node(
      "g",
      {
        class: `refs-timeline-dot ${hueClass(RELATION_HUE[relation])}${held ? " is-held" : ""}`,
        "data-dot": `${at}/${row}`,
      },
      node("title", {}, titleOf(ref) ?? printedOf(ref)),
      node("circle", {
        ...(chosen && { class: "refs-timeline-chosen" }),
        cx: x,
        cy: y,
        r: chosen ? CHOSEN_RADIUS : RADIUS,
      }),
    );
  }

  /** How high the bar of so many papers is. */
  private barOf(count: number, most: number) {
    // above it is room for its number, and for the words above that
    const full = (MOST_DOTS - 1.5) * STEP;
    return Math.max(MOST_DOTS * STEP * 0.75, (full * count) / most);
  }

  /** Where the free space above a column ends. */
  private topOf({ dots }: Column, most: number) {
    const { length } = dots;
    if (length > MOST_DOTS)
      return this.height - this.barOf(length, most) - 3 - LINE;
    return length ? this.height - 6 - (length - 1) * STEP - CLEAR : this.height;
  }

  /** The numbers on the bars, the largest first, wherever one has room. */
  private numbers(node: Draw, most: number) {
    const { columns, step } = this;
    const taken: Array<[left: number, right: number, top: number]> = [];
    return columns
      .map(({ dots }, at) => ({ count: dots.length, at }))
      .filter(({ count }) => count > MOST_DOTS)
      .sort((a, b) => b.count - a.count)
      .flatMap(({ count, at }) => {
        const x = SIDE + (at + 0.5) * step;
        const y = this.height - this.barOf(count, most) - 3;
        const half = (String(count).length * DIGIT) / 2 + 1;
        const beside = columns.some((column, other) => {
          const near = Math.abs(other - at) * step;
          return (
            other !== at &&
            near < half + CLEAR &&
            column.dots.length > 0 &&
            (column.dots.length > MOST_DOTS
              ? this.height - this.barOf(column.dots.length, most) < y
              : this.topOf(column, most) < y)
          );
        });
        const over = taken.some(
          ([left, right, line]) =>
            x - half < right && x + half > left && Math.abs(line - y) < LINE,
        );
        if (beside || over) return [];
        taken.push([x - half, x + half, y]);
        return [node("text", { x, y, "text-anchor": "middle" }, String(count))];
      });
  }

  /** One part for each list, the papers in the library first. */
  private bar(node: Draw, { dots, from, to }: Column, x: number, most: number) {
    const height = this.barOf(dots.length, most);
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
    return node(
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
    );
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
.refs-timeline .refs-timeline-dot > .refs-timeline-chosen:first-of-type { stroke: var(--fill-primary, CanvasText); stroke-width: 2; }
.refs-timeline .refs-timeline-dot:not(.is-held) > .refs-timeline-chosen:first-of-type { fill: var(--refs-wash); }
`;
