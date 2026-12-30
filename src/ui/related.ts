import { registerItemSection } from "./itemSection";
import { createSearch, actionButton, setListMessage } from "./controls";
import { config } from "../../package.json";
import { getLocaleID, getString } from "../utils/locale";
import { itemSubject } from "../core/subject";
import { SOURCE_NAME } from "../core/types";
import {
  hasRelatedSource,
  leaveRelated,
  loadRelated,
  relatedOf,
  showRelated,
  toggleRelated,
} from "../model/related";
import type { RelatedList } from "../model/related";
import { isShown } from "../model/list";
import type { ListView } from "../model/list";
import { renderRefRow, filterRows } from "./rows";
import { guard, guardAsync } from "../utils/guard";
import type { RowContext } from "./rows";

/**
 * "Related Papers" item pane section — recommendations for the current
 * item. Manual links remain first; remote recommendations show which lists
 * they came from (model/related.ts).
 */

const panels = new WeakMap<HTMLElement, { dispose(): void; toggle(): void }>();

function isOpen(body: HTMLElement): boolean {
  const section = body.closest("collapsible-section") as
    (Element & { open?: boolean }) | null;
  const doc = body.ownerDocument;
  return section?.open !== false && !!doc && !doc.hidden;
}

/** What the sources answered, next to the ranking. */
function sourceStatus(list: RelatedList): string {
  if (!hasRelatedSource(list.subject))
    return getString("related-no-identifier");
  if (list.failed) return getString("panel-load-failed");
  const { result } = list;
  if (!result) return "";
  const available = result.sources.filter(({ status }) => status === "ready");
  const unavailable = available.length < result.sources.length;
  return getString(
    !result.complete
      ? "related-loading-more"
      : unavailable
        ? available.length
          ? "related-partial"
          : "panel-load-failed"
        : "related-ranking",
    {
      args: {
        sources: available.map(({ source }) => SOURCE_NAME[source]).join(" + "),
      },
    },
  );
}

/** Why the list is empty. */
function emptyMessage(list: RelatedList) {
  const { result } = list;
  if (!hasRelatedSource(list.subject)) return "related-no-identifier";
  if (list.failed) return "panel-load-failed";
  if (!result) return list.loading ? "panel-loading" : "related-empty";
  if (!result.complete) return "panel-loading";
  const unavailable = result.sources.filter(
    ({ status }) => status === "unavailable",
  ).length;
  return unavailable === result.sources.length
    ? "panel-load-failed"
    : unavailable
      ? "related-partial-empty"
      : "related-empty-result";
}

export function registerRelatedSection() {
  registerItemSection({
    paneID: "related-papers",
    pluginID: config.addonID,
    header: {
      l10nID: getLocaleID("item-section-related-head-text"),
      icon: `chrome://${config.addonRef}/content/icons/related.svg`,
    },
    sidenav: {
      l10nID: getLocaleID("item-section-related-sidenav-tooltip"),
      icon: `chrome://${config.addonRef}/content/icons/20/related.svg`,
    },
    onItemChange: guard(
      "related.onItemChange",
      ({ body, item, setEnabled, setSectionSummary }) => {
        panels.get(body)?.dispose();
        // The collapsed header would otherwise keep the last item's count.
        setSectionSummary("");
        setEnabled(!!item?.isRegularItem?.());
        return true;
      },
    ),
    onToggle: guard("related.onToggle", ({ body }) =>
      panels.get(body)?.toggle(),
    ),
    onDestroy: guard("related.onDestroy", ({ body }) =>
      panels.get(body)?.dispose(),
    ),
    onRender: () => {},
    onAsyncRender: guardAsync(
      "related.onAsyncRender",
      async ({ body, item, setSectionSummary }) => {
        if (!item?.isRegularItem?.()) return;
        const doc = body.ownerDocument!;
        panels.get(body)?.dispose();
        body.textContent = "";
        body.classList.add("references-panel");
        body.classList.add("references-related-panel");
        const related = relatedOf(itemSubject(item));

        const toolbar = doc.createElement("div");
        toolbar.className = "references-toolbar";
        const count = doc.createElement("span");
        count.className = "references-count";
        toolbar.append(count);
        const reload = actionButton(
          doc,
          "references-icon-refresh",
          getString("related-refresh"),
          getString("related-refresh-tip"),
        );
        reload.addEventListener("click", () => void loadRelated(related, true));
        toolbar.append(reload);
        body.append(toolbar);
        const search = createSearch(
          body,
          getString("related-search-placeholder"),
        );
        const status = doc.createElement("div");
        status.className = "references-related-status";
        status.setAttribute("role", "status");
        status.title = getString("related-ranking-tip");
        body.append(status);

        const list = doc.createElement("div");
        list.className = "references-list";
        body.append(list);
        search.addEventListener("input", () => filterRows(list, search.value));

        const ctx: RowContext = {
          hostItem: item,
          list,
          numbered: false,
          editable: false,
          compact: true,
        };
        const paintRows = () => {
          list.textContent = "";
          related.refs.forEach((_, i) => {
            const row = renderRefRow(ctx, related.refs, i);
            row.classList.add("references-related-row");
            const evidence = related.evidence[i];
            const reason = doc.createElement("div");
            reason.className = "references-related-reason";
            reason.textContent = evidence
              ? evidence
                  .map(({ source, rank }) =>
                    getString("related-source-rank", {
                      args: { source: SOURCE_NAME[source], rank },
                    }),
                  )
                  .join(" · ")
              : getString("related-manual");
            reason.title = getString(
              evidence ? "related-ranking-tip" : "related-manual-tip",
            );
            row.append(reason);
          });
          if (search.value) filterRows(list, search.value);
        };
        const paintStatus = () => {
          const { refs, result, loading } = related;
          reload.disabled = loading || !hasRelatedSource(related.subject);
          list.setAttribute("aria-busy", String(loading));
          status.textContent = sourceStatus(related);
          if (!refs.length) {
            const message = emptyMessage(related);
            setListMessage(list, getString(message));
            // One line is enough to say why there is nothing.
            if (
              message === "panel-load-failed" ||
              message === "related-no-identifier"
            )
              status.textContent = "";
          }
          // Before a source has answered, an empty list is not zero papers.
          const known =
            refs.length > 0 ||
            (!!result?.complete &&
              result.sources.some((source) => source.status === "ready"));
          count.textContent = known
            ? `${refs.length} ${getString("related-count-suffix")}`
            : "";
          setSectionSummary(known ? `${refs.length}` : "");
        };
        let disposed = false;
        const view: ListView = {
          live: () => !disposed && isOpen(body) && list.isConnected,
          update: (change) => {
            if (change === "rows") paintRows();
            paintStatus();
          },
        };
        const toggle = () => {
          if (disposed) return;
          toggleRelated(related, view);
          // A collapsed section is told nothing, yet its button must not
          // stay busy for the load that was just stopped.
          if (!isShown(related, view)) paintStatus();
        };
        doc.addEventListener("visibilitychange", toggle);
        panels.set(body, {
          dispose() {
            disposed = true;
            doc.removeEventListener("visibilitychange", toggle);
            panels.delete(body);
            leaveRelated(related, view);
          },
          toggle,
        });
        showRelated(related, view);
      },
    ),
  });
}
