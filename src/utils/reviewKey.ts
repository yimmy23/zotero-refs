import { config } from "../../package.json";

const origin = `chrome://${config.addonRef}`;
type LoginManager = typeof Services.logins & {
  modifyLoginAsync?: (old: nsILoginInfo, login: nsILoginInfo) => Promise<void>;
  removeLoginAsync?: (login: nsILoginInfo) => Promise<void>;
};

// The same exact endpoint selects the credential and receives the request.
// Reject ambiguous URL syntax, embedded secrets, and literal loopback hosts.
export function isReviewEndpoint(value: string): boolean {
  if (
    typeof value !== "string" ||
    value.length > 2048 ||
    !/^https:\/\/([\w.-]+|\[[\da-fA-F:]+\])(?::\d+)?\//.test(value) ||
    /[^!-~]|[\\%@?#]/.test(value) ||
    !value.endsWith("/chat/completions")
  )
    return false;
  try {
    const url = new URL(value);
    const path = value.slice(value.indexOf("/", "https://".length));
    if (url.port === "0" || path !== url.pathname) return false;
    const host = url.hostname.replace(/\.$/, "");
    // URL canonicalizes alternate address forms such as 127.1 and [::ffff:127.0.0.1].
    if (host.startsWith("["))
      return !/^\[::1?\]$|^\[::ffff:(?:7f[\da-f]{2}:|0:0\])/.test(host);
    if (/(^|\.)localhost$|^127\.|^0\.0\.0\.0$/.test(host)) return false;
    return host
      .split(".")
      .every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label));
  } catch {
    return false;
  }
}

function realmFor(provider: string, endpoint: string): string {
  if (provider === "compatible" && isReviewEndpoint(endpoint))
    return `review/compatible/${endpoint}`;
  if ((provider === "openai" || provider === "anthropic") && endpoint === "")
    return `review/${provider}`;
  return "";
}

async function find(manager: LoginManager, realm: string) {
  const matches: nsILoginInfo[] = manager.searchLoginsAsync
    ? await manager.searchLoginsAsync({ origin, httpRealm: realm })
    : manager.findLogins(origin, null as any, realm);
  return matches.find((l) => l.origin === origin && l.httpRealm === realm);
}

let pending = Promise.resolve(true);

export async function getReviewKey(
  provider: string,
  endpoint: string,
): Promise<string> {
  const realm = realmFor(provider, endpoint);
  if (!realm) return "";
  try {
    await pending;
    return (await find(Services.logins, realm))?.password || "";
  } catch {
    // The store may be locked. Never log exceptions containing login details.
    return "";
  }
}

/** Serialize read-modify-write to avoid duplicate logins on rapid edits. */
export function setReviewKey(
  provider: string,
  endpoint: string,
  key: string,
): Promise<boolean> {
  const realm = realmFor(provider, endpoint);
  if (!realm || /[^!-~]/.test(key)) return Promise.resolve(false);
  pending = pending.then(async () => {
    try {
      const manager: LoginManager = Services.logins;
      const existing = await find(manager, realm);
      if (!key) {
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
      const login = new LoginInfo(origin, null, realm, provider, key, "", "");
      if (!existing) await manager.addLoginAsync(login);
      else if (manager.modifyLoginAsync)
        await manager.modifyLoginAsync(existing, login);
      else manager.modifyLogin(existing, login);
      return true;
    } catch {
      return false;
    }
  });
  return pending;
}
