import { wireTest } from "./apiTest";
import { config } from "../../package.json";
import { getPref, setPref } from "../utils/prefs";
import { getCNKIPassword, setCNKIPassword } from "../utils/credentials";
import {
  getReviewKey,
  isReviewEndpoint,
  setReviewKey,
} from "../utils/reviewKey";

function wireReviewSettings(root: HTMLElement) {
  const provider = root.querySelector<HTMLSelectElement>(
    "#refs-pref-reviewProvider",
  );
  if (!provider) return;
  const field = (name: string) =>
    root.querySelector<HTMLInputElement>(`#refs-pref-review${name}`)!;
  const model = field("Model");
  const path = field("CLIPath");
  const url = field("Endpoint");
  const key = field("Key");
  const test = wireTest(root, "reviewKey");
  model.addEventListener("input", () => test?.invalidate());
  const error = root.querySelector<HTMLElement>("#refs-review-key-error")!;
  const endpointError = root.querySelector<HTMLElement>(
    "#refs-review-endpoint-error",
  )!;
  const guides = Array.from(provider.options, (option) =>
    root.querySelector<HTMLElement>(
      "#refs-review-setup-" + option.getAttribute("value"),
    )!,
  );
  const show = (input: HTMLInputElement, visible: boolean) => {
    (input.parentElement as HTMLElement).hidden = !visible;
  };
  let revision = 0;
  const endpoint = () =>
    provider.value === "compatible" ? url.value.trim() : "";
  const update = async () => {
    const version = ++revision;
    const service = provider.value;
    const guide = guides[provider.selectedIndex] ?? guides[0];
    for (const item of guides) item.hidden = item !== guide;
    provider.setAttribute("aria-describedby", "refs-review-intro " + guide.id);
    const cli = service === "claude" || service === "codex";
    const compatible = service === "compatible";
    const api = compatible || service === "openai" || service === "anthropic";
    show(model, api || cli);
    model.required = api;
    root.querySelector<HTMLElement>("#refs-review-model-cli")!.hidden = !cli;
    root.querySelector<HTMLElement>("#refs-review-model-api")!.hidden = !api;
    model.setAttribute(
      "aria-describedby",
      cli ? "refs-review-model-cli" : "refs-review-model-api",
    );
    show(path, cli);
    show(url, compatible);
    const invalid = compatible && !isReviewEndpoint(endpoint());
    endpointError.hidden = !invalid || !url.value;
    url.setAttribute("aria-invalid", String(!endpointError.hidden));
    show(key, api);
    key.disabled = !api || invalid;
    key.value = "";
    if (test) test.box.hidden = !api;
    test?.reset(false);
    error.hidden = true;
    if (key.disabled) return;
    const stored = await getReviewKey(service, endpoint());
    if (revision === version && key.isConnected) {
      key.value = stored;
      test?.reset(true);
    }
  };
  // Zotero writes declaratively bound preferences on *every input*. Never
  // persist a pasted URL with credentials, even while the field is edited.
  url.value = getPref("reviewEndpoint") || "";
  let lastURL = url.value;
  const saveURL = () => {
    if (url.value === lastURL || provider.value !== "compatible") return;
    lastURL = url.value;
    const value = endpoint();
    setPref("reviewEndpoint", isReviewEndpoint(value) ? value : "");
    void update();
  };
  url.addEventListener("input", saveURL);
  url.addEventListener("change", saveURL);
  provider.addEventListener("change", () => {
    // A path is for one CLI only. Keep it when temporarily disabling review.
    const name = provider.value;
    if ((name === "codex" || name === "claude") && path.value) {
      const executable = path.value.split(/[\\/]/).pop()?.toLowerCase();
      if (executable !== name && executable !== name + ".exe") {
        path.value = "";
        setPref("reviewCLIPath", "");
      }
    }
    void update();
  });
  provider.addEventListener("syncfrompreference", update);
  key.addEventListener("input", () => {
    ++revision;
    test?.reset(false, true);
    error.hidden = true;
  });
  key.addEventListener("change", async () => {
    if (key.disabled) return;
    const version = ++revision;
    const saved = await setReviewKey(
      provider.value,
      endpoint(),
      key.value.trim(),
    );
    if (revision === version && key.isConnected) {
      error.hidden = saved;
      test?.reset(saved);
    }
  });
  provider.value = getPref("reviewProvider") || "off";
  void update();
}

/** Keep Zotero's declarative preference bindings; wire only UI behavior. */
export async function registerPrefsScripts(_window: Window) {
  if (!addon.data.prefs) {
    addon.data.prefs = { window: _window } as any;
  } else {
    addon.data.prefs.window = _window;
  }
  const root = _window.document.getElementById(
    "refs-preferences",
  ) as HTMLElement | null;
  if (!root || root.hasAttribute("data-wired")) return;
  root.setAttribute("data-wired", "true");
  wireReviewSettings(root);
  wireTest(root, "s2ApiKey");
  wireTest(root, "openAlexApiKey");
  // Not a declarative preference: the password is kept in the login manager.
  const cnkiPassword = root.querySelector<HTMLInputElement>(
    "#refs-pref-CNKI-password",
  );
  if (cnkiPassword) {
    let edited = false;
    cnkiPassword.addEventListener("input", () => {
      edited = true;
    });
    cnkiPassword.addEventListener("change", async () => {
      setPref("CNKI.token", "");
      if (await setCNKIPassword(cnkiPassword.value.trim()))
        setPref("CNKI.password", "");
    });
    const password = await getCNKIPassword();
    if (!edited && cnkiPassword.isConnected)
      cnkiPassword.value =
        password || ((getPref("CNKI.password") as string) ?? "");
  }
  const tabs = Array.from(
    root.querySelectorAll("[role=tab]"),
  ) as HTMLButtonElement[];
  const activate = (tab: HTMLButtonElement) => {
    for (const candidate of tabs) {
      const selected = candidate === tab;
      candidate.setAttribute("aria-selected", String(selected));
      candidate.tabIndex = selected ? 0 : -1;
      const panel = root.querySelector<HTMLElement>(
        `#${candidate.getAttribute("aria-controls")}`,
      );
      if (panel) panel.hidden = !selected;
    }
  };
  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => activate(tab));
    tab.addEventListener("keydown", (event: KeyboardEvent) => {
      let next: number;
      if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
      else if (event.key === "ArrowLeft")
        next = (index + tabs.length - 1) % tabs.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = tabs.length - 1;
      else return;
      event.preventDefault();
      activate(tabs[next]);
      tabs[next].focus();
    });
  });
  // Capture before Zotero's change binding: reject out-of-range values and
  // restore the previous value instead of persisting invalid configuration.
  root.addEventListener(
    "change",
    (event: Event) => {
      const input = event.target as HTMLInputElement;
      if (input.localName !== "input") return;
      const key = input
        .getAttribute("preference")
        ?.replace(`${config.prefsPrefix}.`, "") as Parameters<
        typeof getPref
      >[0];
      if (!key) return;
      if (
        !input.validity.valid ||
        (input.type === "number" && input.value === "")
      ) {
        event.stopImmediatePropagation();
        input.reportValidity();
        input.value = String(getPref(key) ?? "");
        return;
      }
      if (key === "CNKI.username" || key === "CNKI.password")
        setPref("CNKI.token", "");
    },
    true,
  );
}
