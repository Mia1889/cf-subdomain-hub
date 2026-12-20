export interface Env {
  DB: D1Database;
  ROOT_DOMAIN: string;
  SITE_NAME?: string;
  MAX_DOMAINS_PER_USER?: string;
  CHECKIN_DAYS_FOR_BONUS?: string;
  REQUIRE_APPROVAL?: string;
  ADMIN_GITEE_LOGINS?: string;
  RESERVED_PREFIXES?: string;
  SENSITIVE_KEYWORDS?: string;

  // Secrets (set via `wrangler secret put`)
  CF_API_TOKEN: string;
  CF_ZONE_ID: string;
  GITEE_CLIENT_ID: string;
  GITEE_CLIENT_SECRET: string;
}

export type RecordType = "A" | "AAAA" | "CNAME" | "TXT";
export type SubdomainStatus = "pending" | "active" | "rejected";

export interface UserRow {
  id: number;
  gitee_id: number;
  gitee_login: string;
  name: string;
  avatar_url: string;
  email: string;
  is_banned: number;
  max_domains: number | null;
  bonus_domains: number;
  checkin_days: number;
  last_checkin_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface SubdomainRow {
  id: number;
  user_id: number;
  prefix: string;
  record_type: RecordType;
  record_value: string;
  proxied: number;
  ttl: number;
  cf_record_id: string | null;
  status: SubdomainStatus;
  reject_reason: string;
  remark: string;
  created_at: string;
  updated_at: string;
}
