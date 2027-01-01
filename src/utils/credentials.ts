import { loginsOf, storeLogin } from "../kit/logins";
import { config } from "../../package.json";
import { getPref, setPref } from "./prefs";

/**
 * Passwords and keys live in Zotero's login manager (logins.json, encrypted;
 * protected by the primary password when there is one), never in prefs.js.
 * Each is named as the preference that held it before, CNKI's password aside.
 */
const OLD_PREF = {
  CNKI: "CNKI.password",
  s2ApiKey: "s2ApiKey",
  openAlexApiKey: "openAlexApiKey",
} as const;
export type Secret = keyof typeof OLD_PREF;

/** What was read or saved last, so that not every request asks again. */
const known = new Map<Secret, string>();
let pending: Promise<unknown> = Promise.resolve();

const leftover = (name: Secret) => String(getPref(OLD_PREF[name]) || "").trim();

/** Empty when there is none, or when the login manager can't be read. */
export async function getSecret(name: Secret): Promise<string> {
  await pending;
  // One that could not be moved yet is used from where it is.
  const old = leftover(name);
  if (old) return old;
  const before = known.get(name);
  if (before !== undefined) return before;
  try {
    const [login] = await loginsOf(name);
    const secret = String(login?.password || "");
    known.set(name, secret);
    return secret;
  } catch {
    // An error of the login manager can contain what it is about.
    ztoolkit.log(`[credentials] ${name} can't be read`);
    return "";
  }
}

/** Store it, or remove it when it is empty. Resolves false on failure. */
export function setSecret(name: Secret, secret: string): Promise<boolean> {
  const save = pending.then(async () => {
    known.delete(name);
    try {
      await storeLogin(name, secret);
    } catch {
      ztoolkit.log(`[credentials] ${name} can't be saved`);
      return false;
    }
    known.set(name, secret);
    if (leftover(name)) setPref(OLD_PREF[name], "");
    return true;
  });
  pending = save;
  return save;
}

/** Move what earlier versions kept in prefs.js. It stays there until it is. */
export async function moveOldSecrets() {
  for (const name of Object.keys(OLD_PREF) as Secret[]) {
    const old = leftover(name);
    if (old) await setSecret(name, old);
  }
}

/** Settings that nothing reads any more, most of them since the graph went. */
export function dropOldSettings() {
  const gone =
    "notInLibraryOpacity graphPopupDelay popupFadeMs popupBackgroundColor " +
    "popupTitleColor arXivInfoIndex DOIInfoIndex PMIDInfoIndex TitleInfoIndex " +
    "loadingRelated loadingCitations graphEnable graphMaxNodes";
  for (const name of gone.split(" "))
    Zotero.Prefs.clear(`${config.prefsPrefix}.${name}`, true);
}
