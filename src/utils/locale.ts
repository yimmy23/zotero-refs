import { config } from "../../package.json";
import type { FluentMessageId } from "../../typings/i10n";

/** What to read from a message: an attribute, values for its placeables. */
interface Reading {
  branch?: string;
  args?: Record<string, unknown>;
}

/** The scaffold prefixes every file and message with the add-on's short name. */
const prefixed = (name: string) => `${config.addonRef}-${name}`;

/** Zotero looks some messages up itself; this is the ID to hand it. */
export const getLocaleID = (id: FluentMessageId) => prefixed(id);

/** Messages without values, which a long list asks for in every row. */
const known = new Map<string, string>();

export function initLocale() {
  known.clear();
  const current = new Localization([prefixed("addon.ftl")], true);
  addon.data.locale = { current };
}

/**
 * A message from addon.ftl in Zotero's language. A plain string as the second
 * argument names an attribute ("label", "tooltiptext"). A message that is
 * missing shows its ID, so a gap in a translation is visible but harmless.
 */
export function getString(
  id: FluentMessageId,
  reading: string | Reading = {},
): string {
  const { branch, args }: Reading =
    typeof reading === "string" ? { branch: reading } : reading;
  const fullID = prefixed(id);
  const key = args ? undefined : `${id}.${branch ?? ""}`;
  const last = key && known.get(key);
  if (last) return last;
  const message = addon.data.locale?.current.formatMessagesSync([
    { id: fullID, args },
  ])[0];
  const attributes: { name: string; value: string }[] | null | undefined =
    branch ? message?.attributes : null;
  const text = attributes
    ? attributes.find(({ name }) => name === branch)?.value
    : message?.value;
  if (key && text) known.set(key, text);
  return text || fullID;
}
