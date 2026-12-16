import type { RefItem } from "../core/types";

interface JournalBadge {
  text: string;
  title: string;
  field: string;
  customized: boolean;
  rgb?: number[];
  alpha: number;
  textPref: string;
}

/** Optional, synchronous Zest integration. Never fetch on hover. */
export function journalBadges(info: RefItem) {
  try {
    const api = (Zotero as any).Zest?.api;
    const badges: JournalBadge[] =
      api?.journalBadges?.(
        info.libItemID,
        info.primaryVenue || "",
        info.issn || "",
      ) || [];
    return badges.map(
      ({ text, title, field, customized, rgb, alpha, textPref }) => {
        const auto = textPref === "auto";
        if (!customized && field === "sciif" && /^\d/.test(text))
          text = "IF " + text;
        if (!customized && field === "sci" && /^Q[1-4]/i.test(text))
          text = "JCR " + text;
        return {
          text,
          title,
          styles: rgb
            ? {
                backgroundColor: `rgba(${rgb.join(",")},${auto ? Math.min(alpha, 0.25) : alpha})`,
                color: auto ? "inherit" : textPref,
              }
            : {},
        };
      },
    );
  } catch {
    return [];
  }
}
