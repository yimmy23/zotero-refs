import { needsTranslation, Translator } from "../kit/translate";
import type { Job, Kind } from "../kit/translate";
import { getString } from "../utils/locale";
import { getPref } from "../utils/prefs";
import { clearTimeout, setTimeout } from "../utils/window";
import { button } from "./buttons";

/** The translator of this plugin (kit/translate), and what its state is called. */
export const translator = new Translator({
  setTimeout,
  clearTimeout,
  choice: () => getPref("translateService"),
  others: [],
  log: (message, error) => ztoolkit.log(message, error),
});

/** Somebody can translate such a text, and the user wants it here. */
export const canTranslate = (kind: Kind) =>
  !!getPref("ctrlClickTranslate") && translator.order(kind).length > 0;

/** The text as something to translate, if that would be of any use. */
export function jobFor(text: string, kind: Kind): Job | undefined {
  const job =
    text && canTranslate(kind) ? translator.job(text, kind) : undefined;
  return job && needsTranslation(job) !== "no" ? job : undefined;
}

/**
 * Titles are translated unasked where that is a help: for who installed a
 * plugin to translate, and for who reads Zotero in a language that is far
 * from the one most papers are in.
 */
export const translatesAlone = (job: Job) =>
  !!getPref("translateTitles") &&
  (translator.chosen || /^(?:zh|ja|ko)/i.test(Zotero.locale)) &&
  needsTranslation(job) === "yes";

/** Microsoft has no name of its own in there. */
export const serviceName = (name: string) =>
  name || getString("translate-microsoft");

/** Chinese words have no space around a name that is Chinese as well. */
export const tidy = (text: string) =>
  text.replace(/(?<=\p{Script=Han}) (?=\p{Script=Han})/gu, "");

/** What the user is told when another service had to stand in. */
export const swappedText = ({ service }: Job) =>
  tidy(
    getString("translate-swapped", { args: { source: serviceName(service) } }),
  );

/** What is going on, with the seconds: a wait that moves isn't stuck. */
export function progressText(job: Job): string {
  const args = {
    source: serviceName(job.service),
    seconds: job.slow ? job.still : job.seconds,
    count: job.partial.length,
  };
  const words = getString(
    job.state === "receiving"
      ? job.slow
        ? "translate-stalled"
        : "translate-receiving"
      : job.slow
        ? "translate-slow"
        : job.state === "thinking"
          ? "translate-thinking"
          : "translate-waiting",
    { args },
  );
  return tidy(words);
}

/** How it ended, if that needs saying. */
export function endingText(job: Job): string {
  switch (job.state) {
    case "done":
      return job.swapped && job.shown ? swappedText(job) : "";
    case "same":
      return getString("translate-same");
    case "stopped":
      return getString("translate-stopped");
    case "busy":
      return getString("translate-busy");
    case "failed":
      return getString("translate-failed");
    default:
      return "";
  }
}

/** A way out while a service is slow: the other one. */
export function switchButton(doc: Document, job: Job): HTMLButtonElement {
  return button(doc, {
    kind: "link",
    key: "switch",
    label: getString("translate-switch"),
    run: () => void translator.start(job, { via: "microsoft" }),
  });
}

export const canSwitch = (job: Job) =>
  job.slow &&
  job.via === "plugin" &&
  translator.order(job.kind).includes("microsoft");
