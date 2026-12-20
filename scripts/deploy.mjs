#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const isWin = process.platform === "win32";
const npxBin = isWin ? "npx.cmd" : "npx";
const cwd = process.cwd();

const DEFAULT_RESERVED =
  "www,api,admin,mail,smtp,pop,imap,ftp,ssh,cdn,static,assets,img,auth,login,dns,ns,ns1,ns2,blog,docs,status,m,wap,app,dev,test,staging,localhost,root,system,support,help,about,vip,shop,pay,web,cloud,panel,console,portal";
const DEFAULT_SENSITIVE =
  "admin,root,login,signin,signup,verify,secure,account,password,passwd,oauth,sso,official,support,kefu,service,billing,invoice,wallet,crypto,btc,eth,usdt,bank,pay,alipay,wechat,weixin,tenpay,taobao,tmall,jd,pdd,baidu,tencent,alibaba,aliyun,bytedance,douyin,bilibili,xiaomi,huawei,google,apple,icloud,microsoft,office,github,gitee,gitlab,cloudflare,paypal,stripe,amazon,meta,facebook,openai,chatgpt,gov,police,china,cpc,casino,gamble,bet,lottery,porn,sex,xxx,nude,av,adult,drug,hack,phish,crack,spam";

function runWrangler(args, opts = {}) {
  return spawnSync(npxBin, ["wrangler", ...args], {
    cwd,
    encoding: "utf8",
    stdio: opts.capture ? "pipe" : "inherit",
    input: opts.input,
    shell: isWin,
  });
}

function slugifyDomain(domain) {
  return domain.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function readWranglerOAuthToken() {
  const candidates = [
    path.join(process.env.APPDATA || "", "xdg.config", ".wrangler", "config", "default.toml"),
    path.join(os.homedir(), ".wrangler", "config", "default.toml"),
    path.join(os.homedir(), ".config", ".wrangler", "config", "default.toml"),
  ];
  for (const file of candidates) {
    if (file && fs.existsSync(file)) {
      const text = fs.readFileSync(file, "utf8");
      const m = text.match(/oauth_token\s*=\s*"([^"]+)"/);
      if (m) return m[1];
    }
  }
  return null;
}

async function lookupZoneId(domain) {
  const token = readWranglerOAuthToken();
  if (!token) return null;
  try {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/zones?name=${encodeURIComponent(domain)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) return null;
    const json = await res.json();
    return json?.result?.[0]?.id || null;
  } catch {
    return null;
  }
}

function findOrCreateD1Database(dbName) {
  console.log(`\n[2/5] 正在检查 / 创建 D1 数据库 "${dbName}"...`);
  const listRes = runWrangler(["d1", "list", "--json"], { capture: true });
  if (listRes.status === 0 && listRes.stdout) {
    try {
      const list = JSON.parse(listRes.stdout);
      const found = Array.isArray(list) ? list.find((d) => d.name === dbName) : null;
      if (found?.uuid) {
        console.log(`已找到现有数据库：${dbName} (${found.uuid})`);
        return found.uuid;
      }
    } catch {
      // fall through
    }
  }

  const createRes = runWrangler(["d1", "create", dbName], { capture: true });
  const combined = `${createRes.stdout || ""}\n${createRes.stderr || ""}`;
  const m = combined.match(/["']?database_id["']?\s*[:=]\s*["']([0-9a-f-]+)["']/i);
  if (createRes.status !== 0 || !m) {
    console.error("创建 D1 数据库失败：\n", combined);
    process.exit(1);
  }
  console.log(`已创建 D1 数据库：${dbName} (${m[1]})`);
  return m[1];
}

function putSecret(name, value) {
  const res = runWrangler(["secret", "put", name], {
    capture: true,
    input: `${value}\n`,
  });
  if (res.status !== 0) {
    console.error(`写入 Secret "${name}" 失败：`, res.stderr || res.stdout);
    process.exit(1);
  }
  console.log(`  ✓ 已写入 ${name}`);
}

async function main() {
  const rl = readline.createInterface({ input, output });
  try {
    console.log("==================================================");
    console.log("  Cloudflare Workers 二级域名分发 · 一键部署向导");
    console.log("  支持 Gitee / GitHub / Discord 登录（至少选 1 个）");
    console.log("==================================================\n");

    const ask = async (label, fallback = "") => {
      const suffix = fallback ? ` (默认: ${fallback})` : "";
      const ans = (await rl.question(`${label}${suffix}: `)).trim();
      return ans || fallback;
    };

    const askYesNo = async (label, defaultYes = false) => {
      const hint = defaultYes ? "Y/n" : "y/N";
      const ans = (await rl.question(`${label} [${hint}]: `)).trim().toLowerCase();
      if (!ans) return defaultYes;
      return ans === "y" || ans === "yes";
    };

    const rootDomain = (await ask("1. 主域名（已在 Cloudflare 托管，如 example.com）"))
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "");
    if (!rootDomain || !rootDomain.includes(".")) {
      console.error("主域名格式不正确，请重新运行。");
      process.exit(1);
    }

    const slug = slugifyDomain(rootDomain);
    const panelDomain = await ask("2. 管理面板访问域名", `dns.${rootDomain}`);
    const workerName = await ask("3. Worker 名称", `subdomain-${slug}`);
    const dbName = await ask("4. D1 数据库名称", `subdomain-db-${slug}`);
    const siteName = await ask("5. 站点标题", "二级域名分发平台");
    const maxDomains = await ask("6. 新用户默认免费额度", "1");
    const checkinDays = await ask("7. 累计签到多少天自动 +1 额度", "15");
    const requireApproval =
      (await ask("8. 是否全量人工审核 (false=合规即生效 / true=全审)", "false")).toLowerCase() === "true"
        ? "true"
        : "false";

    console.log("\n9. 选择要启用的登录方式（至少启用 1 个）：");
    const enableGitee = await askYesNo("   启用 Gitee 登录？", true);
    const enableGithub = await askYesNo("   启用 GitHub 登录？", false);
    const enableDiscord = await askYesNo("   启用 Discord 登录？", false);

    if (!enableGitee && !enableGithub && !enableDiscord) {
      console.error("错误：至少需要启用一种登录方式（Gitee / GitHub / Discord）。");
      process.exit(1);
    }

    const adminGitee = enableGitee ? await ask("   管理员 Gitee 用户名（逗号分隔，可留空）") : "";
    const adminGithub = enableGithub ? await ask("   管理员 GitHub 用户名（逗号分隔，可留空）") : "";
    const adminDiscord = enableDiscord ? await ask("   管理员 Discord 用户名或 ID（逗号分隔，可留空）") : "";

    console.log("\n[1/5] 检查 Cloudflare Wrangler 登录状态...");
    const whoRes = runWrangler(["whoami"], { capture: true });
    if (whoRes.status !== 0) {
      console.log("尚未登录 Cloudflare，正在打开浏览器授权...");
      const loginRes = runWrangler(["login"]);
      if (loginRes.status !== 0) {
        console.error("Cloudflare 登录失败，请重试。");
        process.exit(1);
      }
    } else {
      console.log("  ✓ 已登录 Cloudflare");
    }

    const databaseId = findOrCreateD1Database(dbName);

    const toml = `name = "${workerName}"
main = "src/index.ts"
compatibility_date = "2025-04-01"

routes = [
  { pattern = "${panelDomain}", custom_domain = true }
]

[[d1_databases]]
binding = "DB"
database_name = "${dbName}"
database_id = "${databaseId}"

[vars]
ROOT_DOMAIN = "${rootDomain}"
SITE_NAME = "${siteName}"
MAX_DOMAINS_PER_USER = "${maxDomains}"
CHECKIN_DAYS_FOR_BONUS = "${checkinDays}"
REQUIRE_APPROVAL = "${requireApproval}"
ADMIN_GITEE_LOGINS = "${adminGitee}"
ADMIN_GITHUB_LOGINS = "${adminGithub}"
ADMIN_DISCORD_LOGINS = "${adminDiscord}"
RESERVED_PREFIXES = "${DEFAULT_RESERVED}"
SENSITIVE_KEYWORDS = "${DEFAULT_SENSITIVE}"
`;
    fs.writeFileSync(path.join(cwd, "wrangler.toml"), toml, "utf8");
    console.log("  ✓ 已生成 wrangler.toml（已加入 .gitignore，不会被误提交）");

    console.log("\n[3/5] 初始化远程 D1 表结构 (schema.sql)...");
    const initRes = runWrangler(["d1", "execute", dbName, "--remote", "--file=./schema.sql"]);
    if (initRes.status !== 0) {
      console.error("初始化 D1 表结构失败。");
      process.exit(1);
    }

    console.log("\n[4/5] 部署 Worker 并绑定自定义域名...");
    const deployRes = runWrangler(["deploy"]);
    if (deployRes.status !== 0) {
      console.error("部署失败。");
      process.exit(1);
    }

    console.log("\n[5/5] 配置运行所需 Secrets...");
    const detectedZoneId = await lookupZoneId(rootDomain);
    if (detectedZoneId) {
      console.log(`  ✓ 自动识别 ${rootDomain} Zone ID: ${detectedZoneId}`);
    }
    const zoneId = await ask("Cloudflare Zone ID", detectedZoneId || "");
    const cfApiToken = await ask("Cloudflare API Token（仅需目标域名 Zone:DNS:Edit 权限，留空可稍后设置）");
    if (zoneId) putSecret("CF_ZONE_ID", zoneId);
    if (cfApiToken) putSecret("CF_API_TOKEN", cfApiToken);

    const callbacks = [];
    if (enableGitee) {
      const id = await ask("Gitee Client ID（留空可稍后设置）");
      const secret = await ask("Gitee Client Secret（留空可稍后设置）");
      if (id) putSecret("GITEE_CLIENT_ID", id);
      if (secret) putSecret("GITEE_CLIENT_SECRET", secret);
      callbacks.push(`  - Gitee:   https://${panelDomain}/auth/gitee/callback`);
    }
    if (enableGithub) {
      const id = await ask("GitHub Client ID（留空可稍后设置）");
      const secret = await ask("GitHub Client Secret（留空可稍后设置）");
      if (id) putSecret("GITHUB_CLIENT_ID", id);
      if (secret) putSecret("GITHUB_CLIENT_SECRET", secret);
      callbacks.push(`  - GitHub:  https://${panelDomain}/auth/github/callback`);
    }
    if (enableDiscord) {
      const id = await ask("Discord Client ID（留空可稍后设置）");
      const secret = await ask("Discord Client Secret（留空可稍后设置）");
      if (id) putSecret("DISCORD_CLIENT_ID", id);
      if (secret) putSecret("DISCORD_CLIENT_SECRET", secret);
      callbacks.push(`  - Discord: https://${panelDomain}/auth/discord/callback`);
    }

    console.log("\n==================================================");
    console.log("  🎉 部署完成！");
    console.log(`  访问地址：https://${panelDomain}`);
    console.log("  请在对应平台填入以下 OAuth 回调地址：");
    for (const line of callbacks) console.log(line);
    console.log("==================================================\n");
  } finally {
    rl.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
