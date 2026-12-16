import { testReviewAPI } from "../pdf/reviewProvider";
import { getPref } from "../utils/prefs";
import { getString } from "../utils/locale";
import { setTimeout, clearTimeout } from "../utils/window";

type Field = "s2ApiKey" | "openAlexApiKey" | "reviewKey";

export async function verifyKey(
  field: Field,
  key: string,
  signal: AbortSignal,
) {
  try {
    if (!key || !/^[!-~]+$/.test(key)) return "invalid";
    if (field === "reviewKey") {
      await testReviewAPI(signal);
    } else {
      const s2 = field === "s2ApiKey";
      const response = await fetch(
        s2
          ? "https://api.semanticscholar.org/graph/v1/paper/649def34f8be52c8b66281af98ae884c09aef38b?fields=title"
          : "https://api.openalex.org/rate-limit",
        {
          headers: s2
            ? { "x-api-key": key }
            : { Authorization: "Bearer " + key },
          signal,
          credentials: "omit",
          redirect: "error",
          cache: "no-store",
          referrerPolicy: "no-referrer",
        },
      );
      if (response.status !== 200) throw response.status;
      const result: {
        paperId?: string;
        rate_limit?: { credits_remaining?: number };
        error?: unknown;
      } = (await response.json()) as object;
      if (
        s2
          ? result?.paperId !== "649def34f8be52c8b66281af98ae884c09aef38b"
          : !result?.rate_limit || result?.error
      )
        return "unexpected";
      if (!s2 && result.rate_limit?.credits_remaining === 0) return "limited";
    }
    return "passed";
  } catch (status) {
    if (status === 401 || status === 403) return "invalid";
    if (status === 429 || status === 402) return "limited";
    if (status === 400 || status === 404 || status === 422)
      return "configuration";
    if (signal.aborted || status instanceof TypeError || Number(status) >= 500)
      return "network";
    return "unexpected";
  }
}

export function wireTest(root: HTMLElement, field: Field) {
  const find = <T extends HTMLElement>(suffix: string) =>
    root.querySelector<T>("#refs-pref-" + field + suffix)!;
  const input = find<HTMLInputElement>("");
  const box = find<HTMLElement>("-check");
  if (!box || !input) return;
  const button = find<HTMLButtonElement>("-test");
  const saved = find<HTMLElement>("-saved");
  const result = find<HTMLElement>("-result");
  const reveal = find<HTMLButtonElement>("-reveal");
  const ai = field === "reviewKey";
  let active: AbortController | undefined;
  let stored = false;
  const reset = (ok: boolean, pending = false) => {
    active?.abort();
    active = undefined;
    stored = ok;
    const filled = !!input.value.trim();
    saved.textContent = pending
      ? getString("api-pending")
      : ok && filled
        ? getString("api-saved")
        : !ok && !ai
          ? getString("api-unsaved")
          : "";
    result.textContent = filled && ok ? getString("api-unverified") : "";
    button.disabled = !filled || !ok || input.disabled;
    reveal.disabled = !filled || input.disabled;
    if (!filled) mask(true);
  };
  function mask(hidden: boolean) {
    input.type = hidden ? "password" : "text";
    reveal.textContent = getString(hidden ? "api-show" : "api-hide");
  }
  reveal.addEventListener("click", () => mask(input.type !== "password"));
  mask(true);
  if (field !== "reviewKey") {
    const sync = () => reset(input.value === String(getPref(field) || ""));
    input.addEventListener("input", () => void Promise.resolve().then(sync));
    input.addEventListener("change", () => void Promise.resolve().then(sync));
    input.addEventListener(
      "syncfrompreference",
      () => void Promise.resolve().then(sync),
    );
    sync();
  }
  button.addEventListener("click", async () => {
    if (!stored || button.disabled || active) return;
    if (ai && !String(getPref("reviewModel") || "").trim()) {
      result.textContent = getString("api-configuration");
      return;
    }
    const controller = new (Zotero.getMainWindow().AbortController)();
    active = controller;
    button.disabled = true;
    result.textContent = getString("api-testing");
    const timer = setTimeout(() => controller.abort(), ai ? 30000 : 12000);
    try {
      const state = await verifyKey(
        field,
        input.value.trim(),
        controller.signal,
      );
      if (active === controller && button.isConnected)
        result.textContent = getString(`api-${state}`);
    } finally {
      clearTimeout(timer);
      if (active === controller) {
        active = undefined;
        button.disabled = false;
      }
    }
  });
  return { box, reset, invalidate: () => reset(stored) };
}
