import { config } from "../../package.json";
import { enter, keepQuiet, limitOf, quietUntil } from "./limits";
import { lasting } from "./lasting";
import { plainTitle } from "./names";

/**
 * Titles and abstracts in the reader's language, for both plugins.
 *
 * Microsoft's service is free and needs no key. Everything else goes through
 * the plugin Translate for Zotero: Google, which is free as well, and the one
 * the user chose there, which can cost money. So titles, which are translated
 * unasked, go only to the free ones. Abstracts go to the chosen one first. When
 * one can't, the next takes over and the view says so; a fixed choice in the
 * settings stays fixed.
 *
 * A text that is being translated is a `Job`, and everyone who shows the same
 * text has the same one. It tells at any moment who is at work, since when
 * and what has come so far, so that waiting never looks like being stuck.
 * What was translated is kept on disk and not asked for again.
 */
export type Kind = "title" | "abstract";
/** "plugin" is the service chosen in the other plugin, "google" its Google. */
export type Via = "plugin" | "microsoft" | "google";
/** "auto" is the order described above; the others allow one service only. */
export type Choice = "auto" | "plugin" | "microsoft";

export type State =
  | "idle"
  /** asked, and nothing has been heard */
  | "waiting"
  /** the service is there but has no text yet, as models that think first */
  | "thinking"
  | "receiving"
  | "done"
  /** it is in the reader's language already */
  | "same"
  | "stopped"
  | "busy"
  | "failed";

export interface TranslatorHost {
  setTimeout(task: () => void, ms: number): number;
  clearTimeout(id?: number): void;
  choice(): unknown;
  /** For an abstract in the reader's own language, where English won't do. */
  others: readonly string[];
  log(message: string, error: unknown): void;
}

interface Kept {
  /** the translation, "" when there was nothing to translate */
  text: string;
  service: string;
  via: Via;
  /** who came first in the order when it was made */
  first: string;
  /** whether it, or the original, was being read */
  shown: boolean;
}

interface Answer {
  state: "done" | "same" | "busy" | "failed" | "stopped";
  text?: string;
}

interface Direction {
  /** undefined: the service finds out */
  from?: string;
  to: string;
}

const EDGE = "https://edge.microsoft.com/translate/translatetext";
const PREFS = "extensions.zotero.ZoteroPDFTranslate.";
const MOST_SOURCE = 40_000;
const MOST_RESULT = 80_000;
/** Views are told of new text this often, and of the time every second. */
const PAINT = 120;
const SECOND = 1_000;
/** Without a sign of life for this long a service is given up. */
const SILENCE = 30_000;
/** Microsoft answers in well under a second, or not at all. */
const QUICK = 5_000;
/** From then on the view says that it is slow. */
const SLOW = 8_000;
/** Tasks of the other plugin can't be ended: so many at most are left open. */
const TASKS = 4;
/** What nobody asked for leaves room for what somebody clicks on. */
const TASKS_ALONE = 2;
const TASK_FORGOTTEN = 120_000;
/** After a title that nobody could translate, none is tried unasked. */
const REST = 60_000;
const AHEAD = 24;
const JOBS = 800;
const MOST_KEPT: Record<Kind, number> = { title: 3_000, abstract: 500 };
const WRITE_AFTER = 5_000;

export const isRunning = ({ state }: Pick<Job, "state">) =>
  state === "waiting" || state === "thinking" || state === "receiving";

export class Job {
  state: State = "idle";
  /** the finished translation */
  text = "";
  /** what has come so far */
  partial = "";
  via?: Via;
  /** what the other plugin calls its service; "" for Microsoft */
  service = "";
  since = 0;
  /** When it began or text came last: a stream can stop on its way. */
  moved = 0;
  /** The one that came first couldn't, and this is from the other. */
  swapped = false;
  /** Is the translation what is read, as soon as there is one? */
  shown = true;

  /** counts the starts: an older one changes nothing any more */
  run = 0;
  /** ends the waiting, not always the work */
  halt?: () => void;
  /** it is on its way together with other titles */
  coming?: Promise<void>;
  readonly watchers = new Set<() => void>();

  constructor(
    readonly key: string,
    readonly source: string,
    readonly kind: Kind,
    readonly direction: Direction,
  ) {}

  get seconds() {
    return Math.max(0, Math.floor((Date.now() - this.since) / SECOND));
  }

  /** Seconds without anything new to read. */
  get still() {
    return Math.max(0, Math.floor((Date.now() - this.moved) / SECOND));
  }

  get slow() {
    return isRunning(this) && Date.now() - this.moved >= SLOW;
  }
}

// ---------- languages ----------

const base = (language: string) => language.split("-")[0].toLowerCase();

/** What a text is written in, as far as that can be seen. */
function languageOf(text: string, kind: Kind): string | undefined {
  const count = (pattern: RegExp) => text.match(pattern)?.length ?? 0;
  const letters = count(/\p{L}/gu) || 1;
  const share = (pattern: RegExp) => count(pattern) / letters;
  if (share(/[\u3040-\u30ff]/g) > 0.1) return "ja-JP";
  if (share(/[\uac00-\ud7af]/g) > 0.3) return "ko-KR";
  // "EGFR-TKI治疗耐药机制" is Chinese, whatever it counts.
  if (share(/[\u3400-\u9fff]/g) >= 0.2) return "zh-CN";
  if (share(/[\u0400-\u04ff]/g) > 0.3) return "ru-RU";
  // Words such as "of", "for" and "was" are in Dutch, Danish or German too.
  const english = count(/\b(?:the|and|with|from|were)\b/gi);
  return english >= (kind === "title" ? 1 : 3) ? "en-US" : undefined;
}

const LATIN: Readonly<Record<string, string>> = {
  de: "de-DE",
  es: "es-ES",
  fr: "fr-FR",
  it: "it-IT",
  nl: "nl-NL",
  pl: "pl-PL",
  pt: "pt-PT",
};

function setting(name: string): string {
  try {
    const value = Zotero.Prefs.get(PREFS + name, true);
    return typeof value === "string" ? value : "";
  } catch {
    return "";
  }
}

function wanted(others: readonly string[]): string[] {
  let own = "";
  try {
    own = Zotero.locale;
  } catch {
    // The ones at the end still give a usable answer.
  }
  return [
    plugin() ? setting("targetLanguage") : "",
    own,
    "en-US",
    ...others,
  ].filter((language) => /^[a-z]{2,3}(-[\w-]+)?$/i.test(language));
}

/**
 * Into the language chosen in Translate for Zotero, else Zotero's own. An
 * abstract in that language goes the other way, because someone asked for it.
 */
function directionOf(
  text: string,
  kind: Kind,
  others: readonly string[],
  hint = "",
): Direction {
  const from = languageOf(text, kind) ?? LATIN[base(hint)];
  const languages = wanted(others);
  const to =
    kind === "abstract" && from
      ? languages.find((language) => base(language) !== base(from))
      : undefined;
  // A Japanese title can be without any kana. Who translates it can tell.
  if (kind === "title" && from === "zh-CN" && base(languages[0]) === "ja")
    return { to: languages[0] };
  return { from, to: to ?? languages[0] };
}

/** Would a reader want it? "maybe" is for those who ask. */
export function needsTranslation({
  source,
  direction: { from, to },
}: Job): "yes" | "maybe" | "no" {
  if (!/\p{L}{2}/u.test(source)) return "no";
  if (from) return base(from) === base(to) ? "no" : "yes";
  if (base(to) === "ja" && /^[^\p{L}]*\p{Script=Han}/u.test(source))
    return "maybe";
  return base(to) === "en" ? "maybe" : "yes";
}

// ---------- texts ----------

/** Markup in it stays text; nobody may read it as HTML. */
function clean(raw: unknown, most: number): string {
  if (typeof raw !== "string" || raw.length > most) return "";
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u.test(raw)) return "";
  return raw.replace(/\r\n?/g, "\n").trim();
}

/** A word such as "Translating…" that a service leaves in place of a text. */
const isPlaceholder = (text: string, source: string) =>
  /(?:\.{3}|…)$/u.test(text) && text.length < 30 && source.length > 60;

/** Bold words that have begun but not ended would show their two stars. */
const withoutLoose = (text: string) =>
  (text.match(/\*\*/g)?.length ?? 0) % 2
    ? text.replace(/\*\*(?![\s\S]*\*\*)/, "")
    : text.replace(/(?<!\*)\*$/, "");

/** Short enough for a key, and long enough that no two texts share one. */
function hashOf(text: string): string {
  let a = text.length;
  let b = 7;
  for (let at = 0; at < text.length; at++) {
    const code = text.charCodeAt(at) + 1;
    a = (a * 65_599 + code) % 2_147_483_647;
    b = (b * 92_821 + code) % 2_147_483_629;
  }
  return a.toString(36) + b.toString(36).padStart(6, "0");
}

const HEADINGS: Readonly<Record<string, string>> = {
  background: "背景",
  methods: "方法",
  results: "结果",
  conclusions: "结论",
  objective: "目的",
  objectives: "目的",
};

const SIMPLIFIED = /^zh(?:-(?:cn|sg|hans)\b.*)?$/i;

/** A line that says only "Results" has come back as election results. */
function withHeadings({ source, direction: { from, to } }: Job): string {
  if ((from && base(from) !== "en") || !SIMPLIFIED.test(to)) return source;
  return source.replace(
    /^([\t ]*)(Background|Methods|Results|Conclusions|Objectives?)([\t ]*[:：]?[\t ]*)$/gim,
    (_, before: string, heading: string, after: string) =>
      before + HEADINGS[heading.toLowerCase()] + after,
  );
}

// ---------- the other plugin ----------

/** Translate for Zotero, looked up at each use: it can go at any time. */
function plugin(): any {
  try {
    const found = (Zotero as any).PDFTranslate;
    return typeof found?.api?.translate === "function" ? found : undefined;
  } catch {
    return undefined;
  }
}

const GOOGLE = "googleapi";

function pluginService(via: Via = "plugin"): { id: string; name: string } {
  let id = via === "google" ? GOOGLE : setting("translateSource");
  let name = "";
  try {
    const services = plugin()?.data?.translate?.services;
    id ||= String(services?.getAllServices?.()[0]?.id ?? "");
    // It marks those that need a key with a picture.
    name = String(services?.getServiceNameByID?.(id) ?? "")
      .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, "")
      .trim();
  } catch {
    // It has no name then.
  }
  return { id, name: name || "Translate for Zotero" };
}

/** Google is asked through the other plugin, if that has it. */
function hasGoogle(): boolean {
  try {
    const services = plugin()?.data?.translate?.services;
    return !!services
      ?.getAllServices?.()
      .some(({ id }: { id: string }) => id === GOOGLE);
  } catch {
    return false;
  }
}

const serviceOf = (via: Via | undefined) =>
  !via || via === "microsoft" ? { id: "", name: "" } : pluginService(via);

export class Translator {
  private readonly jobs = new Map<string, Job>();
  private readonly kept = new Map<string, Kept>();
  private loading?: Promise<void>;
  /** The file is there, but it could not be read. */
  private unread = false;
  private writing = Promise.resolve();
  private timer?: number;
  private tasks = 0;
  private restUntil = 0;
  /** Microsoft didn't answer a moment ago: unasked, it is left out until then. */
  private passedOver = 0;
  private closed = false;

  constructor(private readonly host: TranslatorHost) {}

  // ---------- for the views ----------

  /** Who may be asked for such a text, the first one first. */
  order(kind: Kind): Via[] {
    const choice = this.host.choice();
    const here = !!plugin();
    if (choice === "microsoft") return ["microsoft"];
    if (choice === "plugin") return here ? ["plugin"] : [];
    if (!here) return ["microsoft"];
    const own = pluginService().id;
    const free: Via[] = ["microsoft"];
    if (hasGoogle() && !(kind === "abstract" && own === GOOGLE))
      free.push("google");
    return kind === "title" ? free : ["plugin", ...free];
  }

  /**
   * The name of the user's own service, where it is left out because it can
   * cost money. The user may pick it for a single text.
   */
  spare(kind: Kind): string | undefined {
    const fixed = this.host.choice() === "microsoft";
    if (fixed || !plugin() || this.order(kind).includes("plugin"))
      return undefined;
    const { id, name } = pluginService();
    return id === GOOGLE ? undefined : name;
  }

  /** Is there a service that the user chose, or may someone be surprised? */
  get chosen() {
    return !!plugin();
  }

  /** What the service that comes first is called; "" is Microsoft. */
  firstName(kind: Kind): string | undefined {
    const [first] = this.order(kind);
    return first && serviceOf(first).name;
  }

  /** The same object for the same text. Undefined if it can't be one. */
  job(source: string, kind: Kind, hint?: string): Job | undefined {
    let text = clean(source, MOST_SOURCE);
    // Sources differ in the full stop, and in dashes and capitals.
    if (kind === "title") text = text.replace(/(?<=[^.])\.$/, "");
    if (!text) return undefined;
    void this.load();
    const direction = directionOf(text, kind, this.host.others, hint);
    const same = kind === "title" ? plainTitle(text) || text : text;
    const key = `${kind[0]}${hashOf(`${direction.to}\n${same}`)}`;
    let job = this.jobs.get(key);
    if (job) {
      this.jobs.delete(key);
      // The plugin it was translated with may have started only now.
      if (job.state === "idle") this.recall(job);
    } else {
      job = new Job(key, text, kind, direction);
      job.shown = kind === "title";
      this.recall(job);
    }
    this.jobs.set(key, job);
    this.letGo();
    return job;
  }

  watch(job: Job, told: () => void): () => void {
    job.watchers.add(told);
    return () => void job.watchers.delete(told);
  }

  /** Read the translation, or the original again. */
  show(job: Job, shown: boolean) {
    job.shown = shown;
    const kept = this.kept.get(job.key);
    if (kept && kept.shown !== shown) {
      kept.shown = shown;
      this.writeSoon();
    }
    this.tell(job);
  }

  /** End the waiting. A task of the other plugin goes on unseen. */
  stop(job: Job) {
    if (!isRunning(job)) return;
    job.run++;
    job.halt?.();
    this.settle(job, { state: "stopped" });
  }

  /**
   * Translate it now, whoever asks. `via` is a service that the user picked
   * for this one; `again` passes over what is kept. `alone`: nobody asked.
   */
  async start(
    job: Job,
    {
      via,
      again = false,
      alone = false,
    }: { via?: Via; again?: boolean; alone?: boolean } = {},
  ) {
    if (isRunning(job) && !via) return;
    job.halt?.();
    const run = ++job.run;
    const now = () => run === job.run && !this.closed;
    job.shown = true;
    this.begin(job, via ?? this.order(job.kind)[0], false);
    await this.load();
    if (!now()) return;
    const kept = this.kept.get(job.key);
    const had =
      !via || (kept?.via === via && kept.service === serviceOf(via).name);
    if (had && !again && this.recall(job)) {
      this.show(job, true);
      return;
    }
    if (job.coming && !via && !again) {
      await this.during(job, job.coming, now);
      if (!now() || job.state === "done" || job.state === "same") return;
    }
    // A service can have come or gone while the file was read.
    const order = via ? [via] : this.order(job.kind);
    const others = order.filter((each) => each !== "microsoft");
    const rests = alone && others.length && Date.now() < this.passedOver;
    const line = rests ? others : order;
    let answer: Answer = { state: "failed" };
    for (const [at, each] of line.entries()) {
      const mine = each === order[0];
      this.begin(job, each, !mine);
      if (alone && each !== "microsoft") await this.turn(job, now);
      if (!now()) return;
      const last = at === line.length - 1;
      answer = await this.ask(job, each, {
        last,
        now,
        again,
        mine,
      });
      if (!now()) return;
      const good = answer.state === "done" || answer.state === "same";
      if (each === "microsoft") this.passedOver = good ? 0 : Date.now() + REST;
      if (good) break;
    }
    this.settle(job, answer);
  }

  /**
   * Translate a title that someone looks at but did not ask about, and with
   * it those they will look at next. It waits for its turn, and gives up when
   * nobody looks any more.
   */
  async startAlone(job: Job, next: readonly string[] = []) {
    await this.load();
    const due = () =>
      !this.closed &&
      job.watchers.size > 0 &&
      job.state === "idle" &&
      needsTranslation(job) === "yes" &&
      Date.now() >= this.restUntil;
    if (!due()) return;
    const [first] = this.order("title");
    if (!first) return;
    if (first === "microsoft" && Date.now() >= this.passedOver)
      void this.ahead(next, job);
    await this.start(job, { alone: true });
    if (job.state === "failed" || job.state === "busy")
      this.restUntil = Date.now() + REST;
  }

  /** Before the plugin goes away. */
  async close() {
    this.closed = true;
    for (const job of this.jobs.values()) {
      job.run++;
      job.halt?.();
      job.watchers.clear();
    }
    this.jobs.clear();
    await this.write();
    this.kept.clear();
  }

  // ---------- one after the other ----------

  /** The seconds go on while a job waits for something else. */
  private async during(job: Job, other: Promise<void>, now: () => boolean) {
    let over = false;
    void other.finally(() => (over = true));
    const tick = () => {
      if (over || !now()) return;
      this.tell(job);
      this.host.setTimeout(tick, SECOND);
    };
    this.host.setTimeout(tick, SECOND);
    await other;
  }

  /** What nobody asked for waits until few tasks are left, if it is still seen. */
  private async turn(job: Job, now: () => boolean) {
    while (now() && this.tasks >= TASKS_ALONE) {
      await this.pause(500);
      if (!now()) return;
      if (!job.watchers.size) {
        job.run++;
        job.state = "idle";
      } else this.tell(job);
    }
  }

  private begin(job: Job, via: Via | undefined, swapped: boolean) {
    Object.assign(job, {
      state: "waiting",
      via,
      service: serviceOf(via).name,
      since: Date.now(),
      moved: Date.now(),
      partial: "",
      swapped,
    } satisfies Partial<Job>);
    this.tell(job);
  }

  private settle(job: Job, { state, text = "" }: Answer) {
    job.halt = undefined;
    job.partial = "";
    job.state = state;
    if (state === "done" || state === "same") job.text = text;
    this.tell(job);
  }

  private tell(job: Job) {
    for (const told of [...job.watchers]) {
      try {
        told();
      } catch (error) {
        this.host.log("[translate] a view failed", error);
      }
    }
  }

  private pause(ms: number) {
    return new Promise<void>((resolve) => this.host.setTimeout(resolve, ms));
  }

  /**
   * One service, until it has answered, was silent for too long or is no
   * longer wanted. `mine`: nobody had to stand in, so the answer is kept.
   */
  private ask(
    job: Job,
    via: Via,
    {
      last,
      now,
      mine,
      again,
    }: { last: boolean; now: () => boolean; mine: boolean; again: boolean },
  ): Promise<Answer> {
    const { host } = this;
    // The user can choose another one while this one is at work.
    const who = serviceOf(via);
    const first = this.firstOf(job.kind);
    job.service = who.name;
    return new Promise((resolve) => {
      const controls: { abort?: () => void } = {};
      let heard = Date.now();
      let clock: number | undefined;
      let paint: number | undefined;
      let over = false;
      const end = (answer: Answer) => {
        if (over) return;
        over = true;
        host.clearTimeout(clock);
        host.clearTimeout(paint);
        controls.abort?.();
        resolve(answer);
      };
      job.halt = () => end({ state: "stopped" });
      /** Any sign of life; the text is "" as long as there is none. */
      const news = (text: string) => {
        if (over) return;
        heard = Date.now();
        const partial = withoutLoose(text);
        if (partial !== job.partial) job.moved = heard;
        job.partial = partial;
        job.state = text ? "receiving" : "thinking";
        // Not at once: an error message can stand in the same place for the
        // moment before the service says that it failed.
        paint ??= host.setTimeout(() => {
          paint = undefined;
          if (!over) this.tell(job);
        }, PAINT);
      };
      const tick = () => {
        if (!now()) return end({ state: "stopped" });
        const quick =
          job.kind === "title" &&
          (via === "google" || (via === "microsoft" && !last));
        const most = quick ? QUICK : SILENCE;
        if (Date.now() - heard >= most) return end({ state: "failed" });
        this.tell(job);
        clock = host.setTimeout(tick, SECOND);
      };
      clock = host.setTimeout(tick, SECOND);
      const asked =
        via !== "microsoft"
          ? this.askPlugin(job, { service: who.id, again, news })
          : this.askMicrosoft([job], controls, () => !over).then(
              ([one]) => one,
            );
      asked.then(
        (answer) => {
          // Even when nobody waits any more: it was paid for.
          if (mine) this.keep(job, { via, service: who.name, first }, answer);
          end(answer);
        },
        // What it says can hold a key or the text, so it is never logged.
        () => end({ state: "failed" }),
      );
    });
  }

  private async askPlugin(
    { source, kind, direction: { from, to } }: Job,
    {
      service,
      again,
      news,
    }: { service: string; again: boolean; news: (text: string) => void },
  ): Promise<Answer> {
    const other = plugin();
    if (!other) return { state: "failed" };
    if (this.tasks >= TASKS) return { state: "busy" };
    this.tasks++;
    let open = true;
    const leave = () => {
      if (open) this.tasks--;
      open = false;
    };
    const forgotten = this.host.setTimeout(leave, TASK_FORGOTTEN);
    const langfrom =
      from ??
      // Google finds out by itself; told "English" it makes nonsense of German.
      (service === GOOGLE ? "auto" : setting("sourceLanguage") || "en-US");
    try {
      const services = other.data?.translate?.services;
      let status: unknown;
      let result: unknown;
      if (service && typeof services?.runTranslationTask === "function") {
        // Services that stream write into the task as they go. Its own
        // interface hands the task out only when all of it is over.
        let value = "";
        let listening = false;
        let filler = "";
        const task: any = {
          id: `${config.addonRef}-${hashOf(source)}-${Date.now()}`,
          type: "custom",
          raw: source,
          audio: [],
          service,
          candidateServices: [],
          itemId: -1,
          status: "waiting",
          extraTasks: [],
          silent: true,
          langfrom,
          langto: to,
          callerID: config.addonID,
        };
        Object.defineProperty(task, "result", {
          configurable: true,
          enumerable: true,
          get: () => value,
          set(raw: unknown) {
            value = typeof raw === "string" ? raw : "";
            if (!listening) return;
            const text = value.trim();
            const real = text !== filler && !isPlaceholder(text, source);
            news(real && text.length <= MOST_RESULT ? text : "");
          },
        });
        const running = services.runTranslationTask(task, {
          noDisplay: true,
          noCache: again,
          noCheckZoteroItemLanguage: true,
        });
        // What is there before anyone can have answered is "Translating…",
        // unless it had the whole text at hand.
        if (task.status !== "success") filler = value.trim();
        listening = true;
        await running;
        listening = false;
        ({ status } = task);
        result = filler && value.trim() === filler ? "" : value;
        // It put the key of the service in there.
        task.secret = "";
      } else {
        const task = await other.api.translate(source, {
          pluginID: config.addonID,
          service: service || undefined,
          langfrom,
          langto: to,
        });
        ({ status, result } = task ?? {});
      }
      const text = status === "success" ? clean(result, MOST_RESULT) : "";
      if (!text || isPlaceholder(text, source)) return { state: "failed" };
      return kind === "title" && plainTitle(text) === plainTitle(source)
        ? { state: "same" }
        : { state: "done", text };
    } finally {
      this.host.clearTimeout(forgotten);
      leave();
    }
  }

  /** All of them go into one language, and can come from several. */
  private async askMicrosoft(
    jobs: readonly Job[],
    controls: { abort?: () => void },
    wanted: () => boolean,
  ): Promise<Answer[]> {
    const all = (state: "busy" | "failed" | "stopped") =>
      jobs.map((): Answer => ({ state }));
    const { from: one, to } = jobs[0].direction;
    const from = jobs.every(({ direction }) => direction.from === one) && one;
    const query = [
      from && `from=${from}`,
      `to=${to}`,
      "isEnterpriseClient=false",
    ];
    const url = `${EDGE}?${query.filter(Boolean).join("&")}`;
    const limit = limitOf(url);
    let leave: (() => void) | undefined;
    while (!leave) {
      if (!wanted()) return all("stopped");
      if (quietUntil(limit.host)) return all("busy");
      const entered = enter(limit);
      if (entered.wait === undefined) ({ leave } = entered);
      else await this.pause(entered.wait);
    }
    try {
      const { status, rows, after } = await new Promise<{
        status: number;
        rows?: unknown;
        after?: string | null;
      }>((resolve) => {
        // Not Zotero's own way to ask, which writes the text into its log.
        const Request = lasting().XMLHttpRequest;
        const request = new Request({ mozAnon: true });
        request.open("POST", url, true);
        request.setRequestHeader("Content-Type", "application/json");
        request.responseType = "json";
        request.timeout = SILENCE;
        const end = () =>
          resolve({
            status: request.status,
            rows: request.response,
            after: request.getResponseHeader?.("Retry-After"),
          });
        for (const event of ["load", "error", "timeout", "abort"])
          request[`on${event}`] = end;
        controls.abort = () => request.abort();
        request.send(JSON.stringify(jobs.map(withHeadings)));
      });
      if (status === 429) {
        const wait = Math.min(600, Number(after) || 30);
        keepQuiet(limit.host, Date.now() + wait * SECOND);
        return all("busy");
      }
      if (status !== 200 || !Array.isArray(rows) || rows.length !== jobs.length)
        return all("failed");
      return rows.map((row: any, at): Answer => {
        const { source, kind } = jobs[at];
        const found = row?.detectedLanguage?.language;
        const text = clean(row?.translations?.[0]?.text, MOST_RESULT);
        if (!text) return { state: "failed" };
        const same =
          (typeof found === "string" && base(found) === base(to)) ||
          (kind === "title" && plainTitle(text) === plainTitle(source));
        return same ? { state: "same" } : { state: "done", text };
      });
    } finally {
      controls.abort = undefined;
      leave();
    }
  }

  /** The titles that come next, all in one request. */
  private async ahead(titles: readonly string[], current: Job) {
    const jobs: Job[] = [];
    for (const title of titles) {
      if (jobs.length === AHEAD) break;
      const job = this.job(title, "title");
      if (
        job &&
        job !== current &&
        job.state === "idle" &&
        !job.coming &&
        !jobs.includes(job) &&
        needsTranslation(job) === "yes" &&
        job.direction.to === current.direction.to
      )
        jobs.push(job);
    }
    if (!jobs.length) return;
    const controls: { abort?: () => void } = {};
    let late = false;
    const limit = this.host.setTimeout(() => {
      late = true;
      controls.abort?.();
    }, QUICK);
    const by = {
      via: "microsoft",
      service: "",
      first: this.firstOf("title"),
    } as const;
    const wanted = () => !this.closed && !late;
    const asked = this.askMicrosoft(jobs, controls, wanted).then(
      (answers) => {
        for (const [at, job] of jobs.entries()) {
          job.coming = undefined;
          const answer = answers[at];
          if (answer.state !== "done" && answer.state !== "same") continue;
          this.keep(job, by, answer);
          const waits = job.state === "waiting" && job.via === "microsoft";
          if (job.state !== "idle" && !waits) continue;
          Object.assign(job, { via: "microsoft", service: "", swapped: false });
          this.settle(job, answer);
        }
      },
      () => {
        for (const job of jobs) job.coming = undefined;
      },
    );
    for (const job of jobs) job.coming = asked;
    await asked;
    this.host.clearTimeout(limit);
  }

  /** Forget the ones not looked at for longest. */
  private letGo() {
    if (this.jobs.size <= JOBS) return;
    for (const [key, job] of this.jobs) {
      if (this.jobs.size <= JOBS) break;
      if (!job.watchers.size && !isRunning(job) && !job.coming)
        this.jobs.delete(key);
    }
  }

  // ---------- on disk ----------

  private path() {
    return PathUtils.join(
      Zotero.DataDirectory.dir,
      `${config.addonRef}-translations.json`,
    );
  }

  private firstOf(kind: Kind): string {
    const [first] = this.order(kind);
    return first === "plugin" ? `plugin ${pluginService().id}` : (first ?? "");
  }

  /** Take over what is kept of it, if that is what would be asked for. */
  private recall(job: Job): boolean {
    const kept = this.kept.get(job.key);
    if (!kept || kept.first !== this.firstOf(job.kind)) return false;
    this.kept.delete(job.key);
    this.kept.set(job.key, kept);
    Object.assign(job, {
      state: kept.text ? "done" : "same",
      text: kept.text,
      service: kept.service,
      via: kept.via,
      shown: kept.shown,
      swapped: false,
    } satisfies Partial<Job>);
    return true;
  }

  private keep(
    job: Job,
    by: Pick<Kept, "via" | "service" | "first">,
    { state, text = "" }: Answer,
  ) {
    if (state !== "done" && state !== "same") return;
    this.kept.delete(job.key);
    this.kept.set(job.key, { ...by, text, shown: true });
    this.writeSoon();
  }

  private load(): Promise<void> {
    return (this.loading ??= (async () => {
      this.unread = !(await this.read());
      for (const job of this.jobs.values())
        if (job.state === "idle" && this.recall(job)) this.tell(job);
    })());
  }

  /** What is in the file, below what is newer. False if that can't be read. */
  private async read(): Promise<boolean> {
    try {
      const path = this.path();
      if (!(await IOUtils.exists(path))) return true;
      const file = JSON.parse(
        await IOUtils.readUTF8(path, { decompress: true }),
      );
      const later = new Map(this.kept);
      this.kept.clear();
      for (const entry of Array.isArray(file?.texts) ? file.texts : []) {
        const [key, raw] = Array.isArray(entry) ? entry : [];
        const { text, service, via, first, shown } = raw ?? {};
        if (
          typeof key === "string" &&
          /^[ta]\w+$/.test(key) &&
          (text === "" || clean(text, MOST_RESULT)) &&
          (via === "plugin" || via === "microsoft" || via === "google")
        )
          this.kept.set(key, {
            text,
            via,
            service: String(service ?? "").slice(0, 100),
            first: String(first ?? "").slice(0, 200),
            shown: shown !== false,
          });
      }
      for (const [key, one] of later) this.kept.set(key, one);
      return true;
    } catch (error) {
      this.host.log("[translate] the kept ones can't be read", error);
      return false;
    }
  }

  private writeSoon() {
    if (this.closed) return;
    this.timer ??= this.host.setTimeout(() => void this.write(), WRITE_AFTER);
  }

  private write(): Promise<void> {
    if (this.timer === undefined) return this.writing;
    this.host.clearTimeout(this.timer);
    this.timer = undefined;
    return (this.writing = this.writing.then(async () => {
      // Another program may have held it for a moment. If it still can't be
      // read it is broken, and what is new takes its place.
      if (this.unread) await this.read();
      this.unread = false;
      for (const kind of ["title", "abstract"] as const) {
        const keys = [...this.kept.keys()].filter((key) => key[0] === kind[0]);
        for (const key of keys.slice(0, -MOST_KEPT[kind]))
          this.kept.delete(key);
      }
      try {
        const path = this.path();
        const text = JSON.stringify({ v: 1, texts: [...this.kept] });
        await IOUtils.writeUTF8(path, text, {
          compress: true,
          tmpPath: `${path}.tmp`,
        });
      } catch (error) {
        this.host.log("[translate] they can't be kept", error);
      }
    }));
  }
}
