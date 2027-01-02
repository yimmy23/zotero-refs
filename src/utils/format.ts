/** Numbers and dates the way Zotero's language writes them. */

/** A formatter takes much longer to make than to use. */
const made = new Map<string, unknown>();

function formatter<T>(kind: string, make: (locale: string) => T): T {
  const { locale } = Zotero;
  const key = `${locale} ${kind}`;
  if (!made.has(key)) made.set(key, make(locale));
  return made.get(key) as T;
}

/** "7,168" */
export const numberText = (count: number) =>
  formatter("number", (locale) => new Intl.NumberFormat(locale)).format(count);

/** "7,168", but "17K": never more than five characters. */
export const shortNumber = (count: number) =>
  count < 10_000
    ? numberText(count)
    : formatter(
        "short",
        (locale) => new Intl.NumberFormat(locale, { notation: "compact" }),
      ).format(count);

/**
 * About how wide a text is, in em. Chinese, Japanese and Korean letters are as
 * wide as high, others about half of that.
 */
export const roughWidth = (text: string) =>
  text.replace(/[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7ff\uf900-\uff60]/g, "xx")
    .length * 0.56;

const DAY = 24 * 60 * 60 * 1000;
const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0);

/** "today", "3 days ago", and after a week the date. */
export function dayText(time: number): string {
  const days = Math.round((midnight(Date.now()) - midnight(time)) / DAY);
  if (days < 7)
    return formatter(
      "days",
      (locale) => new Intl.RelativeTimeFormat(locale, { numeric: "auto" }),
    ).format(-days, "day");
  return formatter(
    "date",
    (locale) =>
      new Intl.DateTimeFormat(locale, {
        year: "numeric",
        month: "short",
        day: "numeric",
      }),
  ).format(time);
}
