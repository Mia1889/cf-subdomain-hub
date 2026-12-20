import { Env, RecordType } from "./types";

interface CloudflareApiResponse<T> {
  success: boolean;
  errors?: Array<{ code: number; message: string }>;
  result: T;
}

interface CloudflareDnsRecord {
  id: string;
  name: string;
  type: RecordType;
  content: string;
  proxied: boolean;
  ttl: number;
}

export interface DnsRecordPayload {
  name: string; // full domain, e.g. foo.example.com
  type: RecordType;
  content: string;
  proxied: boolean;
  ttl?: number;
  comment?: string;
}

function getHeaders(env: Env): HeadersInit {
  return {
    Authorization: `Bearer ${env.CF_API_TOKEN}`,
    "Content-Type": "application/json",
  };
}

function formatError(json: CloudflareApiResponse<unknown>, status: number): string {
  const detail = json?.errors?.map((e) => e.message).filter(Boolean).join("; ");
  return detail || `Cloudflare API 请求失败 (HTTP ${status})`;
}

export async function createCfDnsRecord(
  env: Env,
  payload: DnsRecordPayload
): Promise<string> {
  const url = `https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(env.CF_ZONE_ID)}/dns_records`;
  const body = {
    type: payload.type,
    name: payload.name,
    content: payload.content,
    ttl: payload.ttl ?? 1,
    proxied: payload.type === "TXT" ? false : payload.proxied,
    comment: payload.comment,
  };

  const res = await fetch(url, {
    method: "POST",
    headers: getHeaders(env),
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as CloudflareApiResponse<CloudflareDnsRecord>;
  if (!res.ok || !json.success || !json.result?.id) {
    throw new Error(formatError(json, res.status));
  }
  return json.result.id;
}

export async function updateCfDnsRecord(
  env: Env,
  recordId: string,
  payload: DnsRecordPayload
): Promise<string> {
  const url = `https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(env.CF_ZONE_ID)}/dns_records/${encodeURIComponent(recordId)}`;
  const body = {
    type: payload.type,
    name: payload.name,
    content: payload.content,
    ttl: payload.ttl ?? 1,
    proxied: payload.type === "TXT" ? false : payload.proxied,
    comment: payload.comment,
  };

  const res = await fetch(url, {
    method: "PUT",
    headers: getHeaders(env),
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as CloudflareApiResponse<CloudflareDnsRecord>;
  if (!res.ok || !json.success || !json.result?.id) {
    throw new Error(formatError(json, res.status));
  }
  return json.result.id;
}

export async function deleteCfDnsRecord(env: Env, recordId: string): Promise<void> {
  const url = `https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(env.CF_ZONE_ID)}/dns_records/${encodeURIComponent(recordId)}`;
  const res = await fetch(url, {
    method: "DELETE",
    headers: getHeaders(env),
  });
  if (res.status === 404) {
    // Already removed on Cloudflare side
    return;
  }
  const json = (await res.json()) as CloudflareApiResponse<{ id: string }>;
  if (!res.ok || !json.success) {
    throw new Error(formatError(json, res.status));
  }
}
