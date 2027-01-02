import type { Subject } from "../core/subject";
import { collapseText } from "../core/text";
import type { RefItem } from "../core/types";
import type { Arrangement, Order } from "../model/arrange";
import { CORRECTIONS } from "../model/corrections";
import {
  askCitations,
  citationsOf,
  findOwnCiters,
  hasCitationSource,
  leaveCitations,
  loadMoreCitations,
  reloadCitations,
  showCitations,
} from "../model/citations";
import type { CitationList } from "../model/citations";
import { mayAsk } from "../model/list";
import { countMentions, mentionsOf } from "../model/mentions";
import type { Change, ListView } from "../model/list";
import {
  beginEdit,
  correctEntry,
  findReaderForItem,
  forgetCorrection,
  isEditable,
  leaveReferences,
  loadReferences,
  placeCorrection,
  referencesOf,
  showReferences,
  sourcesOf,
} from "../model/references";
import type { ReferenceList } from "../model/references";
import {
  hasRelatedSource,
  leaveRelated,
  loadRelated,
  relatedOf,
  showRelated,
} from "../model/related";
import type { RelatedList } from "../model/related";
import { dayText } from "../utils/format";
import { getString } from "../utils/locale";
import { clearTimeout, setTimeout } from "../utils/window";
import { hasPDF, openOwnPDF, run } from "./actions";
import type { Place } from "./actions";
import type { MenuEntry } from "./menu";
import type { Notice } from "./notices";
import { editRow } from "./paperRow";
import { numberOf, printedOf, rawOf, sourceName } from "./paperText";
import { Sheet } from "./sheet";
import type { Blank, Foot, SheetHost, Step } from "./sheet";

// ---------- what the paper cites ----------

export class ReferencesSheet extends Sheet<ReferenceList> {
  private readonly numbers = new Map<RefItem, string>();
  /** It is known by now what is saved, and whether more will come. */
  private settled = false;

  constructor(host: SheetHost) {
    super(host, "references", ["printed", "mentioned", "cited", "newest"]);
  }

  protected find(subject: Subject) {
    return referencesOf(subject);
  }

  protected begin(data: ReferenceList, view: ListView) {
    void showReferences(data, view).then(() => {
      if (this.view !== view || this.settled) return;
      this.settled = true;
      this.host.changed(this);
    });
  }

  protected end(data: ReferenceList, view: ListView) {
    this.settled = false;
    this.numbers.clear();
    leaveReferences(data, view);
  }

  protected opened(_data: ReferenceList, view: ListView) {
    view.update("rows");
  }

  protected heard({ refs }: ReferenceList, change: Change) {
    if (change !== "rows") return;
    this.numbers.clear();
    refs.forEach((ref, index) => this.numbers.set(ref, numberOf(ref, index)));
    if (this.data) void countMentions(this.data);
  }

  protected mentions(ref: RefItem) {
    return mentionsOf(ref);
  }

  protected number(ref: RefItem) {
    return this.numbers.get(ref) ?? "";
  }

  protected heads(rows: RefItem[]) {
    const tail =
      this.order === "printed" ? rows.filter((ref) => ref.onlineOnly) : [];
    if (!tail.length) return undefined;
    const text = getString("row-online-only", { args: { count: tail.length } });
    return new Map([[tail[0], this.group(text)]]);
  }

  protected orderName(order: Order) {
    // Some sources don't keep the order in which the paper cites.
    const printed = [...this.numbers.values()].some(Boolean);
    return order === "printed" && !printed
      ? getString("order-usual")
      : super.orderName(order);
  }

  count() {
    return this.data?.refs.length || undefined;
  }

  searchHint() {
    return getString("search-list", {
      args: { count: this.data?.refs.length ?? 0 },
    });
  }

  foot(): Foot {
    const { data } = this;
    if (!data?.refs.length) return { text: "" };
    const { refs, loading, progress, provisional, readAt } = data;
    if (loading) {
      const steps = [progress?.pdf, progress?.online].filter(Boolean);
      return {
        text: provisional
          ? getString("busy-pdf")
          : steps.join(" · ") || getString("busy-references"),
      };
    }
    if (this.narrowed) return this.part(refs.length);
    const names = new Set(sourcesOf(refs).map(sourceName));
    return {
      text: [[...names].join(" + "), readAt && dayText(readAt)]
        .filter(Boolean)
        .join(" · "),
    };
  }

  blank(): Blank {
    const { data, place } = this;
    if (!data || !place) return { title: "" };
    if (data.refs.length) return this.unmatched(data.refs.length);
    if (this.coming) return { title: getString("busy-references") };
    // Not worth a word yet: it takes no longer than a blink.
    if (!this.settled) return { title: "" };
    const { item } = data.subject;
    const pdf = !!item && hasPDF(item);
    const closed = pdf && this.fromPDF(data, place);
    switch (data.absence) {
      case undefined:
        return {
          title: getString("blank-references"),
          hint: getString("blank-references-hint"),
          step: {
            label: getString("read-now"),
            main: true,
            run: () => this.load(true),
          },
        };
      case "offline":
        return {
          title: getString("blank-offline"),
          ...(closed || {
            hint: getString("blank-offline-hint"),
            step: this.retry(),
          }),
        };
      case "unverified":
        return {
          title: getString("blank-no-id-references"),
          ...(closed || {
            hint: getString("failed-verification"),
            step: this.retry(),
          }),
        };
      case "nowhere":
        return {
          title: getString("blank-nowhere"),
          hint: getString("blank-nowhere-hint"),
          step: this.fromPage(),
        };
    }
    const asked = data.absence === "unlisted";
    const title = getString(
      asked ? "blank-not-online" : "blank-no-id-references",
    );
    if (closed) return { title, ...closed };
    return {
      title,
      hint: getString(asked ? "blank-add-pdf" : "blank-no-id-or-pdf"),
      step: asked ? this.retry() : this.fillIn(),
    };
  }

  /** What the online sources don't have, the PDF has. */
  private fromPDF({ needsOpening }: ReferenceList, place: Place) {
    const step: Blank["step"] = needsOpening
      ? {
          label: getString("do-open-pdf"),
          icon: "book",
          run: () => run(place, openOwnPDF(place)),
        }
      : {
          label: getString("do-read-pdf"),
          icon: "page",
          run: () => this.load(true),
        };
    return {
      hint: getString(needsOpening ? "blank-open-pdf" : "blank-read-pdf"),
      step: { ...step, main: true },
    };
  }

  protected warning(list: ReferenceList): Notice | undefined {
    if (list.loading || !list.refs.length) return undefined;
    if (list.failed)
      return {
        kind: "error",
        text: getString("failed-references"),
        action: this.retry(),
      };
    const [note] = list.notes;
    return (
      note && {
        kind: note === "unsaved" ? "error" : "info",
        text: getString(`note-${note}`, {
          args: { count: list.loose?.length ?? 0, file: CORRECTIONS },
        }),
        action:
          note === "partial" || note === "unreviewed"
            ? this.retry()
            : undefined,
      }
    );
  }

  refresh() {
    this.load(false);
  }

  /** The user asked for it: the PDF is read even if it isn't open. */
  private load(useCache: boolean, fromCurrentPage = false) {
    if (this.data)
      void loadReferences(this.data, {
        useCache,
        fromCurrentPage,
        closedPDF: true,
      });
  }

  /** Theses have a list after every chapter: read the one that is open. */
  private fromPage(): Step {
    const { data } = this;
    return {
      label: getString("do-read-page"),
      icon: "page",
      disabled: !data || data.loading || !findReaderForItem(data.subject.item),
      run: () => this.load(false, true),
    };
  }

  protected readings(): MenuEntry[] {
    const { data } = this;
    if (!data?.subject.item) return [];
    return [this.fromPage(), ...this.looseCorrections(data)];
  }

  /** What the user corrected, and what a new list has no entry for. */
  private looseCorrections(data: ReferenceList): MenuEntry[] {
    const { loose = [] } = data;
    if (!loose.length) return [];
    const chosen = this.box.selection.all();
    const entry = chosen.length === 1 ? chosen[0] : undefined;
    return [
      {
        label: getString("loose", { args: { count: loose.length } }),
        icon: "edit",
        lines: () =>
          loose.map((correction) => ({
            label: collapseText(printedOf(correction), 70),
            lines: () => [
              {
                label: getString("loose-use", {
                  args: { number: (entry && Number(this.number(entry))) || 0 },
                }),
                icon: "check",
                disabled: !entry || !isEditable(data) || data.loading,
                run: () => {
                  const row = placeCorrection(data, correction, entry!);
                  if (this.data === data) this.box.select(row);
                },
              },
              {
                label: getString("loose-delete"),
                icon: "close",
                run: () => forgetCorrection(data, correction),
              },
            ],
          })),
      },
    ];
  }

  protected placeOf(data: ReferenceList): Place {
    const correct = (ref: RefItem) => this.correct(data, ref);
    return Object.defineProperty(super.placeOf(data), "correct", {
      // A list that is still being read, or not all there, can't be edited.
      get: () => (isEditable(data) && !data.loading ? correct : undefined),
    });
  }

  private correct(data: ReferenceList, ref: RefItem) {
    this.host.clear?.();
    const row = this.box.viewOf(ref);
    if (!row) return;
    beginEdit(data);
    editRow(row.element, rawOf(ref), (text, left) => {
      // It may have been read again in the meantime.
      const corrected =
        text && data.refs.includes(ref) ? correctEntry(data, ref, text) : ref;
      row.update();
      if (this.data !== data) return;
      if (this.rows.includes(corrected)) this.box.select(corrected);
      if (!left) this.box.element.focus({ preventScroll: true });
    });
  }
}

// ---------- who cites the paper ----------

/** Nobody is asked while someone is typing. */
const TYPING = 400;

/** The order chosen last. It counts for the next paper, too. */
let newestFirst = false;

/** How many papers answer the question, all pages together. */
function sizeOf({ refs, exhausted, found, total, query }: CitationList) {
  if (exhausted) return refs.length;
  return found ?? (query.words || query.reviews ? undefined : total);
}

/**
 * There can be thousands of them, so they come page by page, and the source
 * sorts and searches all of them. What the user wants to know is part of the
 * list: whoever shows it shows the answer to the same question.
 */
export class CitationsSheet extends Sheet<CitationList> {
  private reviews = false;
  private typing?: number;

  constructor(host: SheetHost) {
    super(host, "citations", ["cited", "newest"]);
  }

  protected find(subject: Subject) {
    return citationsOf(subject);
  }

  private readonly question = () => ({
    newest: newestFirst,
    reviews: this.reviews,
    words: this.words,
  });

  protected begin(data: CitationList, view: ListView) {
    const asks = (this.open || this.host.eager) && mayAsk(data.subject);
    showCitations(data, view, asks ? this.question : undefined);
  }

  protected end(data: CitationList, view: ListView) {
    this.hush();
    this.reviews = false;
    leaveCitations(data, view);
  }

  protected opened(data: CitationList, view: ListView) {
    view.update("rows");
    void askCitations(data, this.question());
  }

  protected closed() {
    this.hush();
  }

  protected heard({ asking, query }: CitationList) {
    // What is being typed isn't asked yet.
    if (this.typing !== undefined) return;
    const { newest, reviews, words } = asking?.query ?? query;
    this.order = newest ? "newest" : "cited";
    this.reviews = !!reviews;
    this.words = words ?? "";
  }

  protected recounted(data: CitationList) {
    super.recounted(data);
    void findOwnCiters(data);
  }

  /** What the library has comes first. Nobody knows which are reviews. */
  protected ahead({ own = [] }: CitationList) {
    return this.reviews ? [] : own;
  }

  protected heads(rows: RefItem[]) {
    const own = new Set(this.data?.own);
    const first = rows[0];
    if (!own.has(first)) return undefined;
    const count = rows.filter((ref) => own.has(ref)).length;
    const heads = new Map([
      [first, this.group(getString("cited-own", { args: { count } }))],
    ]);
    const other = rows.find((ref) => !own.has(ref));
    if (other) heads.set(other, this.group(getString("cited-online")));
    return heads;
  }

  protected task(): Arrangement {
    return { order: "printed", only: this.only, words: "" };
  }

  private hush() {
    clearTimeout(this.typing);
    this.typing = undefined;
  }

  protected again() {
    this.hush();
    super.again();
    if (this.data) void askCitations(this.data, this.question());
  }

  sort(order: Order) {
    newestFirst = order === "newest";
    super.sort(order);
  }

  search(words: string) {
    if (words === this.words) return;
    this.words = words;
    this.hush();
    this.typing = setTimeout(() => this.again(), TYPING);
    this.host.changed(this);
  }

  clear() {
    this.reviews = false;
    super.clear();
  }

  get filtered() {
    return super.filtered || this.reviews;
  }

  protected filters(): MenuEntry[] {
    return [
      {
        label: getString("only-reviews"),
        checked: this.reviews,
        run: () => {
          this.reviews = !this.reviews;
          this.again();
        },
      },
    ];
  }

  count() {
    return this.data?.total;
  }

  searchHint() {
    const total = this.data?.total;
    return total
      ? getString("search-citations", { args: { count: total } })
      : getString("search-papers");
  }

  foot(): Foot {
    const { data } = this;
    if (!data) return { text: "" };
    if (!data.refs.length) {
      // The library knows some, and the sources weren't asked or know none.
      if (!this.rows.length || (data.exhausted && !data.failed))
        return { text: "" };
      const { title, step } = this.blank();
      return { text: title, step };
    }
    if (data.asking && data.loading)
      return { text: getString("busy-citations") };
    const seen = data.refs.length;
    const size = sizeOf(data);
    const args = {
      seen,
      total: size ?? 0,
      shown: this.rows.filter((ref) => !data.own?.includes(ref)).length,
    };
    const text =
      this.only !== "all" || this.host.years?.()
        ? "foot-seen-some"
        : size === undefined
          ? "foot-seen"
          : size > seen
            ? "foot-seen-of"
            : "foot-all";
    return {
      text: getString(text, { args }),
      tip: data.source && sourceName(data.source),
      step: this.more(data, size === undefined ? Infinity : size - seen),
    };
  }

  private more(data: CitationList, left: number): Step | undefined {
    if (data.failed) return this.retry();
    if (data.exhausted) return undefined;
    const count = Math.max(1, Math.min(data.pageSize ?? left, left));
    return {
      label: data.loading
        ? getString("busy-more")
        : Number.isFinite(count)
          ? getString("show-more", { args: { count } })
          : getString("show-more-unknown"),
      disabled: data.loading,
      run: () => void loadMoreCitations(data),
    };
  }

  /** What failed is asked again; what is here stays. */
  protected retry(): Step {
    return {
      ...super.retry(),
      run: () => {
        if (this.data) void loadMoreCitations(this.data);
      },
    };
  }

  blank(): Blank {
    const { data } = this;
    if (!data) return { title: "" };
    if (!hasCitationSource(data.subject))
      return {
        title: getString("blank-no-id-citations"),
        hint: getString("blank-no-id"),
        step: this.fillIn(),
      };
    if (data.refs.length) return this.unmatched(data.refs.length);
    if (this.coming) return { title: getString("busy-citations") };
    if (data.failed)
      return {
        title: getString("blank-offline-citations"),
        hint: getString("blank-offline-hint"),
        step: this.retry(),
      };
    if (!data.exhausted)
      return {
        title: getString("blank-citations"),
        hint: getString("blank-citations-hint"),
        step: {
          label: getString("read-now"),
          main: true,
          run: () => void askCitations(data, this.question()),
        },
      };
    if (this.words || this.reviews)
      return {
        title: getString("blank-unmatched"),
        hint: this.words
          ? getString("blank-unmatched-citations", {
              args: { words: this.words },
            })
          : getString("blank-only-reviews"),
        step: { label: getString("clear-filter"), run: () => this.clear() },
      };
    return {
      title: getString("blank-uncited"),
      hint: data.source
        ? getString("blank-uncited-hint", {
            args: { source: sourceName(data.source) },
          })
        : undefined,
    };
  }

  protected warning({ failed, refs }: CitationList): Notice | undefined {
    if (!failed || !refs.length) return undefined;
    return {
      kind: "error",
      text: getString("failed-citations"),
      action: this.retry(),
    };
  }

  refresh() {
    if (this.data) void reloadCitations(this.data);
  }
}

// ---------- what else is worth reading ----------

export class RelatedSheet extends Sheet<RelatedList> {
  private readonly evidence = new Map<
    RefItem,
    RelatedList["evidence"][number]
  >();

  constructor(host: SheetHost) {
    super(host, "related", ["printed", "cited", "newest"]);
  }

  protected find(subject: Subject) {
    return relatedOf(subject);
  }

  /** Recommendations are only looked for while someone could see them. */
  protected live() {
    const wanted = this.open || !!this.host.eager;
    return super.live() && wanted && this.host.visible();
  }

  protected begin(data: RelatedList, view: ListView) {
    if (this.open || this.host.eager)
      showRelated(data, view, mayAsk(data.subject));
  }

  protected end(data: RelatedList, view: ListView) {
    this.evidence.clear();
    leaveRelated(data, view);
  }

  protected opened(data: RelatedList, view: ListView) {
    showRelated(data, view, false);
    void loadRelated(data);
  }

  protected closed(data: RelatedList, view: ListView) {
    if (!this.host.eager) leaveRelated(data, view);
  }

  sighted() {
    if (this.data && this.view) this.begin(this.data, this.view);
  }

  protected heard({ refs, evidence }: RelatedList, change: Change) {
    if (change !== "rows") return;
    this.evidence.clear();
    refs.forEach((ref, index) => this.evidence.set(ref, evidence[index]));
  }

  protected heads(rows: RefItem[]) {
    if (this.order !== "printed") return undefined;
    const isOwn = (ref: RefItem) => !this.evidence.get(ref);
    const own = rows.find(isOwn);
    const other = rows.find((ref) => !isOwn(ref));
    if (!own) return undefined;
    const heads = new Map([[own, this.group(getString("related-own"))]]);
    if (other) heads.set(other, this.group(getString("tab-related")));
    return heads;
  }

  protected orderName(order: Order) {
    return order === "printed"
      ? getString("order-usual")
      : super.orderName(order);
  }

  protected placeOf(data: RelatedList): Place {
    return {
      ...super.placeOf(data),
      reason: (ref) =>
        this.evidence
          .get(ref)
          ?.map(({ source, rank }) =>
            getString("related-source-rank", {
              args: { source: sourceName(source), rank },
            }),
          )
          .join(" · ") ?? getString("related-manual"),
    };
  }

  /** There are as many as the sources care to name. */
  count() {
    return undefined;
  }

  searchHint() {
    return getString("search-list", {
      args: { count: this.data?.refs.length ?? 0 },
    });
  }

  /** The sources that did, or did not, answer. */
  private sources(status: "ready" | "unavailable") {
    return (this.data?.result?.sources ?? [])
      .filter((entry) => entry.status === status)
      .map(({ source }) => sourceName(source))
      .join(" + ");
  }

  foot(): Foot {
    const { data } = this;
    if (!data?.refs.length) return { text: "" };
    if (!hasRelatedSource(data.subject))
      return { text: getString("foot-no-id"), step: this.fillIn() };
    if (data.loading) return { text: getString("busy-related") };
    if (this.narrowed) return this.part(data.refs.length);
    const silent = this.sources("unavailable");
    if (data.failed || silent)
      return {
        text: silent
          ? getString("foot-silent", { args: { source: silent } })
          : getString("failed-related"),
        step: this.retry(),
      };
    return { text: this.sources("ready"), tip: getString("related-tip") };
  }

  blank(): Blank {
    const { data } = this;
    if (!data) return { title: "" };
    if (data.refs.length) return this.unmatched(data.refs.length);
    if (!hasRelatedSource(data.subject))
      return {
        title: getString("blank-no-id-related"),
        hint: getString("blank-no-id"),
        step: this.fillIn(),
      };
    if (this.coming) return { title: getString("busy-related") };
    const answered = this.sources("ready");
    const silent = this.sources("unavailable");
    if (data.failed || (silent && !answered))
      return {
        title: getString("blank-offline-related"),
        hint: getString("blank-offline-hint"),
        step: this.retry(),
      };
    if (!data.result)
      return {
        title: getString("blank-related"),
        hint: getString("blank-related-hint"),
        step: {
          label: getString("read-now"),
          main: true,
          run: () => void loadRelated(data),
        },
      };
    return {
      title: getString("blank-unrelated"),
      hint: silent && getString("foot-silent", { args: { source: silent } }),
      step: silent ? this.retry() : undefined,
    };
  }

  /** The line below the rows says it already. */
  protected warning() {
    return undefined;
  }

  /** Only who didn't answer is asked again. */
  protected retry(): Step {
    return {
      ...super.retry(),
      run: () => {
        if (this.data) void loadRelated(this.data);
      },
    };
  }

  refresh() {
    if (this.data) void loadRelated(this.data, true);
  }
}
