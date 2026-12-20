#!/usr/bin/env node
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const isWin = process.platform === "win32";
const npxBin = isWin ? "npx.cmd" : "npx";
const cwd = process.cwd();
const PORT = Number(process.env.DEPLOY_UI_PORT || 4321);

const DEFAULT_RESERVED =
  "www,api,admin,mail,smtp,pop,imap,ftp,ssh,cdn,static,assets,img,auth,login,dns,ns,ns1,ns2,blog,docs,status,m,wap,app,dev,test,staging,localhost,root,system,support,help,about,vip,shop,pay,web,cloud,panel,console,portal";
const DEFAULT_SENSITIVE =
  "admin,root,login,signin,signup,verify,secure,account,password,passwd,oauth,sso,official,support,kefu,service,billing,invoice,wallet,crypto,btc,eth,usdt,bank,pay,alipay,wechat,weixin,tenpay,taobao,tmall,jd,pdd,baidu,tencent,alibaba,aliyun,bytedance,douyin,bilibili,xiaomi,huawei,google,apple,icloud,microsoft,office,github,gitee,gitlab,cloudflare,paypal,stripe,amazon,meta,facebook,openai,chatgpt,gov,police,china,cpc,casino,gamble,bet,lottery,porn,sex,xxx,nude,av,adult,drug,hack,phish,crack,spam";

function openBrowser(url) {
  try {
    if (isWin) {
      spawn("cmd", ["/c", "start", "", url], { detached: true, stdio: "ignore" }).unref();
    } else if (process.platform === "darwin") {
      spawn("open", [url], { detached: true, stdio: "ignore" }).unref();
    } else {
      spawn("xdg-open", [url], { detached: true, stdio: "ignore" }).unref();
    }
  } catch {
    // ignore if browser cannot be opened automatically
  }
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

function runWranglerSync(args, opts = {}) {
  return spawnSync(npxBin, ["wrangler", ...args], {
    cwd,
    encoding: "utf8",
    input: opts.input,
    shell: isWin,
  });
}

function runWranglerStream(args, onLog, opts = {}) {
  return new Promise((resolve) => {
    const child = spawn(npxBin, ["wrangler", ...args], {
      cwd,
      shell: isWin,
      stdio: ["pipe", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      const text = chunk.toString();
      stdout += text;
      if (onLog) onLog(text);
    });
    child.stderr.on("data", (chunk) => {
      const text = chunk.toString();
      stderr += text;
      if (onLog) onLog(text);
    });
    if (opts.input) {
      child.stdin.write(opts.input);
    }
    child.stdin.end();
    child.on("close", (code) => {
      resolve({ status: code ?? 1, stdout, stderr });
    });
  });
}

async function listZones() {
  const token = readWranglerOAuthToken();
  if (!token) return [];
  try {
    const res = await fetch("https://api.cloudflare.com/client/v4/zones?per_page=50", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return [];
    const json = await res.json();
    return (json?.result || []).map((z) => ({
      id: z.id,
      name: z.name,
      status: z.status,
    }));
  } catch {
    return [];
  }
}

function checkWranglerAuth() {
  const res = runWranglerSync(["whoami"]);
  const text = `${res.stdout || ""}\n${res.stderr || ""}`;
  if (res.status !== 0 || text.includes("not authenticated") || text.includes("You are not logged in")) {
    return { loggedIn: false, email: "", raw: text };
  }
  const emailMatch = text.match(/associated with the email\s+([^\s.]+@[^\s.]+)/i) || text.match(/([^\s]+@[^\s]+)/);
  return {
    loggedIn: true,
    email: emailMatch ? emailMatch[1].replace(/[.,]$/, "") : "Cloudflare 账号",
    raw: text,
  };
}

function slugifyDomain(domain) {
  return domain.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > 1e6) req.destroy();
    });
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}

function renderHtml() {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>cf-subdomain-hub · 可视化部署向导</title>
  <style>
    :root {
      --bg: #fafaf9;
      --surface: #ffffff;
      --subtle: #f5f5f4;
      --ink: #18181b;
      --secondary: #52525b;
      --muted: #71717a;
      --line: #e4e4e7;
      --line-strong: #d4d4d8;
      --ok: #15803d;
      --err: #b91c1c;
      --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      --sans: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--ink);
      font-family: var(--sans);
      line-height: 1.55;
    }
    header {
      background: var(--surface);
      border-bottom: 1px solid var(--line);
    }
    .header-inner {
      max-width: 820px;
      margin: 0 auto;
      padding: 0 20px;
      height: 58px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 15px; }
    .container { max-width: 820px; margin: 0 auto; padding: 28px 20px 64px; }
    .step-card {
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 10px;
      margin-bottom: 18px;
      overflow: hidden;
    }
    .step-head {
      padding: 14px 18px;
      border-bottom: 1px solid var(--line);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      background: var(--subtle);
    }
    .step-title { display: flex; align-items: center; gap: 10px; font-size: 14px; font-weight: 600; }
    .step-num {
      width: 22px; height: 22px; border-radius: 50%;
      background: var(--ink); color: #fff;
      font-size: 12px; display: inline-flex; align-items: center; justify-content: center;
      font-family: var(--mono);
    }
    .step-body { padding: 18px; }
    .grid { display: grid; grid-template-columns: repeat(12, 1fr); gap: 14px; }
    .c6 { grid-column: span 6; }
    .c4 { grid-column: span 4; }
    .c8 { grid-column: span 8; }
    .c12 { grid-column: span 12; }
    @media (max-width: 680px) { .c6, .c4, .c8 { grid-column: span 12; } }
    label { display: block; font-size: 12px; font-weight: 500; color: var(--secondary); margin-bottom: 5px; }
    input[type="text"], input[type="password"], input[type="number"], select {
      width: 100%; height: 36px; padding: 0 11px;
      border: 1px solid var(--line-strong); border-radius: 6px;
      font-size: 13px; color: var(--ink); background: #fff; outline: none;
    }
    input:focus, select:focus { border-color: var(--ink); box-shadow: 0 0 0 3px rgba(24,24,27,0.08); }
    .mono { font-family: var(--mono); font-size: 12.5px; }
    .hint { font-size: 12px; color: var(--muted); margin-top: 4px; }
    .hint a { color: var(--ink); text-decoration: underline; }
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      height: 36px; padding: 0 14px; border-radius: 6px;
      border: 1px solid var(--line-strong); background: #fff; color: var(--ink);
      font-size: 13px; font-weight: 500; cursor: pointer; text-decoration: none;
    }
    .btn:hover { background: var(--subtle); }
    .btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn-primary { background: var(--ink); color: #fff; border-color: var(--ink); }
    .btn-primary:hover { background: #27272a; }
    .btn-lg { height: 42px; padding: 0 22px; font-size: 14px; }
    .btn-sm { height: 28px; padding: 0 10px; font-size: 12px; }
    .status-dot { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 500; }
    .status-dot::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: var(--muted); }
    .status-ok { color: var(--ok); }
    .status-ok::before { background: var(--ok); }
    .status-err { color: var(--err); }
    .status-err::before { background: var(--err); }
    .provider-card {
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 14px;
      margin-bottom: 12px;
      background: #fff;
    }
    .provider-card.enabled { border-color: var(--ink); background: #fcfcfb; }
    .provider-head {
      display: flex; align-items: center; justify-content: space-between; gap: 12px; cursor: pointer;
    }
    .provider-head label { margin: 0; font-size: 14px; font-weight: 600; color: var(--ink); display: flex; align-items: center; gap: 8px; cursor: pointer; }
    .provider-fields { margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--line); }
    .cb-box {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      background: var(--subtle); border: 1px solid var(--line); border-radius: 6px;
      padding: 7px 10px; font-family: var(--mono); font-size: 12px; margin-bottom: 12px;
    }
    .cb-box span { word-break: break-all; }
    .log-box {
      margin-top: 14px;
      background: #18181b;
      color: #e4e4e7;
      border-radius: 8px;
      padding: 14px;
      font-family: var(--mono);
      font-size: 12px;
      line-height: 1.5;
      max-height: 300px;
      overflow-y: auto;
      white-space: pre-wrap;
      word-break: break-word;
      display: none;
    }
    .log-box.show { display: block; }
    .done-banner {
      margin-top: 14px;
      padding: 14px 16px;
      border-radius: 8px;
      border: 1px solid #bbf7d0;
      background: #f0fdf4;
      color: var(--ok);
      font-size: 14px;
      display: none;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .done-banner.show { display: flex; }
    .hidden { display: none !important; }
  </style>
</head>
<body>
  <header>
    <div class="header-inner">
      <div class="brand">
        <svg width="24" height="24" viewBox="0 0 64 64" fill="none">
          <rect width="64" height="64" rx="14" fill="#18181b"/>
          <circle cx="32" cy="32" r="18" stroke="#fafafa" stroke-width="3.2"/>
          <path d="M14 32h36" stroke="#fafafa" stroke-width="3.2" stroke-linecap="round"/>
          <path d="M32 14c5.5 5.2 8.5 11.4 8.5 18s-3 12.8-8.5 18c-5.5-5.2-8.5-11.4-8.5-18s3-12.8 8.5-18z" stroke="#fafafa" stroke-width="3.2"/>
          <circle cx="48" cy="16" r="6" fill="#f38020" stroke="#18181b" stroke-width="2.5"/>
        </svg>
        <span>cf-subdomain-hub · 可视化部署向导</span>
      </div>
      <span class="status-dot" id="headerAuthStatus">检测中...</span>
    </div>
  </header>

  <main class="container">
    <!-- Step 1: Cloudflare Auth -->
    <section class="step-card">
      <div class="step-head">
        <div class="step-title"><span class="step-num">1</span>连接 Cloudflare 账号</div>
        <button class="btn btn-sm" id="recheckAuthBtn" type="button">刷新状态</button>
      </div>
      <div class="step-body" style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
        <div>
          <div style="font-size:14px;font-weight:500;" id="authTitle">正在检查 Wrangler 登录状态...</div>
          <div class="hint" id="authDesc">部署过程中会自动创建 D1 数据库、绑定域名并上传 Worker。</div>
        </div>
        <button class="btn btn-primary" id="cfLoginBtn" type="button">登录 Cloudflare</button>
      </div>
    </section>

    <!-- Step 2: Domain & Site Settings -->
    <section class="step-card">
      <div class="step-head">
        <div class="step-title"><span class="step-num">2</span>选择域名与基础配置</div>
        <span class="hint" style="margin:0;">只需选择一次即可自动填充</span>
      </div>
      <div class="step-body">
        <div class="grid">
          <div class="c6">
            <label for="zoneSelect">从账号选择主域名（推荐）</label>
            <select id="zoneSelect">
              <option value="">-- 登录后自动加载域名列表 --</option>
            </select>
          </div>
          <div class="c6">
            <label for="rootDomain">主域名（可手动输入）</label>
            <input id="rootDomain" class="mono" type="text" placeholder="example.com" />
          </div>
          <div class="c6">
            <label for="panelDomain">管理面板访问域名</label>
            <input id="panelDomain" class="mono" type="text" placeholder="dns.example.com" />
          </div>
          <div class="c6">
            <label for="siteName">站点标题</label>
            <input id="siteName" type="text" value="二级域名分发平台" />
          </div>
          <div class="c4">
            <label for="maxDomains">新用户默认额度</label>
            <input id="maxDomains" type="number" min="1" max="50" value="1" />
          </div>
          <div class="c4">
            <label for="checkinDays">签到几天 +1 额度</label>
            <input id="checkinDays" type="number" min="1" max="365" value="15" />
          </div>
          <div class="c4">
            <label for="requireApproval">审核模式</label>
            <select id="requireApproval">
              <option value="false" selected>合规前缀即时生效</option>
              <option value="true">全部人工审核</option>
            </select>
          </div>
          <div class="c12">
            <label for="cfApiToken">Cloudflare API Token（必填，仅需目标域名 Zone → DNS → 编辑 权限）</label>
            <input id="cfApiToken" class="mono" type="password" placeholder="粘贴你的 Cloudflare API Token" />
            <div class="hint">前往 <a href="https://dash.cloudflare.com/profile/api-tokens" target="_blank" rel="noreferrer">Cloudflare API 令牌页面</a> → 创建令牌 → 选「编辑区域 DNS」模板，区域选你的目标域名，IP 过滤保持允许所有。</div>
          </div>
        </div>
      </div>
    </section>

    <!-- Step 3: OAuth Providers -->
    <section class="step-card">
      <div class="step-head">
        <div class="step-title"><span class="step-num">3</span>选择登录方式（至少勾选 1 个）</div>
        <span class="hint" style="margin:0;">未勾选的不会在登录页显示</span>
      </div>
      <div class="step-body">
        <!-- Gitee -->
        <div class="provider-card enabled" id="card-gitee">
          <div class="provider-head">
            <label><input type="checkbox" id="enable-gitee" checked /> Gitee 登录（大陆直连推荐）</label>
            <a class="hint" style="margin:0;" href="https://gitee.com/oauth/applications" target="_blank" rel="noreferrer">去创建应用 ↗</a>
          </div>
          <div class="provider-fields" id="fields-gitee">
            <div class="cb-box">
              <span>回调地址：<strong id="cb-gitee">https://dns.example.com/auth/gitee/callback</strong></span>
              <button class="btn btn-sm" type="button" data-copy-id="cb-gitee">复制</button>
            </div>
            <div class="grid">
              <div class="c6"><label>Client ID</label><input id="giteeClientId" class="mono" type="text" placeholder="Gitee Client ID" /></div>
              <div class="c6"><label>Client Secret</label><input id="giteeClientSecret" class="mono" type="password" placeholder="Gitee Client Secret" /></div>
              <div class="c12"><label>管理员 Gitee 用户名（多个用英文逗号分隔）</label><input id="adminGitee" class="mono" type="text" placeholder="例如 your_gitee_name" /></div>
            </div>
          </div>
        </div>

        <!-- GitHub -->
        <div class="provider-card" id="card-github">
          <div class="provider-head">
            <label><input type="checkbox" id="enable-github" /> GitHub 登录</label>
            <a class="hint" style="margin:0;" href="https://github.com/settings/developers" target="_blank" rel="noreferrer">去创建应用 ↗</a>
          </div>
          <div class="provider-fields hidden" id="fields-github">
            <div class="cb-box">
              <span>回调地址：<strong id="cb-github">https://dns.example.com/auth/github/callback</strong></span>
              <button class="btn btn-sm" type="button" data-copy-id="cb-github">复制</button>
            </div>
            <div class="grid">
              <div class="c6"><label>Client ID</label><input id="githubClientId" class="mono" type="text" placeholder="GitHub Client ID" /></div>
              <div class="c6"><label>Client Secret</label><input id="githubClientSecret" class="mono" type="password" placeholder="GitHub Client Secret" /></div>
              <div class="c12"><label>管理员 GitHub 用户名（多个用英文逗号分隔）</label><input id="adminGithub" class="mono" type="text" placeholder="例如 octocat" /></div>
            </div>
          </div>
        </div>

        <!-- Discord -->
        <div class="provider-card" id="card-discord">
          <div class="provider-head">
            <label><input type="checkbox" id="enable-discord" /> Discord 登录</label>
            <a class="hint" style="margin:0;" href="https://discord.com/developers/applications" target="_blank" rel="noreferrer">去创建应用 ↗</a>
          </div>
          <div class="provider-fields hidden" id="fields-discord">
            <div class="cb-box">
              <span>回调地址：<strong id="cb-discord">https://dns.example.com/auth/discord/callback</strong></span>
              <button class="btn btn-sm" type="button" data-copy-id="cb-discord">复制</button>
            </div>
            <div class="grid">
              <div class="c6"><label>Client ID</label><input id="discordClientId" class="mono" type="text" placeholder="Discord Client ID" /></div>
              <div class="c6"><label>Client Secret</label><input id="discordClientSecret" class="mono" type="password" placeholder="Discord Client Secret" /></div>
              <div class="c12"><label>管理员 Discord 用户名或数字 ID（逗号分隔）</label><input id="adminDiscord" class="mono" type="text" placeholder="例如 your_username" /></div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Step 4: Deploy -->
    <section class="step-card">
      <div class="step-head">
        <div class="step-title"><span class="step-num">4</span>一键部署</div>
        <span class="hint" style="margin:0;">生成配置仅保留本地，已加入 .gitignore</span>
      </div>
      <div class="step-body">
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
          <button class="btn btn-primary btn-lg" id="deployBtn" type="button">开始部署到 Cloudflare</button>
          <span class="hint" style="margin:0;" id="deployHint">准备就绪，点击即可自动建库、建表、部署并上传密钥。</span>
        </div>
        <div id="logBox" class="log-box"></div>
        <div id="doneBanner" class="done-banner">
          <div>
            <strong>部署成功！</strong>
            <span style="margin-left:8px;">管理面板：<span class="mono" id="doneUrl"></span></span>
          </div>
          <a class="btn btn-primary btn-sm" id="openSiteBtn" href="#" target="_blank" rel="noreferrer">打开站点 ↗</a>
        </div>
      </div>
    </section>
  </main>

  <script>
    const $ = (id) => document.getElementById(id);
    let zones = [];

    function updateCallbacks() {
      const panel = ($("panelDomain").value || "dns.example.com").trim().replace(/^https?:\\/\\//, "").replace(/\\/.*$/, "");
      $("cb-gitee").textContent = "https://" + panel + "/auth/gitee/callback";
      $("cb-github").textContent = "https://" + panel + "/auth/github/callback";
      $("cb-discord").textContent = "https://" + panel + "/auth/discord/callback";
    }

    function appendLog(text) {
      const box = $("logBox");
      box.classList.add("show");
      box.textContent += text;
      box.scrollTop = box.scrollHeight;
    }

    async function refreshStatus() {
      $("headerAuthStatus").textContent = "检测中...";
      $("headerAuthStatus").className = "status-dot";
      try {
        const res = await fetch("/api/status");
        const data = await res.json();
        if (data.loggedIn) {
          $("headerAuthStatus").textContent = "已连接 " + data.email;
          $("headerAuthStatus").className = "status-dot status-ok";
          $("authTitle").textContent = "已登录 Cloudflare：" + data.email;
          $("cfLoginBtn").textContent = "重新登录";
          zones = data.zones || [];
          const sel = $("zoneSelect");
          sel.innerHTML = '<option value="">-- 请选择你的主域名 --</option>' +
            zones.map((z) => '<option value="' + z.name + '" data-id="' + z.id + '">' + z.name + ' (' + z.status + ')</option>').join("");
        } else {
          $("headerAuthStatus").textContent = "未登录 Cloudflare";
          $("headerAuthStatus").className = "status-dot status-err";
          $("authTitle").textContent = "尚未登录 Cloudflare，请点击右侧按钮完成浏览器授权";
          $("cfLoginBtn").textContent = "登录 Cloudflare";
        }
      } catch (e) {
        $("headerAuthStatus").textContent = "状态获取失败";
        $("headerAuthStatus").className = "status-dot status-err";
      }
    }

    $("recheckAuthBtn").addEventListener("click", refreshStatus);

    $("cfLoginBtn").addEventListener("click", async () => {
      $("cfLoginBtn").disabled = true;
      $("cfLoginBtn").textContent = "等待浏览器授权...";
      appendLog("[登录] 正在打开 Cloudflare 授权页面，请在浏览器中点击允许...\\n");
      try {
        const res = await fetch("/api/login", { method: "POST" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "登录失败");
        appendLog("[登录] ✓ Cloudflare 登录成功！\\n");
        await refreshStatus();
      } catch (e) {
        appendLog("[登录] ✗ " + e.message + "\\n");
        $("cfLoginBtn").textContent = "登录 Cloudflare";
      } finally {
        $("cfLoginBtn").disabled = false;
      }
    });

    $("zoneSelect").addEventListener("change", () => {
      const val = $("zoneSelect").value;
      if (val) {
        $("rootDomain").value = val;
        $("panelDomain").value = "dns." + val;
        updateCallbacks();
      }
    });
    $("rootDomain").addEventListener("input", () => {
      const val = $("rootDomain").value.trim().toLowerCase();
      if (val && !$("panelDomain").dataset.touched) {
        $("panelDomain").value = "dns." + val;
      }
      updateCallbacks();
    });
    $("panelDomain").addEventListener("input", () => {
      $("panelDomain").dataset.touched = "1";
      updateCallbacks();
    });

    ["gitee", "github", "discord"].forEach((p) => {
      $("enable-" + p).addEventListener("change", (e) => {
        $("fields-" + p).classList.toggle("hidden", !e.target.checked);
        $("card-" + p).classList.toggle("enabled", e.target.checked);
      });
    });

    document.querySelectorAll("[data-copy-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const txt = $(btn.dataset.copyId).textContent;
        await navigator.clipboard?.writeText(txt).catch(() => {});
        const old = btn.textContent;
        btn.textContent = "已复制";
        setTimeout(() => { btn.textContent = old; }, 1200);
      });
    });

    $("deployBtn").addEventListener("click", async () => {
      const rootDomain = $("rootDomain").value.trim().toLowerCase().replace(/^https?:\\/\\//, "").replace(/\\/.*$/, "");
      const panelDomain = $("panelDomain").value.trim().toLowerCase().replace(/^https?:\\/\\//, "").replace(/\\/.*$/, "");
      const selectedZone = zones.find((z) => z.name === rootDomain);

      const providers = {};
      if ($("enable-gitee").checked) {
        providers.gitee = {
          clientId: $("giteeClientId").value.trim(),
          clientSecret: $("giteeClientSecret").value.trim(),
          admins: $("adminGitee").value.trim(),
        };
      }
      if ($("enable-github").checked) {
        providers.github = {
          clientId: $("githubClientId").value.trim(),
          clientSecret: $("githubClientSecret").value.trim(),
          admins: $("adminGithub").value.trim(),
        };
      }
      if ($("enable-discord").checked) {
        providers.discord = {
          clientId: $("discordClientId").value.trim(),
          clientSecret: $("discordClientSecret").value.trim(),
          admins: $("adminDiscord").value.trim(),
        };
      }

      if (!rootDomain || !rootDomain.includes(".")) {
        alert("请先填写或选择正确的主域名！");
        return;
      }
      if (!Object.keys(providers).length) {
        alert("至少需要勾选并启用一种登录方式（Gitee / GitHub / Discord）！");
        return;
      }
      if (!$("cfApiToken").value.trim()) {
        alert("请填写 Cloudflare API Token！");
        return;
      }
      for (const [k, v] of Object.entries(providers)) {
        if (!v.clientId || !v.clientSecret) {
          alert("请填写已启用的 " + k.toUpperCase() + " 的 Client ID 和 Client Secret！");
          return;
        }
      }

      $("deployBtn").disabled = true;
      $("deployBtn").textContent = "正在部署中...";
      $("doneBanner").classList.remove("show");
      $("logBox").textContent = "";
      appendLog("开始部署 " + panelDomain + " ...\\n");

      try {
        const res = await fetch("/api/deploy", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rootDomain,
            panelDomain,
            zoneId: selectedZone?.id || "",
            siteName: $("siteName").value.trim() || "二级域名分发平台",
            maxDomains: $("maxDomains").value || "1",
            checkinDays: $("checkinDays").value || "15",
            requireApproval: $("requireApproval").value,
            cfApiToken: $("cfApiToken").value.trim(),
            providers,
          }),
        });

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\\n\\n");
          buffer = lines.pop() || "";
          for (const block of lines) {
            const line = block.trim();
            if (!line.startsWith("data:")) continue;
            const evt = JSON.parse(line.slice(5).trim());
            if (evt.log) appendLog(evt.log);
            if (evt.done) {
              if (evt.ok) {
                $("doneUrl").textContent = evt.url;
                $("openSiteBtn").href = evt.url;
                $("doneBanner").classList.add("show");
                $("deployHint").textContent = "全部完成，你可以直接打开站点体验啦！";
              } else {
                $("deployHint").textContent = "部署出错，请查看下方日志。";
              }
            }
          }
        }
      } catch (e) {
        appendLog("\\n✗ 部署异常：" + e.message + "\\n");
      } finally {
        $("deployBtn").disabled = false;
        $("deployBtn").textContent = "开始部署到 Cloudflare";
      }
    });

    updateCallbacks();
    refreshStatus();
  </script>
</body>
</html>`;
}

async function handleDeploy(req, res) {
  let payload;
  try {
    payload = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { error: "无效的请求体" });
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });

  const emit = (obj) => {
    res.write(`data: ${JSON.stringify(obj)}\n\n`);
  };

  const log = (text) => emit({ log: text });

  try {
    const rootDomain = String(payload.rootDomain || "").trim().toLowerCase();
    const panelDomain = String(payload.panelDomain || `dns.${rootDomain}`).trim().toLowerCase();
    const slug = slugifyDomain(rootDomain);
    const workerName = `subdomain-${slug}`;
    const dbName = `subdomain-db-${slug}`;
    const providers = payload.providers || {};

    if (!rootDomain || !Object.keys(providers).length) {
      log("✗ 参数不完整：缺少主域名或登录方式\n");
      emit({ done: true, ok: false });
      return res.end();
    }

    // 1. Find or create D1 database
    log(`\n[1/5] 检查 / 创建 D1 数据库 "${dbName}"...\n`);
    let databaseId = "";
    const listRes = runWranglerSync(["d1", "list", "--json"]);
    if (listRes.status === 0 && listRes.stdout) {
      try {
        const list = JSON.parse(listRes.stdout);
        const found = Array.isArray(list) ? list.find((d) => d.name === dbName) : null;
        if (found?.uuid) {
          databaseId = found.uuid;
          log(`✓ 已复用现有数据库：${dbName} (${databaseId})\n`);
        }
      } catch {
        // ignore
      }
    }
    if (!databaseId) {
      const createRes = await runWranglerStream(["d1", "create", dbName], log);
      const combined = `${createRes.stdout}\n${createRes.stderr}`;
      const m = combined.match(/["']?database_id["']?\s*[:=]\s*["']([0-9a-f-]+)["']/i);
      if (createRes.status !== 0 || !m) {
        log("✗ 创建 D1 数据库失败\n");
        emit({ done: true, ok: false });
        return res.end();
      }
      databaseId = m[1];
      log(`✓ 已创建数据库：${dbName} (${databaseId})\n`);
    }

    // 2. Write wrangler.toml
    log(`\n[2/5] 生成本地 wrangler.toml 配置...\n`);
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
SITE_NAME = "${String(payload.siteName || "二级域名分发平台").replace(/"/g, '\\"')}"
MAX_DOMAINS_PER_USER = "${String(payload.maxDomains || "1")}"
CHECKIN_DAYS_FOR_BONUS = "${String(payload.checkinDays || "15")}"
REQUIRE_APPROVAL = "${payload.requireApproval === "true" ? "true" : "false"}"
ADMIN_GITEE_LOGINS = "${String(providers.gitee?.admins || "").replace(/"/g, '\\"')}"
ADMIN_GITHUB_LOGINS = "${String(providers.github?.admins || "").replace(/"/g, '\\"')}"
ADMIN_DISCORD_LOGINS = "${String(providers.discord?.admins || "").replace(/"/g, '\\"')}"
RESERVED_PREFIXES = "${DEFAULT_RESERVED}"
SENSITIVE_KEYWORDS = "${DEFAULT_SENSITIVE}"
`;
    fs.writeFileSync(path.join(cwd, "wrangler.toml"), toml, "utf8");
    log("✓ wrangler.toml 已写入（已在 .gitignore 中）\n");

    // 3. Init D1 schema
    log(`\n[3/5] 初始化 D1 表结构 (schema.sql)...\n`);
    const initRes = await runWranglerStream(
      ["d1", "execute", dbName, "--remote", "--file=./schema.sql"],
      log
    );
    if (initRes.status !== 0) {
      log("✗ 初始化 D1 表结构失败\n");
      emit({ done: true, ok: false });
      return res.end();
    }

    // 4. Deploy Worker
    log(`\n[4/5] 部署 Worker 并绑定 ${panelDomain}...\n`);
    const depRes = await runWranglerStream(["deploy"], log);
    if (depRes.status !== 0) {
      log("✗ Worker 部署失败\n");
      emit({ done: true, ok: false });
      return res.end();
    }

    // 5. Upload Secrets
    log(`\n[5/5] 上传运行密钥 (Secrets)...\n`);
    let zoneId = String(payload.zoneId || "").trim();
    if (!zoneId) {
      const zones = await listZones();
      const matched = zones.find((z) => z.name === rootDomain);
      zoneId = matched?.id || "";
    }
    const secrets = [
      ["CF_ZONE_ID", zoneId],
      ["CF_API_TOKEN", String(payload.cfApiToken || "").trim()],
    ];
    if (providers.gitee?.clientId) {
      secrets.push(["GITEE_CLIENT_ID", providers.gitee.clientId]);
      secrets.push(["GITEE_CLIENT_SECRET", providers.gitee.clientSecret]);
    }
    if (providers.github?.clientId) {
      secrets.push(["GITHUB_CLIENT_ID", providers.github.clientId]);
      secrets.push(["GITHUB_CLIENT_SECRET", providers.github.clientSecret]);
    }
    if (providers.discord?.clientId) {
      secrets.push(["DISCORD_CLIENT_ID", providers.discord.clientId]);
      secrets.push(["DISCORD_CLIENT_SECRET", providers.discord.clientSecret]);
    }

    for (const [key, val] of secrets) {
      if (!val) {
        log(`! 跳过空值 ${key}\n`);
        continue;
      }
      const sr = await runWranglerStream(["secret", "put", key], null, {
        input: `${val}\n`,
      });
      if (sr.status !== 0) {
        log(`✗ 写入 ${key} 失败\n`);
        emit({ done: true, ok: false });
        return res.end();
      }
      log(`✓ 已写入 ${key}\n`);
    }

    const url = `https://${panelDomain}`;
    log(`\n🎉 全部部署完成！访问地址：${url}\n`);
    emit({ done: true, ok: true, url });
    res.end();
  } catch (err) {
    log(`\n✗ 部署异常：${err instanceof Error ? err.message : String(err)}\n`);
    emit({ done: true, ok: false });
    res.end();
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  if (url.pathname === "/" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(renderHtml());
  }
  if (url.pathname === "/api/status" && req.method === "GET") {
    const auth = checkWranglerAuth();
    const zones = auth.loggedIn ? await listZones() : [];
    return sendJson(res, 200, { loggedIn: auth.loggedIn, email: auth.email, zones });
  }
  if (url.pathname === "/api/login" && req.method === "POST") {
    const r = await runWranglerStream(["login"]);
    if (r.status !== 0) {
      return sendJson(res, 500, { error: "Cloudflare 登录失败或被取消" });
    }
    return sendJson(res, 200, { ok: true });
  }
  if (url.pathname === "/api/deploy" && req.method === "POST") {
    return handleDeploy(req, res);
  }
  sendJson(res, 404, { error: "Not Found" });
});

server.listen(PORT, "127.0.0.1", () => {
  const url = `http://127.0.0.1:${PORT}`;
  console.log("==============================================");
  console.log("  cf-subdomain-hub 可视化部署向导已启动");
  console.log(`  请在浏览器打开：${url}`);
  console.log("  部署完成后按 Ctrl+C 关闭本窗口");
  console.log("==============================================");
  openBrowser(url);
});
