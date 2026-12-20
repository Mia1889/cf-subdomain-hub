-- Incremental migration: add multi-provider OAuth support (Gitee / GitHub / Discord)
ALTER TABLE users ADD COLUMN provider TEXT NOT NULL DEFAULT 'gitee';
ALTER TABLE users ADD COLUMN provider_user_id TEXT;
UPDATE users SET provider_user_id = CAST(gitee_id AS TEXT) WHERE provider_user_id IS NULL AND gitee_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_provider_uid ON users(provider, provider_user_id);

ALTER TABLE oauth_states ADD COLUMN provider TEXT NOT NULL DEFAULT 'gitee';
