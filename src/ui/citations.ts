import { registerItemSection } from "./itemSection";
import { createSearch, setListMessage } from "./controls";
import { config } from "../../package.json";
import { getLocaleID, getString } from "../utils/locale";
import { getPref } from "../utils/prefs";
import { itemStateKey } from "../core/storage";
import { clearTimeout, setTimeout } from "../utils/window";
import type { Identifiers, RefItem } from "../core/types";
import { getCitationsByAPI } from "../sources";
import type { CitationSource } from "../sources";
import {
  hostIdentifiers,
  identifierKey,
  identifiersConflict,
  normalizeTitle,
} from "../core/text";
import { filterRows, renderRefRow } from "./rows";
import { guard, guardAsync } from "../utils/guard";
import type { RowContext } from "./rows";

/**
 * "Cited By" item pane section (new feature): works citing the current
 * item, paged, with the same row interactions (popup / import / locate).
 *
 * The section body is shared across item switches — loadMore works only
 * against the DOM elements captured at its own render, and bails out once
 * they are detached.
 */

interface CitationsState {
  itemID: number;
  stateKey: string;
  refs: RefItem[];
  total?: number;
  nextOffset: number;
  exhausted: boolean;
  loading: boolean;
  /** source that served page 1 — later pages stay on it */
  source?: CitationSource;
  /** OpenAlex uses page numbers, so changing limits would move the boundary. */
  openAlexPageSize?: number;
  retry?: boolean;
  /** identity keys of everything shown, for cross-page dedupe */
  seen: Map<string, Identifiers>;
  /**
   * DOM of the FRESHEST render of this item's section. A loadMore that
   * outlives its own render must paint into the current body, not the
   * detached one it was started from — otherwise the page it fetched is
   * committed to state but never shown.
   */
  doms: Set<PanelDOM>;
}

/** Index all stable aliases, even if a later page newly supplies a DOI. */
function isNewCitation(seen: Map<string, Identifiers>, ref: RefItem): boolean {
  const ids: Identifiers = {};
  const keys: string[] = [];
  for (const name of ["DOI", "s2", "openAlex", "PMID", "arXiv"]) {
    const raw = ref.identifiers[name];
    if (typeof raw !== "string" || !raw.trim()) continue;
    const value =
      name === "DOI" || name === "PMID" || name === "arXiv"
        ? identifierKey(name, raw)
        : raw.trim().toLowerCase();
    ids[name] = value;
    keys.push(`${name}:${value}`);
  }
  if (!keys.length) {
    const title = normalizeTitle(ref.title || ref.text);
    if (!title) return false;
    keys.push(`title:${title}`);
  }
  const previous = keys
    .map((key) => seen.get(key))
    .find((known) => known && !identifiersConflict(known, ids));
  // Keep identity snapshots separate from the displayed, locally enriched rows.
  const identity = previous ? Object.assign(previous, ids) : ids;
  for (const key of keys) if (!seen.has(key)) seen.set(key, identity);
  return !previous;
}

const states = new Map<string, CitationsState>();
/** Only mounted bodies subscribe to cached data; a different item unsubscribes. */
const subscriptions = new WeakMap<HTMLElement, () => void>();

function disposePanel(body: HTMLElement) {
  subscriptions.get(body)?.();
  subscriptions.delete(body);
}

function idsOf(item: Zotero.Item): Identifiers | null {
  const ids = hostIdentifiers(item);
  return Object.keys(ids).length ? ids : null;
}

/** DOM handles of one concrete render of the section body */
interface PanelDOM {
  list: HTMLElement;
  count: HTMLElement;
  more: HTMLButtonElement;
  filter?: HTMLInputElement;
  setSummary: (s: string) => void;
}

/** Count, header summary and button. An unknown count is never shown as 0. */
function paintStatus(dom: PanelDOM, state: CitationsState) {
  const shown = state.refs.length;
  const known = shown > 0 || state.exhausted || state.total !== undefined;
  dom.count.textContent = known
    ? `${shown}${state.total ? ` / ${state.total}` : ""} ${getString(
        "citations-count-suffix",
      )}${state.retry && shown ? ` · ${getString("panel-load-failed")}` : ""}`
    : "";
  dom.count.title = dom.count.textContent;
  // "+" means "there are more than this" — only true while the total is
  // unknown AND the list has not been exhausted (a source that answered "0"
  // must not read as "0+")
  dom.setSummary(
    known
      ? `${state.total ?? shown}${
          state.total === undefined && !state.exhausted ? "+" : ""
        }`
      : "",
  );
  dom.more.textContent = getString(
    state.retry
      ? "panel-retry"
      : shown
        ? "citations-load-more"
        : "citations-load",
  );
  dom.more.disabled = state.loading;
  dom.more.style.display = state.exhausted ? "none" : "";
}

async function loadMore(item: Zotero.Item, state: CitationsState) {
  const current = () =>
    state.doms.size > 0 &&
    !item.deleted &&
    itemStateKey(item) === state.stateKey &&
    addon.data.alive;
  if (!current() || state.loading || state.exhausted) return;
  const ids = idsOf(item);
  if (!ids) return;
  state.loading = true;
  for (const dom of state.doms) {
    if (!current() || !dom.list.isConnected) {
      state.doms.delete(dom);
      continue;
    }
    dom.more.disabled = true;
    dom.list.setAttribute("aria-busy", "true");
    if (!state.refs.length)
      setListMessage(dom.list, getString("panel-loading"));
  }
  let failed = false;
  try {
    const pageSize =
      state.openAlexPageSize ??
      Math.max(
        5,
        Math.min(100, Math.trunc(Number(getPref("citationsPageSize"))) || 25),
      );
    const page = await getCitationsByAPI(
      ids,
      state.nextOffset,
      pageSize,
      state.source,
      state.retry ? { cachePolicy: "refresh" } : undefined,
    );
    if (!current()) return;
    if (
      page === null ||
      (page.nextOffset != null &&
        (!Number.isSafeInteger(page.nextOffset) ||
          page.nextOffset <= state.nextOffset))
    ) {
      // Do not commit an invalid cursor or replay it from the HTTP cache.
      failed = true;
    } else {
      state.source = page.source;
      if (page.source === "openalex") state.openAlexPageSize = pageSize;
      state.total = page.total ?? state.total;
      state.nextOffset =
        page.nextOffset ?? state.nextOffset + page.items.length;
      // S2 can filter out a whole page of missing citingPaper records.
      // Its next cursor, not the displayed row count, determines completion.
      state.exhausted =
        page.source === "semanticscholar"
          ? page.nextOffset == null
          : !page.items.length ||
            (state.total !== undefined && state.nextOffset >= state.total);
      const fresh = page.items.filter((r) => isNewCitation(state.seen, r));
      const start = state.refs.length;
      state.refs.push(...fresh);
      // paint into the FRESHEST render of this item's section (the body
      // may have been rebuilt while the request ran); every render paints
      // exactly state.refs.length rows, so `start` always lines up
      for (const live of state.doms) {
        if (!current() || !live.list.isConnected) {
          state.doms.delete(live);
          continue;
        }
        const ctx: RowContext = {
          hostItem: item,
          list: live.list,
          numbered: false,
          editable: false,
        };
        for (let i = start; i < state.refs.length; i++) {
          renderRefRow(ctx, state.refs, i);
        }
        if (live.filter?.value) filterRows(live.list, live.filter.value);
      }
    }
  } catch (e) {
    ztoolkit.log("[citations] load failed", e);
    failed = true;
  } finally {
    state.loading = false;
    state.retry = failed;
    for (const live of state.doms) {
      if (!current() || !live.list.isConnected) {
        state.doms.delete(live);
        continue;
      }
      live.list.setAttribute("aria-busy", "false");
      if (!state.refs.length)
        setListMessage(
          live.list,
          getString(
            failed
              ? "panel-load-failed"
              : state.exhausted
                ? "citations-empty"
                : "citations-ready",
          ),
        );
      paintStatus(live, state);
    }
  }
}

export function registerCitationsSection() {
  registerItemSection({
    paneID: "citations",
    pluginID: config.addonID,
    header: {
      l10nID: getLocaleID("item-section-citations-head-text"),
      icon: `chrome://${config.addonRef}/content/icons/citations.svg`,
    },
    sidenav: {
      l10nID: getLocaleID("item-section-citations-sidenav-tooltip"),
      icon: `chrome://${config.addonRef}/content/icons/20/citations.svg`,
    },
    onItemChange: guard(
      "citations.onItemChange",
      ({ body, item, setEnabled, setSectionSummary }) => {
        disposePanel(body);
        // The collapsed header would otherwise keep the last item's count.
        setSectionSummary("");
        setEnabled(!!item?.isRegularItem?.() && !!idsOf(item));
        return true;
      },
    ),
    onDestroy: guard("citations.onDestroy", ({ body }) => disposePanel(body)),
    onRender: () => {},
    onAsyncRender: guardAsync(
      "citations.onAsyncRender",
      async ({ body, item, setSectionSummary }) => {
        disposePanel(body);
        if (!item?.isRegularItem?.()) return;
        const stateKey = itemStateKey(item);
        let state = states.get(stateKey);
        const doc = body.ownerDocument!;
        body.textContent = "";
        (body as HTMLElement).classList.add("references-panel");

        const toolbar = doc.createElement("div");
        toolbar.className = "references-toolbar";
        const count = doc.createElement("span");
        count.className = "references-count";
        toolbar.append(count);
        body.append(toolbar);

        // keyword filter over loaded rows — landmark trials have thousands
        // of citing works; 25-per-page with no filter is unusable
        const input = createSearch(
          body as HTMLElement,
          getString("citations-filter-placeholder"),
        );

        const list = doc.createElement("div");
        list.className = "references-list";
        body.append(list);
        input.addEventListener("input", () => filterRows(list, input.value));

        const more = doc.createElement("button");
        more.className = "references-button references-load-more";
        body.append(more);

        const dom: PanelDOM = {
          list,
          count,
          more,
          filter: input,
          setSummary: setSectionSummary,
        };
        more.addEventListener("click", () => loadMore(item, state!));

        if (!state) {
          state = {
            itemID: item.id,
            stateKey,
            refs: [],
            nextOffset: 0,
            exhausted: false,
            loading: false,
            seen: new Map(),
            doms: new Set(),
          };
          // bound per-session memory: drop the oldest items' states
          if (states.size >= 150) {
            const oldest = states.keys().next().value;
            if (oldest !== undefined) states.delete(oldest);
          }
          states.set(stateKey, state);
        }
        // every render (fresh or repeat) owns the panel from now on
        for (const old of state.doms)
          if (!old.list.isConnected) state.doms.delete(old);
        state.doms.add(dom);
        let autoFetchTimer: number | undefined;
        const subscribedState = state;
        subscriptions.set(body, () => {
          clearTimeout(autoFetchTimer);
          subscribedState.doms.delete(dom);
        });
        if (!state.refs.length)
          setListMessage(
            list,
            getString(
              state.loading
                ? "panel-loading"
                : state.exhausted
                  ? "citations-empty"
                  : "citations-ready",
            ),
          );
        paintStatus(dom, state);
        if (state.refs.length) {
          // re-render existing page(s)
          const ctx: RowContext = {
            hostItem: item,
            list,
            numbered: false,
            editable: false,
          };
          for (let i = 0; i < state.refs.length; i++) {
            renderRefRow(ctx, state.refs, i);
          }
          return;
        }
        if (getPref("loadingCitations")) {
          // settle debounce outside the awaited render (see section.ts);
          // `list` detaches whenever ANY item re-renders the shared body,
          // so this also skips items the user merely arrow-keyed past
          autoFetchTimer = setTimeout(
            guard("citations.autoFetch", () => {
              if (!list.isConnected) return;
              void loadMore(item, state);
            }),
            350,
          );
        }
      },
    ),
  });
}

export function invalidateCitations(removed: ReadonlySet<number>) {
  for (const [key, state] of states) {
    if (!removed.has(state.itemID)) continue;
    state.doms.clear();
    states.delete(key);
  }
}
