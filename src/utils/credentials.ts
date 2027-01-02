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

let pending: Promise<unknown> = Promise.resolve();

const leftover = (name: Secret) => String(getPref(OLD_PREF[name]) || "").trim();

/**
 * Empty when there is none, or when the login manager can't be read. Nothing is
 * remembered: Zest changes the key for OpenAlex too, and nobody would say so.
 */
export async function getSecret(name: Secret): Promise<string> {
  await pending;
  // One that could not be moved yet is used from where it is.
  const old = leftover(name);
  if (old) return old;
  try {
    const [login] = await loginsOf(name);
    return String(login?.password || "");
  } catch {
    // An error of the login manager can contain what it is about.
    ztoolkit.log(`[credentials] ${name} can't be read`);
    return "";
  }
}

/** One change after the other. Resolves false when one fails. */
function inTurn(name: Secret, change: () => Promise<void>): Promise<boolean> {
  const done = pending.then(async () => {
    try {
      await change();
      return true;
    } catch {
      ztoolkit.log(`[credentials] ${name} can't be saved`);
      return false;
    }
  });
  pending = done;
  return done;
}

/** Store it, or remove it when it is empty. Resolves false on failure. */
export const setSecret = (name: Secret, secret: string) =>
  inTurn(name, async () => {
    await storeLogin(name, secret);
    if (leftover(name)) setPref(OLD_PREF[name], "");
  });

/** Move what earlier versions kept in prefs.js. It stays there until it is. */
export async function moveOldSecrets() {
  for (const name of Object.keys(OLD_PREF) as Secret[])
    await inTurn(name, async () => {
      const old = leftover(name);
      if (!old) return;
      // This one Zest saves too: what is there already is the newer one.
      const newer =
        name === "openAlexApiKey" && (await loginsOf(name)).length > 0;
      if (!newer) await storeLogin(name, old);
      setPref(OLD_PREF[name], "");
    });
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
