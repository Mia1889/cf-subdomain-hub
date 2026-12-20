import { sha256Hex } from "./crypto";
import { Env, OAuthProvider } from "./types";

export const ALL_PROVIDERS: readonly OAuthProvider[] = [
  "gitee",
  "github",
  "discord",
];

export interface OAuthProfile {
  provider: OAuthProvider;
  providerUserId: string;
  username: string;
  name: string;
  avatarUrl: string;
  email: string;
  legacyNumericId: number; // positive Gitee ID or negative surrogate for legacy NOT NULL UNIQUE column
}

export function isOAuthProvider(value: string): value is OAuthProvider {
  return value === "gitee" || value === "github" || value === "discord";
}

export function getProviderCredentials(
  env: Env,
  provider: OAuthProvider
): { clientId: string; clientSecret: string } | null {
  if (provider === "gitee") {
    const clientId = (env.GITEE_CLIENT_ID ?? "").trim();
    const clientSecret = (env.GITEE_CLIENT_SECRET ?? "").trim();
    return clientId && clientSecret ? { clientId, clientSecret } : null;
  }
  if (provider === "github") {
    const clientId = (env.GITHUB_CLIENT_ID ?? "").trim();
    const clientSecret = (env.GITHUB_CLIENT_SECRET ?? "").trim();
    return clientId && clientSecret ? { clientId, clientSecret } : null;
  }
  const clientId = (env.DISCORD_CLIENT_ID ?? "").trim();
  const clientSecret = (env.DISCORD_CLIENT_SECRET ?? "").trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

export function getEnabledProviders(env: Env): OAuthProvider[] {
  return ALL_PROVIDERS.filter((p) => getProviderCredentials(env, p) !== null);
}

export function getProviderLabel(provider: OAuthProvider): string {
  if (provider === "github") return "GitHub";
  if (provider === "discord") return "Discord";
  return "Gitee";
}

export function buildAuthorizeUrl(
  provider: OAuthProvider,
  clientId: string,
  redirectUri: string,
  state: string
): string {
  if (provider === "gitee") {
    const url = new URL("https://gitee.com/oauth/authorize");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "user_info");
    url.searchParams.set("state", state);
    return url.toString();
  }
  if (provider === "github") {
    const url = new URL("https://github.com/login/oauth/authorize");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("scope", "read:user user:email");
    url.searchParams.set("state", state);
    return url.toString();
  }
  const url = new URL("https://discord.com/api/oauth2/authorize");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "identify email");
  url.searchParams.set("state", state);
  return url.toString();
}

async function computeNegativeSurrogateId(
  provider: OAuthProvider,
  providerUserId: string
): Promise<number> {
  const hash = await sha256Hex(`${provider}:${providerUserId}`);
  // 52-bit positive integer negated to stay well within JS safe integer range & avoid Gitee positive IDs
  const val = Number.parseInt(hash.slice(0, 12), 16);
  return -(val > 0 ? val : 1);
}

export async function exchangeCodeAndFetchProfile(
  provider: OAuthProvider,
  code: string,
  redirectUri: string,
  clientId: string,
  clientSecret: string
): Promise<OAuthProfile> {
  if (provider === "gitee") {
    const tokenRes = await fetch("https://gitee.com/oauth/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
      }).toString(),
    });
    if (!tokenRes.ok) {
      throw new Error("获取 Gitee 令牌失败，请检查回调地址与密钥配置");
    }
    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      error_description?: string;
    };
    if (!tokenData.access_token) {
      throw new Error(tokenData.error_description || "Gitee 授权令牌无效");
    }
    const profileRes = await fetch(
      `https://gitee.com/api/v5/user?access_token=${encodeURIComponent(tokenData.access_token)}`,
      { headers: { Accept: "application/json" } }
    );
    if (!profileRes.ok) throw new Error("获取 Gitee 用户信息失败");
    const p = (await profileRes.json()) as {
      id: number;
      login: string;
      name?: string;
      avatar_url?: string;
      email?: string | null;
    };
    if (!p?.id || !p?.login) throw new Error("Gitee 用户数据异常");
    return {
      provider: "gitee",
      providerUserId: String(p.id),
      username: p.login,
      name: p.name || p.login,
      avatarUrl: p.avatar_url || "",
      email: p.email || "",
      legacyNumericId: p.id,
    };
  }

  if (provider === "github") {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri,
      }).toString(),
    });
    if (!tokenRes.ok) {
      throw new Error("获取 GitHub 令牌失败，请检查回调地址与密钥配置");
    }
    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      error_description?: string;
    };
    if (!tokenData.access_token) {
      throw new Error(tokenData.error_description || "GitHub 授权令牌无效");
    }
    const profileRes = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "cf-subdomain-panel",
      },
    });
    if (!profileRes.ok) throw new Error("获取 GitHub 用户信息失败");
    const p = (await profileRes.json()) as {
      id: number;
      login: string;
      name?: string | null;
      avatar_url?: string;
      email?: string | null;
    };
    if (!p?.id || !p?.login) throw new Error("GitHub 用户数据异常");
    const uid = String(p.id);
    return {
      provider: "github",
      providerUserId: uid,
      username: p.login,
      name: p.name || p.login,
      avatarUrl: p.avatar_url || "",
      email: p.email || "",
      legacyNumericId: await computeNegativeSurrogateId("github", uid),
    };
  }

  // Discord
  const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    }).toString(),
  });
  if (!tokenRes.ok) {
    throw new Error("获取 Discord 令牌失败，请检查回调地址与密钥配置");
  }
  const tokenData = (await tokenRes.json()) as {
    access_token?: string;
    error_description?: string;
  };
  if (!tokenData.access_token) {
    throw new Error(tokenData.error_description || "Discord 授权令牌无效");
  }
  const profileRes = await fetch("https://discord.com/api/users/@me", {
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: "application/json",
    },
  });
  if (!profileRes.ok) throw new Error("获取 Discord 用户信息失败");
  const p = (await profileRes.json()) as {
    id: string;
    username: string;
    global_name?: string | null;
    avatar?: string | null;
    email?: string | null;
  };
  if (!p?.id || !p?.username) throw new Error("Discord 用户数据异常");
  const avatarUrl = p.avatar
    ? `https://cdn.discordapp.com/avatars/${encodeURIComponent(p.id)}/${encodeURIComponent(p.avatar)}.png?size=128`
    : "";
  return {
    provider: "discord",
    providerUserId: p.id,
    username: p.username,
    name: p.global_name || p.username,
    avatarUrl,
    email: p.email || "",
    legacyNumericId: await computeNegativeSurrogateId("discord", p.id),
  };
}
