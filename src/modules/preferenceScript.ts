import { wireTest } from "./apiTest";
import { config } from "../../package.json";
import { getPref, setPref } from "../utils/prefs";
import { getSecret, setSecret, type Secret } from "../utils/credentials";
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

/** Not a declarative preference: it is kept in the login manager. */
async function wireSecret(
  root: HTMLElement,
  name: Secret,
  test?: ReturnType<typeof wireTest>,
) {
  const id = name === "CNKI" ? "CNKI-password" : name;
  const input = root.querySelector<HTMLInputElement>(`#refs-pref-${id}`);
  if (!input) return;
  let edits = 0;
  input.addEventListener("input", () => {
    edits++;
    test?.reset(false, true);
  });
  input.addEventListener("change", async () => {
    const edit = ++edits;
    // The session belongs to the password before.
    if (name === "CNKI") setPref("CNKI.token", "");
    const saved = await setSecret(name, input.value.trim());
    if (edit === edits && input.isConnected) test?.reset(saved);
  });
  const secret = await getSecret(name);
  if (edits || !input.isConnected) return;
  input.value = secret;
  test?.reset(true);
}

/** Keep Zotero's declarative preference bindings; wire only UI behavior. */
export async function registerPrefsScripts(win: Window) {
  const root = win.document.getElementById(
    "refs-preferences",
  ) as HTMLElement | null;
  if (!root || root.hasAttribute("data-wired")) return;
  root.setAttribute("data-wired", "true");
  wireReviewSettings(root);
  void wireSecret(root, "s2ApiKey", wireTest(root, "s2ApiKey"));
  void wireSecret(root, "openAlexApiKey", wireTest(root, "openAlexApiKey"));
  void wireSecret(root, "CNKI");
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
      if (key === "CNKI.username") setPref("CNKI.token", "");
    },
    true,
  );
}
