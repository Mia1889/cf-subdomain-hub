import {
  createCfDnsRecord,
  deleteCfDnsRecord,
  updateCfDnsRecord,
} from "./cloudflare";
import { randomHex, sha256Hex } from "./crypto";
import {
  buildAuthorizeUrl,
  exchangeCodeAndFetchProfile,
  getEnabledProviders,
  getProviderCredentials,
  getProviderLabel,
  isOAuthProvider,
} from "./oauth";
import { Env, OAuthProvider, SubdomainRow, SubdomainStatus, UserRow } from "./types";
import { renderFaviconSvg, renderHomePage } from "./ui";
import {
  normalizePrefix,
  parseCsvSet,
  validatePrefix,
  validateRecordInput,
} from "./validation";

const SESSION_COOKIE = "sd_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const OAUTH_STATE_TTL_SECONDS = 60 * 10; // 10 minutes

function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders?: HeadersInit
): Response {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  if (extraHeaders) {
    new Headers(extraHeaders).forEach((value, key) => headers.set(key, value));
  }
  return new Response(JSON.stringify(data), { status, headers });
}

function parseCookies(cookieHeader: string | null): Map<string, string> {
  const map = new Map<string, string>();
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) map.set(key, decodeURIComponent(val));
  }
  return map;
}

function buildCookieHeader(
  request: Request,
  name: string,
  value: string,
  maxAge: number
): string {
  const isHttps = new URL(request.url).protocol === "https:";
  const attrs = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];
  if (isHttps) attrs.push("Secure");
  return attrs.join("; ");
}

function isRequireApproval(env: Env): boolean {
  return (env.REQUIRE_APPROVAL ?? "true").trim().toLowerCase() !== "false";
}

function getDefaultMaxDomains(env: Env): number {
  const n = Number.parseInt(env.MAX_DOMAINS_PER_USER ?? "1", 10);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

function getCheckinTarget(env: Env): number {
  const n = Number.parseInt(env.CHECKIN_DAYS_FOR_BONUS ?? "15", 10);
  return Number.isFinite(n) && n >= 1 ? n : 15;
}

function getBeijingDateString(): string {
  // Asia/Shanghai is UTC+8 with no DST
  const now = new Date(Date.now() + 8 * 60 * 60 * 1000);
  return now.toISOString().slice(0, 10);
}

function isAdminUser(env: Env, user: UserRow): boolean {
  const provider = user.provider || "gitee";
  const login = (user.gitee_login || "").toLowerCase();
  const uid = (user.provider_user_id || "").toLowerCase();

  if (provider === "github") {
    return parseCsvSet(env.ADMIN_GITHUB_LOGINS).has(login);
  }
  if (provider === "discord") {
    const discordAdmins = parseCsvSet(env.ADMIN_DISCORD_LOGINS);
    return discordAdmins.has(login) || (uid !== "" && discordAdmins.has(uid));
  }
  return parseCsvSet(env.ADMIN_GITEE_LOGINS).has(login);
}

function getEffectiveQuota(env: Env, user: UserRow): number {
  if (user.max_domains !== null && user.max_domains >= 0) {
    return user.max_domains;
  }
  return getDefaultMaxDomains(env) + (user.bonus_domains ?? 0);
}

function getRedirectUri(request: Request, provider: OAuthProvider): string {
  const url = new URL(request.url);
  return `${url.origin}/auth/${provider}/callback`;
}

function authErrorRedirect(request: Request, message: string): Response {
  const url = new URL(request.url);
  const target = new URL("/", url.origin);
  target.searchParams.set("auth_error", message);
  return Response.redirect(target.toString(), 302);
}

async function getCurrentUser(
  request: Request,
  env: Env
): Promise<UserRow | null> {
  const cookies = parseCookies(request.headers.get("Cookie"));
  const rawToken = cookies.get(SESSION_COOKIE);
  if (!rawToken) return null;

  const tokenHash = await sha256Hex(rawToken);
  const now = Math.floor(Date.now() / 1000);

  const row = await env.DB.prepare(
    `SELECT u.* FROM sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`
  )
    .bind(tokenHash, now)
    .first<UserRow>();

  return row ?? null;
}

async function cleanupExpiredAuth(env: Env): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  await Promise.allSettled([
    env.DB.prepare("DELETE FROM oauth_states WHERE expires_at <= ?").bind(now).run(),
    env.DB.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(now).run(),
  ]);
}

async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const data = await request.json();
    if (data && typeof data === "object" && !Array.isArray(data)) {
      return data as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

async function handleOAuthLogin(
  request: Request,
  env: Env,
  provider: OAuthProvider
): Promise<Response> {
  const creds = getProviderCredentials(env, provider);
  if (!creds) {
    return authErrorRedirect(
      request,
      `站点尚未启用 ${getProviderLabel(provider)} 登录，请选择其他方式`
    );
  }

  await cleanupExpiredAuth(env);

  const state = randomHex(16);
  const expiresAt = Math.floor(Date.now() / 1000) + OAUTH_STATE_TTL_SECONDS;
  await env.DB.prepare(
    "INSERT INTO oauth_states (state, provider, expires_at) VALUES (?, ?, ?)"
  )
    .bind(state, provider, expiresAt)
    .run();

  const authUrl = buildAuthorizeUrl(
    provider,
    creds.clientId,
    getRedirectUri(request, provider),
    state
  );

  return Response.redirect(authUrl, 302);
}

async function handleOAuthCallback(
  request: Request,
  env: Env,
  provider: OAuthProvider
): Promise<Response> {
  const label = getProviderLabel(provider);
  const creds = getProviderCredentials(env, provider);
  if (!creds) {
    return authErrorRedirect(request, `站点尚未启用 ${label} 登录`);
  }

  const url = new URL(request.url);
  if (url.searchParams.get("error")) {
    return authErrorRedirect(request, `已取消 ${label} 授权登录`);
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) {
    return authErrorRedirect(request, "缺少授权参数，请重新登录");
  }

  const now = Math.floor(Date.now() / 1000);
  const stateRow = await env.DB.prepare(
    "SELECT state, provider, expires_at FROM oauth_states WHERE state = ?"
  )
    .bind(state)
    .first<{ state: string; provider: string; expires_at: number }>();

  if (!stateRow || stateRow.expires_at <= now || stateRow.provider !== provider) {
    return authErrorRedirect(request, "登录请求已过期或平台不匹配，请重新登录");
  }

  // Single-use state
  await env.DB.prepare("DELETE FROM oauth_states WHERE state = ?").bind(state).run();

  let profile;
  try {
    profile = await exchangeCodeAndFetchProfile(
      provider,
      code,
      getRedirectUri(request, provider),
      creds.clientId,
      creds.clientSecret
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : `${label} 登录失败`;
    return authErrorRedirect(request, msg);
  }

  // Upsert user by (provider, provider_user_id)
  const existing = await env.DB.prepare(
    "SELECT * FROM users WHERE provider = ? AND provider_user_id = ?"
  )
    .bind(profile.provider, profile.providerUserId)
    .first<UserRow>();

  if (existing) {
    await env.DB.prepare(
      `UPDATE users
       SET gitee_login = ?, name = ?, avatar_url = ?, email = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
      .bind(
        profile.username,
        profile.name,
        profile.avatarUrl,
        profile.email,
        existing.id
      )
      .run();
  } else {
    await env.DB.prepare(
      `INSERT INTO users (gitee_id, gitee_login, provider, provider_user_id, name, avatar_url, email, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))`
    )
      .bind(
        profile.legacyNumericId,
        profile.username,
        profile.provider,
        profile.providerUserId,
        profile.name,
        profile.avatarUrl,
        profile.email
      )
      .run();
  }

  const user = await env.DB.prepare(
    "SELECT * FROM users WHERE provider = ? AND provider_user_id = ?"
  )
    .bind(profile.provider, profile.providerUserId)
    .first<UserRow>();

  if (!user) {
    return authErrorRedirect(request, "保存用户信息失败");
  }
  if (user.is_banned) {
    return authErrorRedirect(request, "该账号已被管理员封禁");
  }

  // Create session token (store SHA-256 hash only)
  const rawToken = randomHex(32);
  const tokenHash = await sha256Hex(rawToken);
  const expiresAt = now + SESSION_TTL_SECONDS;
  await env.DB.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)"
  )
    .bind(tokenHash, user.id, expiresAt)
    .run();

  const redirect = new URL("/", url.origin);
  return new Response(null, {
    status: 302,
    headers: {
      Location: redirect.toString(),
      "Set-Cookie": buildCookieHeader(request, SESSION_COOKIE, rawToken, SESSION_TTL_SECONDS),
    },
  });
}

async function handleLogout(request: Request, env: Env): Promise<Response> {
  const cookies = parseCookies(request.headers.get("Cookie"));
  const rawToken = cookies.get(SESSION_COOKIE);
  if (rawToken) {
    const tokenHash = await sha256Hex(rawToken);
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?")
      .bind(tokenHash)
      .run();
  }
  return jsonResponse(
    { ok: true },
    200,
    { "Set-Cookie": buildCookieHeader(request, SESSION_COOKIE, "", 0) }
  );
}

async function handleMe(request: Request, env: Env): Promise<Response> {
  const checkinTarget = getCheckinTarget(env);
  const config = {
    site_name: env.SITE_NAME || "二级域名分发平台",
    root_domain: env.ROOT_DOMAIN || "example.com",
    require_approval: isRequireApproval(env),
    default_max_domains: getDefaultMaxDomains(env),
    checkin_target: checkinTarget,
    providers: getEnabledProviders(env),
  };

  const user = await getCurrentUser(request, env);
  if (!user) {
    return jsonResponse({ authenticated: false, config });
  }

  const countRow = await env.DB.prepare(
    `SELECT COUNT(*) AS cnt FROM subdomains
     WHERE user_id = ? AND status IN ('pending', 'active')`
  )
    .bind(user.id)
    .first<{ cnt: number }>();

  const today = getBeijingDateString();
  const checkinDays = user.checkin_days ?? 0;

  return jsonResponse({
    authenticated: true,
    config,
    user: {
      id: user.id,
      provider: user.provider || "gitee",
      gitee_id: user.gitee_id,
      gitee_login: user.gitee_login,
      name: user.name,
      avatar_url: user.avatar_url,
      is_banned: Boolean(user.is_banned),
      is_admin: isAdminUser(env, user),
      quota: getEffectiveQuota(env, user),
      bonus_domains: user.bonus_domains ?? 0,
      has_custom_quota: user.max_domains !== null,
      used_count: countRow?.cnt ?? 0,
      checkin_days: checkinDays,
      checkin_progress: checkinDays % checkinTarget,
      checkin_target: checkinTarget,
      checked_in_today: user.last_checkin_date === today,
    },
  });
}

async function handleCheckin(request: Request, env: Env): Promise<Response> {
  const auth = await requireAuth(request, env);
  if (auth.response || !auth.user) return auth.response!;
  const user = auth.user;

  const today = getBeijingDateString();
  if (user.last_checkin_date === today) {
    return jsonResponse({ error: "今天已经签到过了，明天再来吧" }, 409);
  }

  try {
    await env.DB.prepare(
      "INSERT INTO checkins (user_id, checkin_date) VALUES (?, ?)"
    )
      .bind(user.id, today)
      .run();
  } catch {
    return jsonResponse({ error: "今天已经签到过了，明天再来吧" }, 409);
  }

  const target = getCheckinTarget(env);
  const newDays = (user.checkin_days ?? 0) + 1;
  const earnedBonus = newDays % target === 0;
  const newBonus = (user.bonus_domains ?? 0) + (earnedBonus ? 1 : 0);

  await env.DB.prepare(
    `UPDATE users
     SET checkin_days = ?, bonus_domains = ?, last_checkin_date = ?, updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(newDays, newBonus, today, user.id)
    .run();

  return jsonResponse({
    ok: true,
    checkin_days: newDays,
    checkin_progress: newDays % target,
    checkin_target: target,
    bonus_domains: newBonus,
    earned_bonus: earnedBonus,
  });
}

async function handleListMyQuotaRequests(
  request: Request,
  env: Env
): Promise<Response> {
  const auth = await requireAuth(request, env);
  if (auth.response || !auth.user) return auth.response!;

  const { results } = await env.DB.prepare(
    "SELECT * FROM quota_requests WHERE user_id = ? ORDER BY id DESC LIMIT 20"
  )
    .bind(auth.user.id)
    .all();

  return jsonResponse({ requests: results });
}

async function handleCreateQuotaRequest(
  request: Request,
  env: Env
): Promise<Response> {
  const auth = await requireAuth(request, env);
  if (auth.response || !auth.user) return auth.response!;
  const user = auth.user;

  const existingPending = await env.DB.prepare(
    "SELECT id FROM quota_requests WHERE user_id = ? AND status = 'pending'"
  )
    .bind(user.id)
    .first<{ id: number }>();
  if (existingPending) {
    return jsonResponse({ error: "你已有一条待审核的额度申请，请耐心等待管理员处理" }, 409);
  }

  const body = (await readJsonBody(request)) ?? {};
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (reason.length < 4) {
    return jsonResponse({ error: "请简单说明用途（至少 4 个字符），方便管理员审核" }, 400);
  }
  if (reason.length > 300) {
    return jsonResponse({ error: "申请理由不能超过 300 个字符" }, 400);
  }

  const rawAmount = Number(body.amount ?? 1);
  const amount = Number.isInteger(rawAmount) && rawAmount >= 1 && rawAmount <= 5 ? rawAmount : 1;

  const result = await env.DB.prepare(
    "INSERT INTO quota_requests (user_id, amount, reason, status) VALUES (?, ?, ?, 'pending')"
  )
    .bind(user.id, amount, reason)
    .run();

  const created = await env.DB.prepare("SELECT * FROM quota_requests WHERE id = ?")
    .bind(result.meta.last_row_id)
    .first();

  return jsonResponse({ request: created }, 201);
}

async function handleAdminListQuotaRequests(
  request: Request,
  env: Env
): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const { results } = await env.DB.prepare(
    `SELECT q.*, u.provider, u.gitee_login, u.name AS user_name, u.bonus_domains, u.checkin_days, u.max_domains
     FROM quota_requests q
     INNER JOIN users u ON u.id = q.user_id
     ORDER BY CASE q.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, q.id DESC
     LIMIT 200`
  ).all();

  return jsonResponse({ requests: results });
}

async function handleAdminApproveQuotaRequest(
  request: Request,
  env: Env,
  id: number
): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const row = await env.DB.prepare(
    "SELECT * FROM quota_requests WHERE id = ?"
  )
    .bind(id)
    .first<{ id: number; user_id: number; amount: number; status: string }>();
  if (!row) return jsonResponse({ error: "申请记录不存在" }, 404);
  if (row.status !== "pending") {
    return jsonResponse({ error: "该申请已处理过" }, 400);
  }

  const body = (await readJsonBody(request)) ?? {};
  const adminNote =
    typeof body.admin_note === "string" ? body.admin_note.trim().slice(0, 200) : "";

  await env.DB.batch([
    env.DB.prepare(
      "UPDATE quota_requests SET status = 'approved', admin_note = ?, updated_at = datetime('now') WHERE id = ?"
    ).bind(adminNote, id),
    env.DB.prepare(
      "UPDATE users SET bonus_domains = bonus_domains + ?, updated_at = datetime('now') WHERE id = ?"
    ).bind(row.amount, row.user_id),
  ]);

  return jsonResponse({ ok: true });
}

async function handleAdminRejectQuotaRequest(
  request: Request,
  env: Env,
  id: number
): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const row = await env.DB.prepare(
    "SELECT id, status FROM quota_requests WHERE id = ?"
  )
    .bind(id)
    .first<{ id: number; status: string }>();
  if (!row) return jsonResponse({ error: "申请记录不存在" }, 404);
  if (row.status !== "pending") {
    return jsonResponse({ error: "该申请已处理过" }, 400);
  }

  const body = (await readJsonBody(request)) ?? {};
  const adminNote =
    typeof body.admin_note === "string" ? body.admin_note.trim().slice(0, 200) : "暂不满足增额条件";

  await env.DB.prepare(
    "UPDATE quota_requests SET status = 'rejected', admin_note = ?, updated_at = datetime('now') WHERE id = ?"
  )
    .bind(adminNote, id)
    .run();

  return jsonResponse({ ok: true });
}

async function requireAuth(
  request: Request,
  env: Env
): Promise<{ user?: UserRow; response?: Response }> {
  const user = await getCurrentUser(request, env);
  if (!user) {
    return { response: jsonResponse({ error: "请先使用 Gitee 登录" }, 401) };
  }
  if (user.is_banned) {
    return { response: jsonResponse({ error: "你的账号已被封禁，无法操作" }, 403) };
  }
  return { user };
}

async function requireAdmin(
  request: Request,
  env: Env
): Promise<{ user?: UserRow; response?: Response }> {
  const auth = await requireAuth(request, env);
  if (auth.response || !auth.user) return auth;
  if (!isAdminUser(env, auth.user)) {
    return { response: jsonResponse({ error: "需要管理员权限" }, 403) };
  }
  return auth;
}

async function handleCreateSubdomain(request: Request, env: Env): Promise<Response> {
  const auth = await requireAuth(request, env);
  if (auth.response || !auth.user) return auth.response!;
  const user = auth.user;
  const admin = isAdminUser(env, user);

  const body = await readJsonBody(request);
  if (!body) return jsonResponse({ error: "请求体必须是合法的 JSON" }, 400);

  const prefix = normalizePrefix(body.prefix);
  const reserved = parseCsvSet(env.RESERVED_PREFIXES);
  const sensitive = parseCsvSet(env.SENSITIVE_KEYWORDS);
  const prefixErr = validatePrefix(prefix, reserved, sensitive, admin);
  if (prefixErr) return jsonResponse({ error: prefixErr }, 400);

  const recordValidation = validateRecordInput(body);
  if (recordValidation.error || !recordValidation.data) {
    return jsonResponse({ error: recordValidation.error ?? "参数错误" }, 400);
  }
  const { record_type, record_value, proxied, remark } = recordValidation.data;

  // Check duplicate prefix
  const existing = await env.DB.prepare(
    "SELECT id FROM subdomains WHERE prefix = ?"
  )
    .bind(prefix)
    .first<{ id: number }>();
  if (existing) {
    return jsonResponse({ error: `前缀 "${prefix}" 已被占用，请换一个` }, 409);
  }

  // Check user quota (admins are unlimited)
  if (!admin) {
    const quota = getEffectiveQuota(env, user);
    const countRow = await env.DB.prepare(
      `SELECT COUNT(*) AS cnt FROM subdomains
       WHERE user_id = ? AND status IN ('pending', 'active')`
    )
      .bind(user.id)
      .first<{ cnt: number }>();
    const used = countRow?.cnt ?? 0;
    if (used >= quota) {
      return jsonResponse(
        { error: `已达到申请上限（${used}/${quota}），如需更多请联系管理员` },
        403
      );
    }
  }

  const fullDomain = `${prefix}.${env.ROOT_DOMAIN}`;
  const needApproval = !admin && isRequireApproval(env);
  let cfRecordId: string | null = null;
  let status: SubdomainStatus = "pending";

  if (!needApproval) {
    try {
      cfRecordId = await createCfDnsRecord(env, {
        name: fullDomain,
        type: record_type,
        content: record_value,
        proxied: Boolean(proxied),
        comment: `owner: gitee/${user.gitee_login}`,
      });
      status = "active";
    } catch (err) {
      const msg = err instanceof Error ? err.message : "写入 Cloudflare DNS 失败";
      return jsonResponse({ error: `创建解析失败：${msg}` }, 502);
    }
  }

  try {
    const result = await env.DB.prepare(
      `INSERT INTO subdomains (user_id, prefix, record_type, record_value, proxied, ttl, cf_record_id, status, remark)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)`
    )
      .bind(user.id, prefix, record_type, record_value, proxied, cfRecordId, status, remark)
      .run();

    const created = await env.DB.prepare("SELECT * FROM subdomains WHERE id = ?")
      .bind(result.meta.last_row_id)
      .first<SubdomainRow>();

    return jsonResponse({ subdomain: created }, 201);
  } catch (err) {
    // Roll back CF record if DB insert fails (e.g. race condition on unique prefix)
    if (cfRecordId) {
      await deleteCfDnsRecord(env, cfRecordId).catch(() => {});
    }
    const msg = err instanceof Error ? err.message : "保存记录失败";
    if (msg.includes("UNIQUE")) {
      return jsonResponse({ error: `前缀 "${prefix}" 已被占用，请换一个` }, 409);
    }
    return jsonResponse({ error: `保存记录失败：${msg}` }, 500);
  }
}

async function handleUpdateSubdomain(
  request: Request,
  env: Env,
  id: number
): Promise<Response> {
  const auth = await requireAuth(request, env);
  if (auth.response || !auth.user) return auth.response!;
  const user = auth.user;
  const admin = isAdminUser(env, user);

  const row = await env.DB.prepare("SELECT * FROM subdomains WHERE id = ?")
    .bind(id)
    .first<SubdomainRow>();
  if (!row) return jsonResponse({ error: "记录不存在" }, 404);
  if (row.user_id !== user.id && !admin) {
    return jsonResponse({ error: "无权修改此记录" }, 403);
  }

  const body = await readJsonBody(request);
  if (!body) return jsonResponse({ error: "请求体必须是合法的 JSON" }, 400);

  const recordValidation = validateRecordInput(body);
  if (recordValidation.error || !recordValidation.data) {
    return jsonResponse({ error: recordValidation.error ?? "参数错误" }, 400);
  }
  const { record_type, record_value, proxied, remark } = recordValidation.data;
  const fullDomain = `${row.prefix}.${env.ROOT_DOMAIN}`;

  const dnsChanged =
    row.record_type !== record_type ||
    row.record_value !== record_value ||
    row.proxied !== proxied;

  let nextStatus: SubdomainStatus = row.status;
  let nextCfRecordId: string | null = row.cf_record_id;
  let nextRejectReason = row.reject_reason;

  if (admin || !isRequireApproval(env)) {
    // Immediate sync if active (or if auto-approval mode is on)
    if (row.status === "active" && row.cf_record_id) {
      try {
        nextCfRecordId = await updateCfDnsRecord(env, row.cf_record_id, {
          name: fullDomain,
          type: record_type,
          content: record_value,
          proxied: Boolean(proxied),
          comment: `owner: gitee/${user.gitee_login}`,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "更新 Cloudflare DNS 失败";
        return jsonResponse({ error: `更新解析失败：${msg}` }, 502);
      }
    } else if (!isRequireApproval(env) || admin) {
      try {
        nextCfRecordId = await createCfDnsRecord(env, {
          name: fullDomain,
          type: record_type,
          content: record_value,
          proxied: Boolean(proxied),
          comment: `owner: gitee/${user.gitee_login}`,
        });
        nextStatus = "active";
        nextRejectReason = "";
      } catch (err) {
        const msg = err instanceof Error ? err.message : "写入 Cloudflare DNS 失败";
        return jsonResponse({ error: `创建解析失败：${msg}` }, 502);
      }
    }
  } else if (dnsChanged || row.status === "rejected") {
    // Re-enter review queue when regular users change DNS fields in approval mode
    if (row.cf_record_id) {
      try {
        await deleteCfDnsRecord(env, row.cf_record_id);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "移除旧解析失败";
        return jsonResponse({ error: `移除旧解析失败：${msg}` }, 502);
      }
      nextCfRecordId = null;
    }
    nextStatus = "pending";
    nextRejectReason = "";
  }

  await env.DB.prepare(
    `UPDATE subdomains
     SET record_type = ?, record_value = ?, proxied = ?, remark = ?,
         cf_record_id = ?, status = ?, reject_reason = ?, updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(
      record_type,
      record_value,
      proxied,
      remark,
      nextCfRecordId,
      nextStatus,
      nextRejectReason,
      id
    )
    .run();

  const updated = await env.DB.prepare("SELECT * FROM subdomains WHERE id = ?")
    .bind(id)
    .first<SubdomainRow>();

  return jsonResponse({ subdomain: updated });
}

async function handleDeleteSubdomain(
  request: Request,
  env: Env,
  id: number,
  adminOnly = false
): Promise<Response> {
  const auth = adminOnly
    ? await requireAdmin(request, env)
    : await requireAuth(request, env);
  if (auth.response || !auth.user) return auth.response!;
  const user = auth.user;
  const admin = isAdminUser(env, user);

  const row = await env.DB.prepare("SELECT * FROM subdomains WHERE id = ?")
    .bind(id)
    .first<SubdomainRow>();
  if (!row) return jsonResponse({ error: "记录不存在" }, 404);
  if (!adminOnly && row.user_id !== user.id && !admin) {
    return jsonResponse({ error: "无权删除此记录" }, 403);
  }

  if (row.cf_record_id) {
    try {
      await deleteCfDnsRecord(env, row.cf_record_id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "删除 Cloudflare DNS 失败";
      return jsonResponse({ error: `删除解析失败：${msg}` }, 502);
    }
  }

  await env.DB.prepare("DELETE FROM subdomains WHERE id = ?").bind(id).run();
  return jsonResponse({ ok: true });
}

async function handleAdminListSubdomains(
  request: Request,
  env: Env
): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const url = new URL(request.url);
  const statusFilter = url.searchParams.get("status");
  const validStatuses = new Set(["pending", "active", "rejected"]);

  let query = `
    SELECT s.*, u.provider, u.gitee_login, u.name AS user_name, u.avatar_url
    FROM subdomains s
    INNER JOIN users u ON u.id = s.user_id
  `;
  const params: string[] = [];
  if (statusFilter && validStatuses.has(statusFilter)) {
    query += " WHERE s.status = ?";
    params.push(statusFilter);
  }
  query += " ORDER BY CASE s.status WHEN 'pending' THEN 0 WHEN 'active' THEN 1 ELSE 2 END, s.id DESC LIMIT 300";

  const stmt = params.length > 0
    ? env.DB.prepare(query).bind(...params)
    : env.DB.prepare(query);
  const { results } = await stmt.all();

  return jsonResponse({ subdomains: results });
}

async function handleAdminApprove(
  request: Request,
  env: Env,
  id: number
): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const row = await env.DB.prepare(
    `SELECT s.*, u.gitee_login
     FROM subdomains s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.id = ?`
  )
    .bind(id)
    .first<SubdomainRow & { gitee_login: string }>();

  if (!row) return jsonResponse({ error: "记录不存在" }, 404);

  const fullDomain = `${row.prefix}.${env.ROOT_DOMAIN}`;
  let cfRecordId = row.cf_record_id;
  try {
    if (cfRecordId) {
      cfRecordId = await updateCfDnsRecord(env, cfRecordId, {
        name: fullDomain,
        type: row.record_type,
        content: row.record_value,
        proxied: Boolean(row.proxied),
        comment: `owner: gitee/${row.gitee_login}`,
      });
    } else {
      cfRecordId = await createCfDnsRecord(env, {
        name: fullDomain,
        type: row.record_type,
        content: row.record_value,
        proxied: Boolean(row.proxied),
        comment: `owner: gitee/${row.gitee_login}`,
      });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "写入 Cloudflare DNS 失败";
    return jsonResponse({ error: `审核通过失败：${msg}` }, 502);
  }

  await env.DB.prepare(
    `UPDATE subdomains
     SET status = 'active', cf_record_id = ?, reject_reason = '', updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(cfRecordId, id)
    .run();

  return jsonResponse({ ok: true, cf_record_id: cfRecordId });
}

async function handleAdminReject(
  request: Request,
  env: Env,
  id: number
): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const body = (await readJsonBody(request)) ?? {};
  const reason =
    typeof body.reason === "string" ? body.reason.trim().slice(0, 200) : "";

  const row = await env.DB.prepare("SELECT * FROM subdomains WHERE id = ?")
    .bind(id)
    .first<SubdomainRow>();
  if (!row) return jsonResponse({ error: "记录不存在" }, 404);

  if (row.cf_record_id) {
    try {
      await deleteCfDnsRecord(env, row.cf_record_id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "删除 Cloudflare DNS 失败";
      return jsonResponse({ error: `驳回并清理 DNS 失败：${msg}` }, 502);
    }
  }

  await env.DB.prepare(
    `UPDATE subdomains
     SET status = 'rejected', cf_record_id = NULL, reject_reason = ?, updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(reason || "未通过审核，请检查解析目标或备注后重试", id)
    .run();

  return jsonResponse({ ok: true });
}

async function handleAdminListUsers(
  request: Request,
  env: Env
): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const { results } = await env.DB.prepare(
    `SELECT u.id, u.provider, u.gitee_id, u.gitee_login, u.name, u.avatar_url, u.is_banned, u.max_domains, u.bonus_domains, u.checkin_days, u.created_at,
            (SELECT COUNT(*) FROM subdomains s WHERE s.user_id = u.id AND s.status IN ('pending', 'active')) AS used_count
     FROM users u
     ORDER BY u.id DESC
     LIMIT 200`
  ).all();

  return jsonResponse({ users: results, default_max_domains: getDefaultMaxDomains(env) });
}

async function handleAdminToggleBan(
  request: Request,
  env: Env,
  userId: number
): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response || !auth.user) return auth.response!;
  if (auth.user.id === userId) {
    return jsonResponse({ error: "不能封禁当前管理员自己" }, 400);
  }

  const target = await env.DB.prepare("SELECT * FROM users WHERE id = ?")
    .bind(userId)
    .first<UserRow>();
  if (!target) return jsonResponse({ error: "用户不存在" }, 404);

  const nextBan = target.is_banned ? 0 : 1;
  await env.DB.prepare(
    "UPDATE users SET is_banned = ?, updated_at = datetime('now') WHERE id = ?"
  )
    .bind(nextBan, userId)
    .run();

  if (nextBan === 1) {
    await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?")
      .bind(userId)
      .run();

    // Clean up banned user's active DNS records on Cloudflare
    const { results: activeSubs } = await env.DB.prepare(
      "SELECT id, cf_record_id FROM subdomains WHERE user_id = ? AND status = 'active'"
    )
      .bind(userId)
      .all<{ id: number; cf_record_id: string | null }>();

    for (const sub of activeSubs ?? []) {
      if (sub.cf_record_id) {
        await deleteCfDnsRecord(env, sub.cf_record_id).catch(() => {});
      }
    }
    await env.DB.prepare(
      `UPDATE subdomains
       SET status = 'rejected', cf_record_id = NULL, reject_reason = '账号已被封禁，解析已回收', updated_at = datetime('now')
       WHERE user_id = ? AND status IN ('pending', 'active')`
    )
      .bind(userId)
      .run();
  }

  return jsonResponse({ ok: true, is_banned: Boolean(nextBan) });
}

async function handleAdminUpdateQuota(
  request: Request,
  env: Env,
  userId: number
): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (auth.response) return auth.response;

  const body = await readJsonBody(request);
  const raw = body?.max_domains;
  if (raw === null || raw === "") {
    await env.DB.prepare(
      "UPDATE users SET max_domains = NULL, updated_at = datetime('now') WHERE id = ?"
    )
      .bind(userId)
      .run();
    return jsonResponse({ ok: true, max_domains: null });
  }

  const num = Number(raw);
  if (!Number.isInteger(num) || num < 0 || num > 100) {
    return jsonResponse({ error: "配额必须是 0 到 100 之间的整数" }, 400);
  }

  await env.DB.prepare(
    "UPDATE users SET max_domains = ?, updated_at = datetime('now') WHERE id = ?"
  )
    .bind(num, userId)
    .run();

  return jsonResponse({ ok: true, max_domains: num });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method.toUpperCase();

    try {
      // Favicon
      if ((pathname === "/favicon.svg" || pathname === "/favicon.ico") && method === "GET") {
        return new Response(renderFaviconSvg(), {
          headers: {
            "Content-Type": "image/svg+xml; charset=utf-8",
            "Cache-Control": "public, max-age=86400",
          },
        });
      }

      // Static home page
      if (pathname === "/" && method === "GET") {
        const html = renderHomePage(
          env.SITE_NAME || "二级域名分发平台",
          env.ROOT_DOMAIN || "example.com"
        );
        return new Response(html, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
          },
        });
      }

      // Health check
      if (pathname === "/api/health" && method === "GET") {
        return jsonResponse({ ok: true });
      }

      // Multi-provider OAuth routes (gitee / github / discord)
      const authLoginMatch = pathname.match(/^\/auth\/([a-z]+)$/);
      if (authLoginMatch && method === "GET" && isOAuthProvider(authLoginMatch[1])) {
        return await handleOAuthLogin(request, env, authLoginMatch[1]);
      }
      const authCbMatch = pathname.match(/^\/auth\/([a-z]+)\/callback$/);
      if (authCbMatch && method === "GET" && isOAuthProvider(authCbMatch[1])) {
        return await handleOAuthCallback(request, env, authCbMatch[1]);
      }
      if (pathname === "/api/logout" && method === "POST") {
        return await handleLogout(request, env);
      }

      // Session info
      if (pathname === "/api/me" && method === "GET") {
        return await handleMe(request, env);
      }

      // Daily check-in & quota requests
      if (pathname === "/api/checkin" && method === "POST") {
        return await handleCheckin(request, env);
      }
      if (pathname === "/api/quota-requests" && method === "GET") {
        return await handleListMyQuotaRequests(request, env);
      }
      if (pathname === "/api/quota-requests" && method === "POST") {
        return await handleCreateQuotaRequest(request, env);
      }

      // User subdomain CRUD
      if (pathname === "/api/subdomains" && method === "GET") {
        const auth = await requireAuth(request, env);
        if (auth.response || !auth.user) return auth.response!;
        const { results } = await env.DB.prepare(
          "SELECT * FROM subdomains WHERE user_id = ? ORDER BY id DESC"
        )
          .bind(auth.user.id)
          .all();
        return jsonResponse({ subdomains: results });
      }
      if (pathname === "/api/subdomains" && method === "POST") {
        return await handleCreateSubdomain(request, env);
      }

      const subMatch = pathname.match(/^\/api\/subdomains\/(\d+)$/);
      if (subMatch) {
        const id = Number.parseInt(subMatch[1], 10);
        if (method === "PUT") return await handleUpdateSubdomain(request, env, id);
        if (method === "DELETE") return await handleDeleteSubdomain(request, env, id);
      }

      // Admin APIs
      if (pathname === "/api/admin/subdomains" && method === "GET") {
        return await handleAdminListSubdomains(request, env);
      }
      const approveMatch = pathname.match(/^\/api\/admin\/subdomains\/(\d+)\/approve$/);
      if (approveMatch && method === "POST") {
        return await handleAdminApprove(request, env, Number.parseInt(approveMatch[1], 10));
      }
      const rejectMatch = pathname.match(/^\/api\/admin\/subdomains\/(\d+)\/reject$/);
      if (rejectMatch && method === "POST") {
        return await handleAdminReject(request, env, Number.parseInt(rejectMatch[1], 10));
      }
      const adminSubDelMatch = pathname.match(/^\/api\/admin\/subdomains\/(\d+)$/);
      if (adminSubDelMatch && method === "DELETE") {
        return await handleDeleteSubdomain(
          request,
          env,
          Number.parseInt(adminSubDelMatch[1], 10),
          true
        );
      }

      if (pathname === "/api/admin/users" && method === "GET") {
        return await handleAdminListUsers(request, env);
      }
      const banMatch = pathname.match(/^\/api\/admin\/users\/(\d+)\/ban$/);
      if (banMatch && method === "POST") {
        return await handleAdminToggleBan(request, env, Number.parseInt(banMatch[1], 10));
      }
      const quotaMatch = pathname.match(/^\/api\/admin\/users\/(\d+)\/quota$/);
      if (quotaMatch && method === "POST") {
        return await handleAdminUpdateQuota(request, env, Number.parseInt(quotaMatch[1], 10));
      }

      if (pathname === "/api/admin/quota-requests" && method === "GET") {
        return await handleAdminListQuotaRequests(request, env);
      }
      const qApproveMatch = pathname.match(/^\/api\/admin\/quota-requests\/(\d+)\/approve$/);
      if (qApproveMatch && method === "POST") {
        return await handleAdminApproveQuotaRequest(request, env, Number.parseInt(qApproveMatch[1], 10));
      }
      const qRejectMatch = pathname.match(/^\/api\/admin\/quota-requests\/(\d+)\/reject$/);
      if (qRejectMatch && method === "POST") {
        return await handleAdminRejectQuotaRequest(request, env, Number.parseInt(qRejectMatch[1], 10));
      }

      return jsonResponse({ error: "Not Found" }, 404);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Internal Server Error";
      return jsonResponse({ error: message }, 500);
    }
  },
};
