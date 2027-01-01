/**
 * Fireworks over a whole window, for some seconds after a click. They are
 * drawn on one canvas, which is gone once the last spark is out.
 */

interface Spark {
  x: number;
  y: number;
  /** px in a second */
  vx: number;
  vy: number;
  /** seconds */
  age: number;
  life: number;
  size: number;
  color: string;
  /** what the air takes, and what the ground pulls */
  drag: number;
  fall: number;
  /** glitters before it goes out */
  glitter?: boolean;
  /** ends in a crackle */
  crackle?: boolean;
  /** where it was, the newest last: x, y, x, y … */
  trail?: number[];
  /** a rocket: what happens at the top */
  burst?(x: number, y: number): void;
}

const KINDS = ["chrysanthemum", "double", "ring", "willow", "crackle"] as const;
type Kind = (typeof KINDS)[number];

/** seconds a rocket takes, from one to the next, and how many there are */
const RISE = 0.75;
const APART = 0.34;
const ROCKETS = 9;
/** all at once in the end */
const FINALE = 5;
/** frames a trail is long, and how it thins out from its end to the spark */
const TRAIL = 26;
const PARTS = [0.12, 0.3, 0.6, 1];

const between = (least: number, most: number) =>
  least + Math.random() * (most - least);

/** `from` is where the first one starts. Returns what ends it early. */
export function fireworks(
  win: Window,
  parent: Element,
  from: readonly [x: number, y: number],
  colors: readonly string[],
  gold: string,
): () => void {
  const canvas = win.document.createElement("canvas");
  const pen = canvas.getContext?.(
    "2d",
  ) as unknown as CanvasRenderingContext2D | null;
  if (!pen) return () => undefined;
  const { innerWidth: width, innerHeight: height } = win;
  // More dots than that can't be told apart while they move.
  const sharp = Math.min(win.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * sharp);
  canvas.height = Math.round(height * sharp);
  canvas.style.cssText = `position: absolute; inset: 0; width: ${width}px; height: ${height}px`;
  parent.append(canvas);
  pen.scale(sharp, sharp);
  pen.lineCap = pen.lineJoin = "round";

  let sparks: Spark[] = [];
  const room = Math.min(1.25, Math.max(0.6, height / 800));
  const any = (but?: string) => {
    const rest = colors.filter((color) => color !== but);
    return rest[Math.floor(Math.random() * rest.length)];
  };

  /** Sparks in all directions; `share` says how far each of them gets. */
  const scatter = (
    x: number,
    y: number,
    count: number,
    reach: number,
    share: () => number,
    spark: Partial<Spark> & { color: string },
    tilt = 1,
  ) => {
    const { drag = 2.7 } = spark;
    const turn = between(0, Math.PI);
    for (let i = 0; i < count; i++) {
      const angle = (2 * Math.PI * (i + between(-0.2, 0.2))) / count;
      const speed = reach * room * drag * share();
      const [a, b] = [Math.cos(angle) * speed, Math.sin(angle) * speed * tilt];
      sparks.push({
        x,
        y,
        vx: a * Math.cos(turn) - b * Math.sin(turn),
        vy: a * Math.sin(turn) + b * Math.cos(turn),
        age: 0,
        life: between(1.1, 1.6),
        size: 2.4,
        drag,
        fall: 60,
        ...spark,
      });
    }
  };

  const burst = (kind: Kind, x: number, y: number) => {
    const color = any();
    const other = any(color);
    // a flash in the middle of it
    sparks.push({
      ...{ x, y, vx: 0, vy: 0, drag: 0, fall: 0 },
      ...{ age: 0, life: 0.16, size: 26 * room, color },
    });
    if (kind === "chrysanthemum") {
      scatter(x, y, 84, 165, () => between(0.72, 1), { color, glitter: true });
      scatter(x, y, 40, 165, () => between(0.25, 0.6), { color: other });
    } else if (kind === "double") {
      scatter(x, y, 58, 170, () => between(0.94, 1), { color });
      scatter(x, y, 34, 88, () => between(0.9, 1), { color: other });
      scatter(x, y, 14, 32, () => 1, { color: gold, glitter: true });
    } else if (kind === "ring") {
      scatter(x, y, 54, 165, () => 1, { color }, 0.36);
      scatter(x, y, 46, 92, () => between(0.5, 1), { color: other });
    } else if (kind === "willow")
      scatter(x, y, 76, 150, () => between(0.45, 1), {
        ...{ color: gold, size: 1.9, drag: 2.1, fall: 105 },
        ...{ life: 2.5, glitter: true },
      });
    else {
      scatter(x, y, 46, 150, () => between(0.5, 1), { color, crackle: true });
      scatter(x, y, 30, 150, () => between(0.3, 0.9), { color: other });
    }
  };

  const launch = (i: number, at: number) => {
    const first = i === 0;
    const last = i >= ROCKETS;
    const many = last ? FINALE : ROCKETS;
    const place = last ? i - ROCKETS : (i * 4) % ROCKETS;
    const x = (width * (place + between(0.3, 0.7))) / many;
    const y = height * (last ? between(0.16, 0.34) : between(0.14, 0.46));
    const [fromX, fromY] = first
      ? from
      : [x + between(-60, 60), height + between(0, 20)];
    const kind = KINDS[i % KINDS.length];
    sparks.push({
      ...{ x: fromX, y: fromY, drag: 0, fall: 0, size: 2.6, color: gold },
      vx: (x - fromX) / RISE,
      vy: (y - fromY) / RISE,
      age: -at,
      life: RISE,
      burst: (...top) => burst(kind, ...top),
    });
  };
  for (let i = 0; i < ROCKETS; i++) launch(i, i * APART);
  for (let i = 0; i < FINALE; i++)
    launch(ROCKETS + i, ROCKETS * APART + 0.5 + i * 0.07);

  let frame = 0;
  let before: number | undefined;
  const end = () => {
    win.cancelAnimationFrame(frame);
    canvas.remove();
  };
  const line = (points: readonly number[]) => {
    pen.beginPath();
    pen.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2)
      pen.lineTo(points[i], points[i + 1]);
    pen.stroke();
  };
  const draw = (now: number) => {
    // After a pause it goes on where it was.
    const passed = Math.min(0.05, (now - (before ?? now)) / 1000);
    before = now;
    pen.clearRect(0, 0, width, height);
    const all = sparks;
    sparks = [];
    for (const spark of all) {
      spark.age += passed;
      const { x, y, age, life, size, color } = spark;
      if (age < 0) {
        sparks.push(spark);
        continue;
      }
      if (age >= life) {
        spark.burst?.(x, y);
        if (spark.crackle)
          scatter(x, y, 5, 15, () => between(0.4, 1), {
            ...{ color: gold, size: 1.5, life: between(0.15, 0.4) },
            glitter: true,
          });
        continue;
      }
      const slower = Math.exp(-spark.drag * passed);
      spark.vx *= slower;
      spark.vy = spark.vy * slower + spark.fall * passed;
      spark.x += spark.vx * passed;
      spark.y += spark.vy * passed;
      sparks.push(spark);
      const gone = age / life;
      pen.strokeStyle = color;
      if (size > 9) {
        pen.globalAlpha = 0.5 * (1 - gone);
        pen.lineWidth = size * (1 + gone);
        line([x, y, x + 0.01, y]);
        continue;
      }
      const trail = (spark.trail ??= [x, y]);
      trail.push(spark.x, spark.y);
      if (trail.length > 2 * TRAIL) trail.splice(0, 2);
      const points = trail.length / 2;
      const dark = spark.glitter && gone > 0.45 && Math.random() < 0.45;
      PARTS.forEach((share, i) => {
        if (dark && i === PARTS.length - 1) return;
        const first = Math.floor(((points - 1) * i) / PARTS.length);
        const last = Math.floor(((points - 1) * (i + 1)) / PARTS.length);
        if (first === last) return;
        pen.globalAlpha = share * (1 - gone ** 3);
        pen.lineWidth = size * (0.4 + 0.6 * share) * (1 - gone * 0.5);
        line(trail.slice(2 * first, 2 * last + 2));
      });
    }
    if (sparks.length) frame = win.requestAnimationFrame(draw);
    else end();
  };
  frame = win.requestAnimationFrame(draw);
  return end;
}
