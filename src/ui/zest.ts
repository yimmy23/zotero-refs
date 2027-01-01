import type { RefItem } from "../core/types";
import { hueOf } from "./hues";
import type { Hue } from "./hues";

/** The sections Zest has for a paper in the side pane. */
export type ZestSection = "reading" | "annotations" | "info";

/**
 * What Refs reads from Zest when both are installed: the reading status of a
 * paper, the ranks of its journal and the accent colour. Nothing is ever
 * written, and without Zest (or with a version that can't tell) everything
 * works without these.
 */

interface ZestAPI {
  show?(place: { itemID: number; section: ZestSection }): Promise<boolean>;
  openWorkbench?(place: { page: string; itemID: number }): boolean;
  annotationCount?(item: Zotero.Item): number;
  readStatus?(item: Zotero.Item): string;
  /** Pages read, in percent. */
  readingProgress?(item: Zotero.Item): number;
  journalBadges?(
    item: number | undefined,
    journal: string,
    issn: string,
  ): Array<{
    text: string;
    title?: string;
    field?: string;
    /** The user gave this rank a colour of its own. */
    customized?: boolean;
    rgb?: number[];
  }>;
}

function ask<T>(question: (api: ZestAPI) => T | undefined): T | undefined {
  try {
    const api = (Zotero as { Zest?: { api?: ZestAPI } }).Zest?.api;
    return api && question(api);
  } catch {
    return undefined;
  }
}

export function zestAccent(): string | undefined {
  return ask(() => {
    const accent = Zotero.Prefs.get("extensions.zotero.zest.ui.accent", true);
    return typeof accent === "string" && /^#[\da-f]{6}$/i.test(accent)
      ? accent
      : undefined;
  });
}

/** Can Zest be asked to show a paper? Older versions can't. */
export const zestShows = () =>
  ask((api) => typeof api.show === "function") === true;

/** Turn to a paper in Zest. False if that isn't possible. */
export async function showInZest(itemID: number, section: ZestSection) {
  try {
    return (await ask((api) => api.show?.({ itemID, section }))) === true;
  } catch {
    return false;
  }
}

/** Show one of our pages in Zest's workbench, if Zest takes pages in. */
export const openInZest = async (page: string, itemID: number) =>
  (await ask(async (api) => api.openWorkbench?.({ page, itemID }))?.catch(
    () => false,
  )) === true;

/** The user's annotations, if there is a place to look at them. */
export function annotationsOf(item: Zotero.Item): number {
  if (!zestShows()) return 0;
  return ask((api) => Number(api.annotationCount?.(item))) || 0;
}

export interface Reading {
  state: "unread" | "to-read" | "reading" | "read" | "not-reading";
  hue: Hue;
  /** How much of it has been read, in percent. */
  share: number;
}

const STATES: Record<string, Pick<Reading, "state" | "hue">> = {
  New: { state: "unread", hue: "gray" },
  "To Read": { state: "to-read", hue: "blue" },
  "In Progress": { state: "reading", hue: "orange" },
  Read: { state: "read", hue: "green" },
  "Not Reading": { state: "not-reading", hue: "gray" },
};

/** Undefined for a paper without a status, or with one Refs doesn't know. */
export function readingOf(item: Zotero.Item): Reading | undefined {
  return ask((api) => {
    const known = STATES[api.readStatus?.(item) ?? ""];
    if (!known) return undefined;
    const read = Number(api.readingProgress?.(item)) || 0;
    // Something was read, and something is left: the mark shows both.
    return { ...known, share: Math.min(90, Math.max(12, read || 50)) };
  });
}

export interface Label {
  text: string;
  tip?: string;
  hue: Hue;
  own?: number[];
}

/** 1 and Q1 are the best, 4 and Q4 the last of the ranked ones. */
const RANK_HUES: Hue[] = ["plum", "violet", "blue", "teal"];

function rankHue(text: string): Hue {
  const rank = text.match(/(?:^|\D)([1-4])\s*区|\bQ([1-4])\b/i);
  return RANK_HUES[Number(rank?.[1] ?? rank?.[2]) - 1] ?? "gray";
}

/** The ranks Zest shows for a journal. It answers from what it has saved. */
export function journalLabels(info: RefItem): Label[] {
  const badges = ask((api) =>
    api.journalBadges?.(
      info.libItemID,
      info.primaryVenue ?? "",
      info.issn ?? "",
    ),
  );
  return (badges ?? []).map(({ text, title, field, customized, rgb }) => ({
    // A bare number says nothing without Zest's column heading.
    text:
      field === "sciif" && !customized && /^\d/.test(text)
        ? `IF ${text}`
        : text,
    tip: title,
    hue: hueOf(rgb) ?? rankHue(text),
    own: customized && rgb && !hueOf(rgb) ? rgb : undefined,
  }));
}
