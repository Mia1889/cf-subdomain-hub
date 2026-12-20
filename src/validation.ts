import { RecordType } from "./types";

const ALLOWED_RECORD_TYPES: ReadonlySet<RecordType> = new Set([
  "A",
  "AAAA",
  "CNAME",
  "TXT",
]);

const PREFIX_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const IPV4_REGEX =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const HOSTNAME_REGEX =
  /^(?=.{1,253}$)(?!-)(?:[a-zA-Z0-9-]{1,63}\.)+[a-zA-Z]{2,63}\.?$/;

export function parseCsvSet(raw?: string): Set<string> {
  const set = new Set<string>();
  if (!raw) return set;
  for (const item of raw.split(",")) {
    const cleaned = item.trim().toLowerCase();
    if (cleaned) set.add(cleaned);
  }
  return set;
}

export function normalizePrefix(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.trim().toLowerCase();
}

export function validatePrefix(
  prefix: string,
  reservedPrefixes: Set<string>,
  sensitiveKeywords: Set<string>,
  isAdmin: boolean
): string | null {
  if (!prefix) return "子域名前缀不能为空";
  if (prefix.length < 2) return "子域名前缀长度至少为 2 个字符";
  if (prefix.length > 63) return "子域名前缀长度不能超过 63 个字符";
  if (prefix.includes(".")) return "只支持单级二级域名，前缀不能包含点号 (.)";
  if (!PREFIX_REGEX.test(prefix)) {
    return "前缀只能包含小写字母、数字和连字符 (-)，且不能以连字符开头或结尾";
  }
  if (!isAdmin) {
    if (reservedPrefixes.has(prefix)) {
      return `前缀 "${prefix}" 为系统保留前缀，不支持注册`;
    }
    for (const kw of sensitiveKeywords) {
      if (kw.length >= 2 && prefix.includes(kw)) {
        return `前缀包含受限或敏感关键词 "${kw}"，请更换其他名称`;
      }
    }
  }
  return null;
}

export function isValidIPv6(value: string): boolean {
  // Simple, safe IPv6 validation compatible with Cloudflare DNS API
  if (!value.includes(":")) return false;
  if (/[^0-9a-fA-F:]/.test(value)) return false;
  const parts = value.split("::");
  if (parts.length > 2) return false;
  const left = parts[0] ? parts[0].split(":") : [];
  const right = parts.length === 2 && parts[1] ? parts[1].split(":") : [];
  const total = left.length + right.length;
  if (parts.length === 1 && total !== 8) return false;
  if (parts.length === 2 && total >= 8) return false;
  for (const group of [...left, ...right]) {
    if (group.length < 1 || group.length > 4) return false;
  }
  return true;
}

export interface ValidatedRecord {
  record_type: RecordType;
  record_value: string;
  proxied: 0 | 1;
  remark: string;
}

export function validateRecordInput(body: Record<string, unknown>): {
  error?: string;
  data?: ValidatedRecord;
} {
  const rawType = typeof body.record_type === "string" ? body.record_type.trim().toUpperCase() : "";
  if (!ALLOWED_RECORD_TYPES.has(rawType as RecordType)) {
    return { error: "记录类型仅支持 A、AAAA、CNAME 或 TXT" };
  }
  const recordType = rawType as RecordType;

  const rawValue = typeof body.record_value === "string" ? body.record_value.trim() : "";
  if (!rawValue) {
    return { error: "记录值不能为空" };
  }
  if (rawValue.length > 500) {
    return { error: "记录值长度不能超过 500 个字符" };
  }

  let normalizedValue = rawValue;
  if (recordType === "A") {
    if (!IPV4_REGEX.test(rawValue)) {
      return { error: "A 记录必须填写合法的 IPv4 地址（例如 1.2.3.4）" };
    }
  } else if (recordType === "AAAA") {
    if (!isValidIPv6(rawValue)) {
      return { error: "AAAA 记录必须填写合法的 IPv6 地址" };
    }
  } else if (recordType === "CNAME") {
    normalizedValue = rawValue.replace(/\.+$/, "").toLowerCase();
    if (!HOSTNAME_REGEX.test(normalizedValue)) {
      return { error: "CNAME 记录必须填写合法的目标域名（例如 target.example.org）" };
    }
  }

  const wantsProxied = Boolean(body.proxied);
  const proxied: 0 | 1 = recordType === "TXT" ? 0 : wantsProxied ? 1 : 0;

  const rawRemark = typeof body.remark === "string" ? body.remark.trim() : "";
  if (rawRemark.length > 200) {
    return { error: "备注长度不能超过 200 个字符" };
  }

  return {
    data: {
      record_type: recordType,
      record_value: normalizedValue,
      proxied,
      remark: rawRemark,
    },
  };
}
