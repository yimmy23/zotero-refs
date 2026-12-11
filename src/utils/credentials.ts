import { config } from "../../package.json";
import { getPref, setPref } from "./prefs";

/**
 * The 知网研学 password lives in Zotero's login manager (logins.json, encrypted;
 * protected by the primary password when set), never in prefs.js. The username stays a
 * plain pref; it is not a secret and the token cache keys off it.
 */
const LOGIN_ORIGIN = `chrome://${config.addonRef}`;
const LOGIN_REALM = "CNKI";

type LoginManager = typeof Services.logins & {
  modifyLoginAsync?: (
    oldLogin: nsILoginInfo,
    newLogin: nsILoginInfo,
  ) => Promise<void>;
  removeLoginAsync?: (login: nsILoginInfo) => Promise<void>;
};

let pendingWrite = Promise.resolve(true);

async function findLogin(
  manager: LoginManager,
): Promise<nsILoginInfo | undefined> {
  if (typeof manager.searchLoginsAsync === "function") {
    const matches = await manager.searchLoginsAsync({
      origin: LOGIN_ORIGIN,
      httpRealm: LOGIN_REALM,
    });
    return matches[0];
  }
  return manager.findLogins(LOGIN_ORIGIN, null as any, LOGIN_REALM)[0];
}

export async function getCNKIPassword(): Promise<string> {
  try {
    await pendingWrite;
    return (await findLogin(Services.logins))?.password || "";
  } catch (e) {
    ztoolkit.log("[credentials] login manager unavailable", e);
    return "";
  }
}

/** Store (or, when empty, remove) the password. Resolves false on failure. */
export function setCNKIPassword(password: string): Promise<boolean> {
  const save = pendingWrite.then(async () => {
    try {
      const manager: LoginManager = Services.logins;
      // Read the store before adding so concurrent changes can't add duplicates.
      const existing = await findLogin(manager);
      if (!password) {
        if (existing) {
          if (manager.removeLoginAsync)
            await manager.removeLoginAsync(existing);
          else manager.removeLogin(existing);
        }
        return true;
      }
      const LoginInfo = Components.Constructor(
        "@mozilla.org/login-manager/loginInfo;1",
        Components.interfaces.nsILoginInfo,
        "init",
      ) as any;
      const login = new LoginInfo(
        LOGIN_ORIGIN,
        null,
        LOGIN_REALM,
        "CNKI",
        password,
        "",
        "",
      );
      if (!existing) await manager.addLoginAsync(login);
      else if (manager.modifyLoginAsync)
        await manager.modifyLoginAsync(existing, login);
      else manager.modifyLogin(existing, login);
      return true;
    } catch (e) {
      ztoolkit.log("[credentials] storing the CNKI password failed", e);
      return false;
    }
  });
  pendingWrite = save;
  return save;
}

/** Move a password saved by an earlier version out of prefs.js. */
export async function migrateCNKIPassword(): Promise<void> {
  const legacy = ((getPref("CNKI.password") as string) || "").trim();
  if (!legacy) return;
  // Keep the pref until the login manager holds the value: never lose it.
  if (await setCNKIPassword(legacy)) setPref("CNKI.password", "");
}
