import { registerItemSection } from "./itemSection";
import { createSearch, setListMessage } from "./controls";
import { config } from "../../package.json";
import { getLocaleID, getString } from "../utils/locale";
import { getPref } from "../utils/prefs";
import { itemSubject } from "../core/subject";
import {
  citationsOf,
  hasCitationSource,
  leaveCitations,
  loadMoreCitations,
} from "../model/citations";
import type { CitationList } from "../model/citations";
import { soon } from "../model/list";
import type { ListView } from "../model/list";
import { filterRows, renderRefRow } from "./rows";
import { guard, guardAsync } from "../utils/guard";
import type { RowContext } from "./rows";

/**
 * "Cited By" item pane section: works citing the current item, with the
 * same row interactions (popup / import / locate). The pages themselves are
 * loaded in model/citations.ts.
 */

/** Only mounted bodies watch a list; a different item stops watching. */
const watching = new WeakMap<HTMLElement, () => void>();

function disposePanel(body: HTMLElement) {
  watching.get(body)?.();
  watching.delete(body);
}

/** DOM handles of one concrete render of the section body */
interface PanelDOM {
  list: HTMLElement;
  count: HTMLElement;
  more: HTMLButtonElement;
  filter: HTMLInputElement;
  setSummary: (s: string) => void;
}

/** Count, header summary and button. An unknown count is never shown as 0. */
function paintStatus(dom: PanelDOM, citations: CitationList) {
  const { total, exhausted, failed, loading } = citations;
  const shown = citations.refs.length;
  const known = shown > 0 || exhausted;
  dom.list.setAttribute("aria-busy", String(loading));
  dom.count.textContent = known
    ? `${shown}${total ? ` / ${total}` : ""} ${getString(
        "citations-count-suffix",
      )}${failed && shown ? ` · ${getString("panel-load-failed")}` : ""}`
    : "";
  dom.count.title = dom.count.textContent;
  // "+" means "there are more than this" — only true while the total is
  // unknown AND the list has not been exhausted (a source that answered "0"
  // must not read as "0+")
  dom.setSummary(
    known || total !== undefined
      ? `${total ?? shown}${total === undefined && !exhausted ? "+" : ""}`
      : "",
  );
  dom.more.textContent = getString(
    failed ? "panel-retry" : shown ? "citations-load-more" : "citations-load",
  );
  dom.more.disabled = loading;
  dom.more.style.display = exhausted ? "none" : "";
  if (!shown)
    setListMessage(
      dom.list,
      getString(
        loading
          ? "panel-loading"
          : failed
            ? "panel-load-failed"
            : exhausted
              ? "citations-empty"
              : "citations-ready",
      ),
    );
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
        setEnabled(
          !!item?.isRegularItem?.() && hasCitationSource(itemSubject(item)),
        );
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
        const citations = citationsOf(itemSubject(item));
        const doc = body.ownerDocument!;
        body.textContent = "";
        body.classList.add("references-panel");

        const toolbar = doc.createElement("div");
        toolbar.className = "references-toolbar";
        const count = doc.createElement("span");
        count.className = "references-count";
        toolbar.append(count);
        body.append(toolbar);

        // keyword filter over loaded rows — landmark trials have thousands
        // of citing works; 25-per-page with no filter is unusable
        const filter = createSearch(
          body,
          getString("citations-filter-placeholder"),
        );
        const list = doc.createElement("div");
        list.className = "references-list";
        body.append(list);
        filter.addEventListener("input", () => filterRows(list, filter.value));
        const more = doc.createElement("button");
        more.className = "references-button references-load-more";
        more.addEventListener("click", () => loadMoreCitations(citations));
        body.append(more);

        const dom: PanelDOM = {
          list,
          count,
          more,
          filter,
          setSummary: setSectionSummary,
        };
        const ctx: RowContext = {
          hostItem: item,
          list,
          numbered: false,
          editable: false,
        };
        let painted = 0;
        let shown = citations.refs;
        const view: ListView = {
          live: () => list.isConnected,
          update: (change) => {
            if (change === "rows") {
              if (shown !== citations.refs) {
                shown = citations.refs;
                painted = 0;
                list.textContent = "";
              }
              for (; painted < citations.refs.length; painted++)
                renderRefRow(ctx, citations.refs, painted);
              if (filter.value) filterRows(list, filter.value);
            }
            paintStatus(dom, citations);
          },
        };
        citations.views.add(view);
        watching.set(body, () => leaveCitations(citations, view));
        view.update("rows");
        if (!citations.refs.length && getPref("loadingCitations"))
          soon(
            citations,
            view,
            "citations.load",
            () => void loadMoreCitations(citations),
          );
      },
    ),
  });
}
