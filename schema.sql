-- Cloudflare D1 Schema for Multi-OAuth Subdomain Distribution (Gitee / GitHub / Discord)

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gitee_id INTEGER UNIQUE,                  -- 仅 Gitee 登录存真实 ID；其他平台存 NULL 或负占位值
  gitee_login TEXT NOT NULL,                -- 统一存储平台用户名（login / username）
  provider TEXT NOT NULL DEFAULT 'gitee',   -- gitee | github | discord
  provider_user_id TEXT,                    -- 平台原始用户 ID 字符串
  name TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  is_banned INTEGER NOT NULL DEFAULT 0,
  max_domains INTEGER,                      -- NULL 表示使用 (默认配额 + bonus_domains)
  bonus_domains INTEGER NOT NULL DEFAULT 0, -- 签到/审核额外赠送的额度
  checkin_days INTEGER NOT NULL DEFAULT 0,  -- 累计签到天数
  last_checkin_date TEXT,                   -- 上次签到日期 (YYYY-MM-DD, 北京时间)
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_provider_uid ON users(provider, provider_user_id);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS oauth_states (
  state TEXT PRIMARY KEY,
  provider TEXT NOT NULL DEFAULT 'gitee',
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS subdomains (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  prefix TEXT NOT NULL UNIQUE,
  record_type TEXT NOT NULL,        -- A | AAAA | CNAME | TXT
  record_value TEXT NOT NULL,
  proxied INTEGER NOT NULL DEFAULT 0, -- 0 = 仅 DNS, 1 = 开启 Cloudflare 代理（仅 A/AAAA/CNAME）
  ttl INTEGER NOT NULL DEFAULT 1,   -- 1 = Auto
  cf_record_id TEXT,                -- 生效后的 Cloudflare DNS 记录 ID
  status TEXT NOT NULL DEFAULT 'pending', -- pending | active | rejected
  reject_reason TEXT NOT NULL DEFAULT '',
  remark TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_subdomains_user_id ON subdomains(user_id);
CREATE INDEX IF NOT EXISTS idx_subdomains_status ON subdomains(status);

CREATE TABLE IF NOT EXISTS checkins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  checkin_date TEXT NOT NULL, -- YYYY-MM-DD (Asia/Shanghai)
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id, checkin_date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS quota_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  amount INTEGER NOT NULL DEFAULT 1,
  reason TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending', -- pending | approved | rejected
  admin_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_quota_requests_user_id ON quota_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_quota_requests_status ON quota_requests(status);
