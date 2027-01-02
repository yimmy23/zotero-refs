import { config } from "../../package.json";

/**
 * Keys in Firefox's login manager. What is thrown here could contain one, so
 * whoever calls this catches it and logs nothing.
 */
const HERE = `chrome://${config.addonRef}`;

/**
 * Keys that Zest and Refs have in common: one record, where Refs has always
 * kept it. Entered or removed in either, it is so for both.
 */
const SHARED: Record<string, string> = { openAlexApiKey: "chrome://refs" };

const originOf = (name: string) => SHARED[name] ?? HERE;

export async function loginsOf(name: string): Promise<any[]> {
  const found = await Services.logins.searchLoginsAsync({
    origin: originOf(name),
    httpRealm: name,
  });
  return (found || []).filter((login: any) => login.username === name);
}

/** Zotero 10 has only the second of the two, Zotero 11 only the first. */
async function removeLogin(login: unknown) {
  const manager = Services.logins as any;
  if (manager.removeLoginAsync) await manager.removeLoginAsync(login);
  else await manager.removeLogin(login);
}

/** Afterwards the login manager has this key, or none. Throws if not. */
export async function storeLogin(name: string, key: string) {
  for (const login of await loginsOf(name)) await removeLogin(login);
  if (key) {
    const LoginInfo = Components.Constructor(
      "@mozilla.org/login-manager/loginInfo;1",
      Ci.nsILoginInfo,
      "init",
    ) as any;
    await Services.logins.addLoginAsync(
      new LoginInfo(originOf(name), null, name, name, key, "", ""),
    );
  }
  // some managers fail without a word
  const [now, ...more] = await loginsOf(name);
  if (more.length || (now?.password ?? "") !== key)
    throw new Error("The login manager did not do as it was told");
}
