function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderFaviconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <rect width="64" height="64" rx="14" fill="#18181b"/>
  <circle cx="32" cy="32" r="18" stroke="#fafafa" stroke-width="3"/>
  <path d="M14 32h36" stroke="#fafafa" stroke-width="3" stroke-linecap="round"/>
  <path d="M32 14c5.5 5.2 8.5 11.4 8.5 18s-3 12.8-8.5 18c-5.5-5.2-8.5-11.4-8.5-18s3-12.8 8.5-18z" stroke="#fafafa" stroke-width="3"/>
  <circle cx="48" cy="16" r="6" fill="#f38020" stroke="#18181b" stroke-width="2.5"/>
</svg>`;
}

export function renderHomePage(siteName: string, rootDomain: string): string {
  const safeSiteName = escapeHtml(siteName);
  const safeDomain = escapeHtml(rootDomain);

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeSiteName} — *.${safeDomain}</title>
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="shortcut icon" href="/favicon.svg" />
  <meta name="theme-color" content="#18181b" />
  <style>
    :root {
      --bg: #f7f7f5;
      --surface: #ffffff;
      --surface-subtle: #f4f4f2;
      --ink: #141417;
      --ink-secondary: #52525b;
      --ink-muted: #71717a;
      --line: #e4e4e7;
      --line-strong: #d4d4d8;
      --accent: #18181b;
      --accent-hover: #27272a;
      --brand-orange: #ea580c;
      --gitee: #c71d23;
      --gitee-hover: #a8181d;
      --ok: #15803d;
      --warn: #b45309;
      --err: #b91c1c;
      --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.03), 0 4px 14px -6px rgba(0, 0, 0, 0.05);
      --shadow-md: 0 2px 4px rgba(0, 0, 0, 0.03), 0 18px 40px -18px rgba(15, 23, 42, 0.14);
      --mono: ui-monospace, SFMono-Regular, "JetBrains Mono", Menlo, Monaco, Consolas, monospace;
      --sans: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
    }

    * { box-sizing: border-box; }
    html, body { min-height: 100%; }
    body {
      margin: 0;
      font-family: var(--sans);
      background-color: var(--bg);
      background-image:
        radial-gradient(ellipse 80% 50% at 50% -10%, rgba(234, 88, 12, 0.06), transparent 65%),
        radial-gradient(#e4e4e0 1px, transparent 1px);
      background-size: 100% 100%, 24px 24px;
      background-attachment: fixed;
      color: var(--ink);
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
      display: flex;
      flex-direction: column;
    }

    /* Sticky Translucent Header */
    .topbar {
      position: sticky;
      top: 0;
      z-index: 20;
      background: rgba(255, 255, 255, 0.82);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border-bottom: 1px solid rgba(228, 228, 231, 0.85);
    }
    .topbar-inner {
      max-width: 1040px;
      margin: 0 auto;
      padding: 0 20px;
      height: 60px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      text-decoration: none;
      color: inherit;
      min-width: 0;
    }
    .brand-mark {
      width: 26px;
      height: 26px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 6px;
      background: var(--ink);
      color: #fff;
      flex-shrink: 0;
    }
    .brand-title {
      font-size: 15px;
      font-weight: 600;
      letter-spacing: -0.01em;
      white-space: nowrap;
    }
    .brand-sep {
      color: var(--line-strong);
      font-weight: 300;
    }
    .brand-domain {
      font-family: var(--mono);
      font-size: 13px;
      color: var(--ink-muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .user-bar {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-shrink: 0;
    }
    .user-meta {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
    }
    .avatar {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      object-fit: cover;
      border: 1px solid var(--line);
      background: var(--surface-subtle);
    }
    .user-handle {
      font-weight: 500;
      color: var(--ink);
      white-space: nowrap;
    }
    .role-tag {
      font-size: 11px;
      font-weight: 500;
      color: var(--ink-secondary);
      border: 1px solid var(--line);
      background: var(--surface-subtle);
      padding: 1px 6px;
      border-radius: 4px;
      margin-left: 4px;
    }

    /* Main Container */
    .container {
      width: 100%;
      max-width: 1040px;
      margin: 0 auto;
      padding: 28px 20px 56px;
      flex: 1;
      display: flex;
      flex-direction: column;
    }

    /* Login Split Hero */
    .hero {
      display: grid;
      grid-template-columns: 1.08fr 0.92fr;
      gap: 52px;
      align-items: center;
      padding: 56px 0 40px;
    }
    @media (max-width: 840px) {
      .hero {
        grid-template-columns: 1fr;
        gap: 32px;
        padding: 24px 0 20px;
      }
      .brand-sep, .brand-domain { display: none; }
    }
    .eyebrow {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-family: var(--mono);
      font-size: 12px;
      color: var(--ink-secondary);
      background: var(--surface);
      border: 1px solid var(--line);
      padding: 5px 11px;
      border-radius: 999px;
      box-shadow: var(--shadow-sm);
      margin-bottom: 20px;
    }
    .eyebrow-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--ok);
      box-shadow: 0 0 0 3px rgba(21, 128, 61, 0.16);
    }
    .hero h1 {
      margin: 0 0 16px;
      font-size: 40px;
      line-height: 1.18;
      letter-spacing: -0.035em;
      font-weight: 750;
      color: var(--ink);
    }
    @media (max-width: 520px) {
      .hero h1 { font-size: 30px; }
    }
    .hero-desc {
      margin: 0 0 26px;
      font-size: 15px;
      line-height: 1.65;
      color: var(--ink-secondary);
      max-width: 430px;
    }
    .login-card {
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 14px;
      padding: 18px;
      box-shadow: var(--shadow-sm);
      max-width: 340px;
    }
    .login-actions {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .login-note {
      font-size: 12px;
      color: var(--ink-muted);
      text-align: center;
      padding-top: 2px;
    }
    .hero-specs {
      margin-top: 28px;
      padding-top: 20px;
      border-top: 1px solid rgba(228, 228, 231, 0.9);
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 16px;
    }
    @media (max-width: 520px) {
      .login-card { max-width: none; }
      .hero-specs { grid-template-columns: 1fr; gap: 10px; }
    }
    .spec-label {
      font-size: 11.5px;
      color: var(--ink-muted);
      margin-bottom: 3px;
    }
    .spec-value {
      font-size: 13px;
      font-weight: 600;
      font-family: var(--mono);
      color: var(--ink);
    }

    /* Preview Panel on Login */
    .preview-panel {
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 14px;
      overflow: hidden;
      box-shadow: var(--shadow-md);
    }
    .preview-head {
      padding: 12px 16px;
      border-bottom: 1px solid var(--line);
      background: linear-gradient(180deg, #fafaf9 0%, #f4f4f2 100%);
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 12px;
      color: var(--ink-muted);
      font-family: var(--mono);
    }
    .win-dots {
      display: inline-flex;
      gap: 6px;
      align-items: center;
    }
    .win-dots i {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: #d4d4d8;
      display: block;
    }
    .preview-body {
      padding: 6px 0;
    }
    .preview-row {
      display: grid;
      grid-template-columns: 1.35fr 0.52fr 1fr;
      gap: 10px;
      padding: 12px 16px;
      font-family: var(--mono);
      font-size: 12.5px;
      border-bottom: 1px solid #f4f4f5;
      align-items: center;
      transition: background 0.14s;
    }
    .preview-row:hover { background: #fafaf9; }
    .preview-row:last-child { border-bottom: none; }
    .preview-host { color: var(--ink); font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .preview-val { color: var(--ink-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: right; }
    .preview-foot {
      padding: 11px 16px;
      border-top: 1px solid var(--line);
      background: #fcfcfb;
      font-size: 12px;
      color: var(--ink-muted);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    /* Buttons */
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      height: 36px;
      padding: 0 14px;
      border-radius: 6px;
      border: 1px solid var(--line-strong);
      background: var(--surface);
      color: var(--ink);
      font-family: var(--sans);
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      text-decoration: none;
      transition: background 0.12s, border-color 0.12s, color 0.12s;
      white-space: nowrap;
    }
    .btn:hover { background: var(--surface-subtle); border-color: #a1a1aa; }
    .btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn-primary {
      background: var(--accent);
      color: #fff;
      border-color: var(--accent);
    }
    .btn-primary:hover { background: var(--accent-hover); border-color: var(--accent-hover); }
    .login-providers {
      display: flex;
      flex-direction: column;
      gap: 10px;
      width: 100%;
    }
    .btn-provider {
      width: 100%;
      height: 44px;
      padding: 0 18px;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 500;
      color: #fff;
      justify-content: center;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
      transition: transform 0.12s, background 0.12s, box-shadow 0.12s;
    }
    .btn-provider:hover {
      transform: translateY(-1px);
      box-shadow: 0 6px 16px -6px rgba(0, 0, 0, 0.25);
    }
    .btn-provider:active { transform: translateY(0); }
    .btn-gitee {
      background: var(--gitee);
      border-color: var(--gitee);
    }
    .btn-gitee:hover { background: var(--gitee-hover); border-color: var(--gitee-hover); }
    .btn-github {
      background: #18181b;
      border-color: #18181b;
    }
    .btn-github:hover { background: #27272a; border-color: #27272a; }
    .btn-discord {
      background: #5865f2;
      border-color: #5865f2;
    }
    .btn-discord:hover { background: #4752c4; border-color: #4752c4; }
    .provider-tag {
      font-family: var(--mono);
      font-size: 10.5px;
      text-transform: uppercase;
      color: var(--ink-muted);
      border: 1px solid var(--line);
      background: var(--surface-subtle);
      padding: 1px 5px;
      border-radius: 4px;
      margin-left: 4px;
      vertical-align: middle;
    }
    .btn-ghost {
      border-color: transparent;
      background: transparent;
      color: var(--ink-secondary);
      padding: 0 8px;
    }
    .btn-ghost:hover { background: var(--surface-subtle); color: var(--ink); border-color: transparent; }
    .btn-sm {
      height: 28px;
      padding: 0 10px;
      font-size: 12px;
      border-radius: 5px;
    }
    .btn-ok-outline {
      color: var(--ok);
      border-color: #bbf7d0;
      background: var(--surface);
    }
    .btn-ok-outline:hover { background: #f0fdf4; border-color: #86efac; }
    .btn-danger-outline {
      color: var(--err);
      border-color: #fecaca;
      background: var(--surface);
    }
    .btn-danger-outline:hover { background: #fef2f2; border-color: #fca5a5; }

    /* Alerts / Inline notice */
    .alert {
      padding: 10px 14px;
      border-radius: 6px;
      font-size: 13px;
      margin-bottom: 18px;
      border: 1px solid var(--line);
      background: var(--surface);
      display: none;
    }
    .alert.show { display: block; }
    .alert-err { border-color: #fecaca; background: #fef2f2; color: var(--err); }
    .alert-ok { border-color: #bbf7d0; background: #f0fdf4; color: var(--ok); }

    /* Stats Strip */
    .stats {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      border: 1px solid var(--line);
      border-radius: 12px;
      background: var(--surface);
      box-shadow: var(--shadow-sm);
      margin-bottom: 18px;
      overflow: hidden;
    }
    @media (max-width: 640px) {
      .stats { grid-template-columns: 1fr; }
      .stat + .stat { border-left: none !important; border-top: 1px solid var(--line); }
    }
    .stat {
      padding: 16px 20px;
    }
    .stat + .stat { border-left: 1px solid var(--line); }
    .stat-label {
      font-size: 12px;
      color: var(--ink-muted);
      margin-bottom: 4px;
    }
    .stat-value {
      font-size: 19px;
      font-weight: 650;
      letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums;
      color: var(--ink);
    }
    .stat-value.mono { font-family: var(--mono); font-size: 15.5px; }

    /* Check-in & Quota Bar */
    .checkin-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: 16px 20px;
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 12px;
      box-shadow: var(--shadow-sm);
      margin-bottom: 24px;
      flex-wrap: wrap;
    }
    .checkin-info {
      flex: 1;
      min-width: 220px;
    }
    .checkin-title {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 13.5px;
      font-weight: 600;
      margin-bottom: 9px;
      flex-wrap: wrap;
    }
    .checkin-title .mono {
      color: var(--ink-secondary);
      font-size: 11.5px;
      font-weight: 500;
      background: var(--surface-subtle);
      border: 1px solid var(--line);
      padding: 1px 7px;
      border-radius: 999px;
    }
    .progress-track {
      width: 100%;
      max-width: 340px;
      height: 7px;
      background: var(--surface-subtle);
      border-radius: 999px;
      overflow: hidden;
      border: 1px solid var(--line);
    }
    .progress-fill {
      height: 100%;
      background: linear-gradient(90deg, #f59e0b, var(--brand-orange));
      border-radius: 999px;
      transition: width 0.3s ease;
    }
    .checkin-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .inline-drawer {
      margin-top: 12px;
      padding-top: 14px;
      border-top: 1px solid var(--line);
      width: 100%;
    }

    /* Underline Tabs */
    .tabs {
      display: flex;
      gap: 22px;
      border-bottom: 1px solid var(--line);
      margin-bottom: 22px;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
    }
    .tabs::-webkit-scrollbar { display: none; }
    .tab {
      background: none;
      border: none;
      padding: 0 0 10px;
      font-family: var(--sans);
      font-size: 14px;
      font-weight: 500;
      color: var(--ink-muted);
      cursor: pointer;
      position: relative;
      transition: color 0.12s;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .tab:hover { color: var(--ink); }
    .tab.active { color: var(--ink); font-weight: 600; }
    .tab.active::after {
      content: "";
      position: absolute;
      left: 0;
      right: 0;
      bottom: -1px;
      height: 2px;
      background: var(--ink);
    }

    /* Panels / Sections */
    .panel {
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 12px;
      box-shadow: var(--shadow-sm);
      overflow: hidden;
      margin-bottom: 20px;
    }
    .panel-head {
      padding: 14px 20px;
      border-bottom: 1px solid var(--line);
      background: #fcfcfb;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .panel-head h2 {
      margin: 0;
      font-size: 14px;
      font-weight: 600;
      letter-spacing: -0.01em;
    }
    .panel-body {
      padding: 20px;
    }
    .panel-note {
      font-size: 12px;
      color: var(--ink-muted);
    }

    /* Forms */
    .form-grid {
      display: grid;
      grid-template-columns: repeat(12, 1fr);
      gap: 14px;
    }
    .col-3 { grid-column: span 3; }
    .col-4 { grid-column: span 4; }
    .col-5 { grid-column: span 5; }
    .col-8 { grid-column: span 8; }
    .col-12 { grid-column: span 12; }
    @media (max-width: 740px) {
      .col-3, .col-4, .col-5, .col-8 { grid-column: span 12; }
    }
    label {
      display: block;
      font-size: 12px;
      font-weight: 500;
      color: var(--ink-secondary);
      margin-bottom: 6px;
    }
    input[type="text"], select {
      width: 100%;
      height: 36px;
      padding: 0 11px;
      border: 1px solid var(--line-strong);
      border-radius: 6px;
      font-family: var(--sans);
      font-size: 13px;
      color: var(--ink);
      background: var(--surface);
      outline: none;
      transition: border-color 0.12s, box-shadow 0.12s;
    }
    input[type="text"]:focus, select:focus {
      border-color: var(--ink);
      box-shadow: 0 0 0 3px rgba(24, 24, 27, 0.08);
    }
    input:disabled, select:disabled {
      background: var(--surface-subtle);
      color: var(--ink-muted);
      cursor: not-allowed;
    }
    .mono-input { font-family: var(--mono) !important; font-size: 12.5px !important; }
    .prefix-group {
      display: flex;
      align-items: center;
      height: 36px;
      border: 1px solid var(--line-strong);
      border-radius: 6px;
      background: var(--surface);
      overflow: hidden;
      transition: border-color 0.12s, box-shadow 0.12s;
    }
    .prefix-group:focus-within {
      border-color: var(--ink);
      box-shadow: 0 0 0 3px rgba(24, 24, 27, 0.08);
    }
    .prefix-group input {
      border: none;
      box-shadow: none !important;
      height: 100%;
      flex: 1;
      min-width: 0;
      font-family: var(--mono);
      font-size: 13px;
    }
    .prefix-suffix {
      padding: 0 10px;
      height: 100%;
      display: flex;
      align-items: center;
      background: var(--surface-subtle);
      border-left: 1px solid var(--line);
      font-family: var(--mono);
      font-size: 12.5px;
      color: var(--ink-muted);
      white-space: nowrap;
    }
    .check-row {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-size: 13px;
      color: var(--ink-secondary);
      cursor: pointer;
      user-select: none;
      height: 36px;
      margin: 0;
    }
    .check-row input { width: 15px; height: 15px; accent-color: var(--ink); }
    .form-footer {
      display: flex;
      align-items: center;
      gap: 10px;
      padding-top: 4px;
    }

    /* Tables */
    .table-wrap { overflow-x: auto; }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    th {
      text-align: left;
      padding: 10px 18px;
      font-size: 11.5px;
      font-weight: 500;
      color: var(--ink-muted);
      background: var(--surface-subtle);
      border-bottom: 1px solid var(--line);
      white-space: nowrap;
    }
    td {
      padding: 12px 18px;
      border-bottom: 1px solid #f4f4f5;
      vertical-align: middle;
    }
    tbody tr:last-child td { border-bottom: none; }
    tbody tr:hover td { background: #fcfcfb; }
    .mono { font-family: var(--mono); font-size: 12.5px; word-break: break-word; }
    td .mono-nowrap { white-space: nowrap; }
    .sub-muted { font-size: 12px; color: var(--ink-muted); margin-top: 2px; }
    .empty-row {
      text-align: center;
      color: var(--ink-muted);
      padding: 36px 18px !important;
      font-size: 13px;
    }

    /* Mobile responsive table -> card list */
    @media (max-width: 680px) {
      .container { padding: 18px 14px 48px; }
      .topbar-inner { padding: 0 14px; height: 56px; }
      .brand-title { font-size: 14px; }
      .user-handle { max-width: 110px; overflow: hidden; text-overflow: ellipsis; }
      .role-tag { display: none; }
      .panel-head { padding: 12px 14px; }
      .panel-body { padding: 14px; }
      .form-footer { flex-direction: column; align-items: stretch; }
      .form-footer .btn { width: 100%; }
      .checkin-bar { padding: 14px; gap: 12px; }
      .checkin-actions { width: 100%; }
      .checkin-actions .btn { flex: 1; }
      .progress-track { max-width: none; }

      .table-wrap { overflow-x: visible; }
      table, thead, tbody, tr, td { display: block; width: 100%; }
      thead { display: none; }
      tbody tr {
        padding: 14px;
        border-bottom: 1px solid var(--line);
      }
      tbody tr:last-child { border-bottom: none; }
      tbody tr:hover td { background: transparent; }
      td {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        padding: 5px 0;
        border-bottom: none;
        text-align: right;
      }
      td::before {
        content: attr(data-label);
        font-size: 12px;
        color: var(--ink-muted);
        font-weight: 500;
        flex-shrink: 0;
        text-align: left;
      }
      td.cell-primary {
        display: block;
        text-align: left;
        padding-top: 0;
        padding-bottom: 8px;
        margin-bottom: 6px;
        border-bottom: 1px dashed var(--line);
      }
      td.cell-primary::before { display: none; }
      td.cell-primary .mono { word-break: break-all; font-size: 13.5px; }
      td.cell-actions {
        display: block;
        padding-top: 10px;
        padding-bottom: 0;
        margin-top: 4px;
      }
      td.cell-actions::before { display: none; }
      td.cell-actions .actions {
        justify-content: flex-start;
        gap: 8px;
      }
      td.cell-actions .actions .btn { flex: 1; min-width: 0; height: 32px; }
      td.empty-row {
        display: block;
        text-align: center;
      }
      td.empty-row::before { display: none; }
      td .mono-nowrap { white-space: normal; word-break: break-all; }
      footer { flex-direction: column; align-items: flex-start; gap: 6px; }
    }

    /* Status Indicator (Dot + Text) */
    .status {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12.5px;
      font-weight: 500;
      white-space: nowrap;
    }
    .status::before {
      content: "";
      width: 6px;
      height: 6px;
      border-radius: 50%;
    }
    .status-active { color: var(--ok); }
    .status-active::before { background: var(--ok); }
    .status-pending { color: var(--warn); }
    .status-pending::before { background: var(--warn); }
    .status-rejected { color: var(--err); }
    .status-rejected::before { background: var(--err); }

    .type-tag {
      font-family: var(--mono);
      font-size: 11px;
      font-weight: 600;
      color: var(--ink-secondary);
      border: 1px solid var(--line);
      background: var(--surface-subtle);
      padding: 2px 7px;
      border-radius: 5px;
      display: inline-block;
      letter-spacing: 0.02em;
    }
    .type-A { color: #1d4ed8; background: #eff6ff; border-color: #dbeafe; }
    .type-AAAA { color: #4338ca; background: #eef2ff; border-color: #e0e7ff; }
    .type-CNAME { color: #c2410c; background: #fff7ed; border-color: #ffedd5; }
    .type-TXT { color: #3f3f46; background: #f4f4f5; border-color: #e4e4e7; }
    .actions {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    /* Toast */
    .toast {
      position: fixed;
      right: 20px;
      bottom: 20px;
      background: var(--ink);
      color: #fff;
      font-size: 13px;
      padding: 10px 14px;
      border-radius: 6px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.14);
      opacity: 0;
      transform: translateY(8px);
      pointer-events: none;
      transition: opacity 0.18s, transform 0.18s;
      z-index: 50;
      max-width: 340px;
    }
    .toast.show { opacity: 1; transform: translateY(0); }
    .toast.err { background: var(--err); }

    .hidden { display: none !important; }
    .loading {
      padding: 72px 0;
      text-align: center;
      color: var(--ink-muted);
      font-size: 13px;
    }
    footer {
      margin-top: auto;
      padding-top: 20px;
      border-top: 1px solid rgba(228, 228, 231, 0.85);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      font-size: 12px;
      color: var(--ink-muted);
    }
    footer span.mono { font-size: 11.5px; }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a class="brand" href="/">
        <span class="brand-mark" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 64 64" fill="none">
            <rect width="64" height="64" rx="14" fill="#18181b"/>
            <circle cx="32" cy="32" r="18" stroke="#fafafa" stroke-width="3.2"/>
            <path d="M14 32h36" stroke="#fafafa" stroke-width="3.2" stroke-linecap="round"/>
            <path d="M32 14c5.5 5.2 8.5 11.4 8.5 18s-3 12.8-8.5 18c-5.5-5.2-8.5-11.4-8.5-18s3-12.8 8.5-18z" stroke="#fafafa" stroke-width="3.2"/>
            <circle cx="48" cy="16" r="6" fill="#f38020" stroke="#18181b" stroke-width="2.5"/>
          </svg>
        </span>
        <span class="brand-title" id="siteName">${safeSiteName}</span>
        <span class="brand-sep">/</span>
        <span class="brand-domain">*.${safeDomain}</span>
      </a>

      <div class="user-bar hidden" id="userBar">
        <div class="user-meta">
          <img id="userAvatar" class="avatar" src="" alt="" />
          <span class="user-handle" id="userName"></span>
        </div>
        <button class="btn btn-ghost btn-sm" id="logoutBtn" type="button">退出登录</button>
      </div>
    </div>
  </header>

  <main class="container">
    <div id="globalAlert" class="alert"></div>

    <div id="loadingView" class="loading">正在加载页面...</div>

    <!-- Login View -->
    <section id="loginView" class="hidden">
      <div class="hero">
        <div>
          <div class="eyebrow">
            <span class="eyebrow-dot"></span>
            <span>*.${safeDomain} · DNS 自助分发</span>
          </div>
          <h1>为你的项目领一个<br />简洁的二级域名</h1>
          <p class="hero-desc">
            解析记录直接托管于 Cloudflare DNS。支持 A、AAAA、CNAME 与 TXT 记录，可使用站点已启用的第三方账号快速登录。
          </p>
          <div class="login-card">
            <div class="login-actions">
              <div class="login-providers" id="loginProviders"></div>
              <span class="login-note">仅读取公开账号信息 · 安全 OAuth 授权</span>
            </div>
          </div>
          <div class="hero-specs">
            <div>
              <div class="spec-label">免费额度</div>
              <div class="spec-value">默认 1 个 / 签到扩容</div>
            </div>
            <div>
              <div class="spec-label">支持记录</div>
              <div class="spec-value">A / AAAA / CNAME / TXT</div>
            </div>
            <div>
              <div class="spec-label">生效方式</div>
              <div class="spec-value">合规前缀即时生效</div>
            </div>
          </div>
        </div>

        <div class="preview-panel" aria-label="解析示例">
          <div class="preview-head">
            <span class="win-dots" aria-hidden="true"><i></i><i></i><i></i></span>
            <span>${safeDomain}</span>
          </div>
          <div class="preview-body">
            <div class="preview-row">
              <span class="preview-host">blog.${safeDomain}</span>
              <span><span class="type-tag type-CNAME">CNAME</span></span>
              <span class="preview-val">example.pages.dev</span>
            </div>
            <div class="preview-row">
              <span class="preview-host">home.${safeDomain}</span>
              <span><span class="type-tag type-A">A</span></span>
              <span class="preview-val">203.0.113.10</span>
            </div>
            <div class="preview-row">
              <span class="preview-host">ipv6.${safeDomain}</span>
              <span><span class="type-tag type-AAAA">AAAA</span></span>
              <span class="preview-val">2001:db8::1</span>
            </div>
            <div class="preview-row">
              <span class="preview-host">verify.${safeDomain}</span>
              <span><span class="type-tag type-TXT">TXT</span></span>
              <span class="preview-val">v=verify-token</span>
            </div>
          </div>
          <div class="preview-foot">
            <span>示例记录，仅供参考</span>
            <span class="status status-active">正常分发中</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Authenticated App View -->
    <section id="appView" class="hidden">
      <div class="stats">
        <div class="stat">
          <div class="stat-label">主域名</div>
          <div class="stat-value mono">${safeDomain}</div>
        </div>
        <div class="stat">
          <div class="stat-label">当前配额</div>
          <div class="stat-value" id="statQuota">-</div>
        </div>
        <div class="stat">
          <div class="stat-label">生效方式</div>
          <div class="stat-value" id="statMode">-</div>
        </div>
      </div>

      <div class="checkin-bar" id="checkinBar">
        <div class="checkin-info">
          <div class="checkin-title">
            <span id="checkinHeading">每日签到 · 累计满 15 天自动 +1 额度</span>
            <span class="mono" id="checkinMeta">0 / 15 天</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" id="checkinProgressFill" style="width:0%;"></div>
          </div>
        </div>
        <div class="checkin-actions">
          <button class="btn btn-primary btn-sm" id="checkinBtn" type="button">今日签到</button>
          <button class="btn btn-sm" id="toggleQuotaReqBtn" type="button">申请额外额度</button>
        </div>
        <div class="inline-drawer hidden" id="quotaReqDrawer">
          <form id="quotaReqForm" class="form-grid">
            <div class="col-8">
              <label for="quotaReqReason">申请理由（简述项目用途）</label>
              <input id="quotaReqReason" type="text" placeholder="例如：部署另一个开源项目演示站" maxlength="300" required />
            </div>
            <div class="col-4" style="display:flex;align-items:flex-end;gap:8px;">
              <button class="btn btn-primary" id="submitQuotaReqBtn" type="submit">提交申请 (+1)</button>
              <button class="btn btn-ghost" id="closeQuotaReqBtn" type="button">收起</button>
            </div>
          </form>
          <div id="myQuotaReqList" class="sub-muted" style="margin-top:10px;"></div>
        </div>
      </div>

      <div class="tabs">
        <button class="tab active" data-tab="mine" type="button">我的域名</button>
        <button class="tab hidden" data-tab="adminSubs" id="tabAdminSubs" type="button">域名管理</button>
        <button class="tab hidden" data-tab="adminQuota" id="tabAdminQuota" type="button">额度申请</button>
        <button class="tab hidden" data-tab="adminUsers" id="tabAdminUsers" type="button">用户管理</button>
      </div>

      <!-- Tab: Mine -->
      <div id="panelMine">
        <div class="panel">
          <div class="panel-head">
            <h2 id="formTitle">申请新二级域名</h2>
            <span class="panel-note" id="approvalTip"></span>
          </div>
          <div class="panel-body">
            <form id="subdomainForm">
              <input type="hidden" id="editId" value="" />
              <div class="form-grid">
                <div class="col-5">
                  <label for="prefixInput">子域名前缀</label>
                  <div class="prefix-group">
                    <input id="prefixInput" type="text" placeholder="myblog" maxlength="63" autocomplete="off" required />
                    <span class="prefix-suffix" id="suffixLabel">.${safeDomain}</span>
                  </div>
                </div>
                <div class="col-3">
                  <label for="typeSelect">记录类型</label>
                  <select id="typeSelect">
                    <option value="A">A (IPv4)</option>
                    <option value="AAAA">AAAA (IPv6)</option>
                    <option value="CNAME">CNAME (域名)</option>
                    <option value="TXT">TXT (文本)</option>
                  </select>
                </div>
                <div class="col-4">
                  <label for="valueInput">记录值</label>
                  <input id="valueInput" class="mono-input" type="text" placeholder="203.0.113.10" maxlength="500" autocomplete="off" required />
                </div>
                <div class="col-8">
                  <label for="remarkInput">用途备注（可选）</label>
                  <input id="remarkInput" type="text" placeholder="例如：个人博客、演示站点" maxlength="200" />
                </div>
                <div class="col-4" style="display:flex;align-items:flex-end;">
                  <label class="check-row">
                    <input id="proxiedInput" type="checkbox" />
                    <span>开启 Cloudflare 代理</span>
                  </label>
                </div>
                <div class="col-12 form-footer">
                  <button class="btn btn-primary" id="submitBtn" type="submit">提交申请</button>
                  <button class="btn hidden" id="cancelEditBtn" type="button">取消编辑</button>
                </div>
              </div>
            </form>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <h2>解析记录</h2>
            <button class="btn btn-sm" id="refreshMineBtn" type="button">刷新</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>域名</th>
                  <th>类型</th>
                  <th>记录值</th>
                  <th>代理</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody id="mineTableBody">
                <tr><td colspan="6" class="empty-row">暂无记录</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Tab: Admin Subdomains -->
      <div id="panelAdminSubs" class="hidden">
        <div class="panel">
          <div class="panel-head">
            <h2>域名审核与管理</h2>
            <div style="display:flex;gap:8px;align-items:center;">
              <select id="adminStatusFilter" style="width:auto;height:28px;font-size:12px;padding:0 8px;">
                <option value="" selected>全部状态</option>
                <option value="pending">待审核</option>
                <option value="active">已生效</option>
                <option value="rejected">已驳回</option>
              </select>
              <button class="btn btn-sm" id="refreshAdminSubsBtn" type="button">刷新</button>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>域名</th>
                  <th>申请人</th>
                  <th>解析目标</th>
                  <th>备注</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody id="adminSubsTableBody">
                <tr><td colspan="6" class="empty-row">暂无记录</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Tab: Admin Quota Requests -->
      <div id="panelAdminQuota" class="hidden">
        <div class="panel">
          <div class="panel-head">
            <h2>额外额度申请</h2>
            <button class="btn btn-sm" id="refreshAdminQuotaBtn" type="button">刷新</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>申请人</th>
                  <th>申请数量</th>
                  <th>理由</th>
                  <th>签到 / 已赠</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody id="adminQuotaTableBody">
                <tr><td colspan="6" class="empty-row">暂无申请</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Tab: Admin Users -->
      <div id="panelAdminUsers" class="hidden">
        <div class="panel">
          <div class="panel-head">
            <h2>用户与配额</h2>
            <button class="btn btn-sm" id="refreshAdminUsersBtn" type="button">刷新</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>账号</th>
                  <th>已用 / 配额</th>
                  <th>签到</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody id="adminUsersTableBody">
                <tr><td colspan="5" class="empty-row">暂无数据</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>

    <footer>
      <span>禁止用于钓鱼、诈骗或违法用途，违规记录将被清理。</span>
      <span class="mono">DNS via Cloudflare</span>
    </footer>
  </main>

  <div id="toast" class="toast" role="status" aria-live="polite"></div>

  <script>
    const state = {
      config: { root_domain: "${safeDomain}", require_approval: false, default_max_domains: 1, checkin_target: 15, providers: [] },
      user: null,
      mySubdomains: [],
      myQuotaRequests: [],
      adminSubdomains: [],
      adminQuotaRequests: [],
      adminUsers: [],
      toastTimer: null
    };

    const PROVIDER_META = {
      gitee: {
        label: "使用 Gitee 登录",
        cls: "btn-gitee",
        icon: '<svg width="16" height="16" viewBox="0 0 1024 1024" fill="currentColor" aria-hidden="true"><path d="M512 1024C229.222 1024 0 794.778 0 512S229.222 0 512 0s512 229.222 512 512-229.222 512-512 512z m259.149-568.883h-290.74a25.293 25.293 0 0 0-25.292 25.293l-0.026 63.206c0 13.952 11.315 25.293 25.267 25.293h177.024c13.978 0 25.293 11.315 25.293 25.267v12.646a75.853 75.853 0 0 1-75.853 75.853h-240.23a25.293 25.293 0 0 1-25.267-25.293V417.203a75.853 75.853 0 0 1 75.827-75.853h353.946a25.293 25.293 0 0 0 25.267-25.292l0.077-63.207a25.293 25.293 0 0 0-25.268-25.293H417.152a189.62 189.62 0 0 0-189.62 189.645V771.15c0 13.977 11.316 25.293 25.294 25.293h372.94a170.65 170.65 0 0 0 170.65-170.65V480.384a25.293 25.293 0 0 0-25.293-25.267z"></path></svg>'
      },
      github: {
        label: "使用 GitHub 登录",
        cls: "btn-github",
        icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55 0-.27-.01-1.17-.02-2.12-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.23-1.28-5.23-5.68 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.05 11.05 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.12 3.05.74.8 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.25 5.67.41.35.78 1.05.78 2.12 0 1.53-.01 2.76-.01 3.14 0 .31.21.67.8.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"></path></svg>'
      },
      discord: {
        label: "使用 Discord 登录",
        cls: "btn-discord",
        icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.32 4.37a19.79 19.79 0 0 0-4.88-1.52.07.07 0 0 0-.08.04c-.21.37-.44.86-.61 1.25a18.27 18.27 0 0 0-5.49 0 12.64 12.64 0 0 0-.62-1.25.08.08 0 0 0-.08-.04A19.74 19.74 0 0 0 3.68 4.37a.07.07 0 0 0-.03.03C.53 9.05-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 5.99 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.23-2a.08.08 0 0 0-.04-.11 13.11 13.11 0 0 1-1.87-.9.08.08 0 0 1-.01-.13c.13-.09.25-.19.37-.29a.07.07 0 0 1 .08-.01c3.93 1.79 8.18 1.79 12.06 0a.07.07 0 0 1 .08.01c.12.1.25.2.37.29a.08.08 0 0 1-.01.13c-.6.35-1.22.65-1.87.9a.08.08 0 0 0-.04.11c.36.7.77 1.37 1.22 2a.08.08 0 0 0 .08.03 19.84 19.84 0 0 0 6-3.03.08.08 0 0 0 .03-.06c.5-5.18-.84-9.68-3.55-13.66a.06.06 0 0 0-.03-.03ZM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.96 2.42-2.16 2.42Zm7.98 0c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Z"></path></svg>'
      }
    };

    function renderLoginProviders() {
      const box = $("loginProviders");
      const list = (state.config.providers || []).filter((p) => PROVIDER_META[p]);
      if (!list.length) {
        box.innerHTML = '<div class="sub-muted" style="color:var(--err);">站点尚未配置任何登录方式，请联系管理员。</div>';
        return;
      }
      box.innerHTML = list.map((p) => {
        const m = PROVIDER_META[p];
        return '<a class="btn btn-provider ' + m.cls + '" href="/auth/' + p + '">' + m.icon + '<span>' + m.label + '</span></a>';
      }).join("");
    }

    const $ = (id) => document.getElementById(id);

    function esc(str) {
      return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function showToast(msg, type = "ok") {
      const el = $("toast");
      el.textContent = msg;
      el.className = "toast show" + (type === "err" ? " err" : "");
      if (state.toastTimer) clearTimeout(state.toastTimer);
      state.toastTimer = setTimeout(() => { el.className = "toast"; }, 3200);
    }

    function showAlert(msg, type = "err") {
      const el = $("globalAlert");
      el.textContent = msg;
      el.className = "alert show alert-" + type;
    }

    function hideAlert() {
      $("globalAlert").className = "alert";
    }

    async function api(path, options = {}) {
      const res = await fetch(path, {
        headers: { "Content-Type": "application/json", ...(options.headers || {}) },
        ...options
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "请求失败 (" + res.status + ")");
      }
      return data;
    }

    function statusHtml(status) {
      if (status === "active") return '<span class="status status-active">已生效</span>';
      if (status === "rejected") return '<span class="status status-rejected">已驳回</span>';
      return '<span class="status status-pending">待审核</span>';
    }

    function updateValuePlaceholder() {
      const t = $("typeSelect").value;
      const input = $("valueInput");
      const proxied = $("proxiedInput");
      if (t === "A") {
        input.placeholder = "203.0.113.10";
        proxied.disabled = false;
      } else if (t === "AAAA") {
        input.placeholder = "2001:db8::1";
        proxied.disabled = false;
      } else if (t === "CNAME") {
        input.placeholder = "target.example.org";
        proxied.disabled = false;
      } else {
        input.placeholder = "v=verify-token";
        proxied.checked = false;
        proxied.disabled = true;
      }
    }

    function resetForm() {
      $("editId").value = "";
      $("prefixInput").value = "";
      $("prefixInput").disabled = false;
      $("typeSelect").value = "A";
      $("valueInput").value = "";
      $("remarkInput").value = "";
      $("proxiedInput").checked = false;
      $("formTitle").textContent = "申请新二级域名";
      $("submitBtn").textContent = state.config.require_approval && !state.user?.is_admin ? "提交审核" : "立即创建";
      $("cancelEditBtn").classList.add("hidden");
      updateValuePlaceholder();
    }

    function startEdit(row) {
      $("editId").value = String(row.id);
      $("prefixInput").value = row.prefix;
      $("prefixInput").disabled = true;
      $("typeSelect").value = row.record_type;
      $("valueInput").value = row.record_value;
      $("remarkInput").value = row.remark || "";
      $("proxiedInput").checked = Boolean(row.proxied);
      $("formTitle").textContent = "编辑解析 · " + row.prefix + "." + state.config.root_domain;
      $("submitBtn").textContent = state.config.require_approval && !state.user?.is_admin ? "保存并重审" : "保存并同步";
      $("cancelEditBtn").classList.remove("hidden");
      updateValuePlaceholder();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function renderMine() {
      const tbody = $("mineTableBody");
      if (!state.mySubdomains.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="empty-row">还没有解析记录，在上方表单提交即可申请。</td></tr>';
        return;
      }
      tbody.innerHTML = state.mySubdomains.map((r) => {
        const full = esc(r.prefix + "." + state.config.root_domain);
        const reason = r.status === "rejected" && r.reject_reason
          ? '<div class="sub-muted" style="color:var(--err);">驳回原因：' + esc(r.reject_reason) + '</div>'
          : (r.remark ? '<div class="sub-muted">' + esc(r.remark) + '</div>' : "");
        return '<tr>'
          + '<td class="cell-primary" data-label="域名"><div class="mono mono-nowrap" style="font-weight:600;">' + full + '</div>' + reason + '</td>'
          + '<td data-label="类型"><span class="type-tag type-' + esc(r.record_type) + '">' + esc(r.record_type) + '</span></td>'
          + '<td data-label="记录值"><span class="mono mono-nowrap">' + esc(r.record_value) + '</span></td>'
          + '<td data-label="代理" style="color:var(--ink-muted);white-space:nowrap;">' + (r.record_type === "TXT" ? "—" : (r.proxied ? "已开启" : "仅 DNS")) + '</td>'
          + '<td data-label="状态">' + statusHtml(r.status) + '</td>'
          + '<td class="cell-actions" data-label="操作"><div class="actions">'
          + '<button class="btn btn-sm" data-copy="' + full + '" type="button">复制</button>'
          + '<button class="btn btn-sm" data-edit="' + r.id + '" type="button">编辑</button>'
          + '<button class="btn btn-sm btn-danger-outline" data-del="' + r.id + '" type="button">删除</button>'
          + '</div></td>'
          + '</tr>';
      }).join("");
    }

    function renderAdminSubs() {
      const tbody = $("adminSubsTableBody");
      if (!state.adminSubdomains.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="empty-row">当前筛选条件下没有记录。</td></tr>';
        return;
      }
      tbody.innerHTML = state.adminSubdomains.map((r) => {
        const full = esc(r.prefix + "." + state.config.root_domain);
        return '<tr>'
          + '<td class="cell-primary" data-label="域名"><div class="mono mono-nowrap" style="font-weight:600;">' + full + '</div><div class="sub-muted">' + esc(r.user_name || r.gitee_login) + ' (@' + esc(r.gitee_login) + ')<span class="provider-tag">' + esc(r.provider || "gitee") + '</span></div></td>'
          + '<td data-label="申请人" style="white-space:nowrap;">' + esc(r.user_name || r.gitee_login) + '</td>'
          + '<td data-label="解析目标"><span class="type-tag type-' + esc(r.record_type) + '">' + esc(r.record_type) + '</span> <span class="mono mono-nowrap">' + esc(r.record_value) + '</span>' + (r.proxied ? ' <span class="sub-muted">(代理)</span>' : '') + '</td>'
          + '<td data-label="备注" style="color:var(--ink-secondary);">' + esc(r.remark || "—") + '</td>'
          + '<td data-label="状态">' + statusHtml(r.status) + '</td>'
          + '<td class="cell-actions" data-label="操作"><div class="actions">'
          + (r.status !== "active" ? '<button class="btn btn-sm btn-ok-outline" data-approve="' + r.id + '" type="button">通过</button>' : '')
          + (r.status !== "rejected" ? '<button class="btn btn-sm btn-danger-outline" data-reject="' + r.id + '" type="button">驳回</button>' : '')
          + '<button class="btn btn-sm btn-danger-outline" data-admin-del="' + r.id + '" type="button">删除</button>'
          + '</div></td>'
          + '</tr>';
      }).join("");
    }

    function renderMyQuotaRequests() {
      const box = $("myQuotaReqList");
      if (!state.myQuotaRequests.length) {
        box.textContent = "暂无历史额度申请记录。";
        return;
      }
      box.innerHTML = state.myQuotaRequests.slice(0, 3).map((q) => {
        const label = q.status === "approved" ? "已批准" : q.status === "rejected" ? "已驳回" : "待审核";
        const note = q.admin_note ? " · " + esc(q.admin_note) : "";
        return "<div>· +" + q.amount + " 个（" + label + "）：" + esc(q.reason) + note + "</div>";
      }).join("");
    }

    function renderAdminQuota() {
      const tbody = $("adminQuotaTableBody");
      if (!state.adminQuotaRequests.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="empty-row">暂无额度申请。</td></tr>';
        return;
      }
      tbody.innerHTML = state.adminQuotaRequests.map((q) => {
        const st = q.status === "approved"
          ? '<span class="status status-active">已批准</span>'
          : q.status === "rejected"
            ? '<span class="status status-rejected">已驳回</span>'
            : '<span class="status status-pending">待审核</span>';
        return '<tr>'
          + '<td class="cell-primary" data-label="申请人"><div style="font-weight:600;">' + esc(q.user_name || q.gitee_login) + '<span class="provider-tag">' + esc(q.provider || "gitee") + '</span></div><div class="sub-muted mono">@' + esc(q.gitee_login) + '</div></td>'
          + '<td data-label="申请数量" class="mono">+' + q.amount + '</td>'
          + '<td data-label="理由" style="color:var(--ink-secondary);">' + esc(q.reason) + (q.admin_note ? '<div class="sub-muted">备注：' + esc(q.admin_note) + '</div>' : '') + '</td>'
          + '<td data-label="签到 / 已赠" class="mono">' + (q.checkin_days || 0) + ' 天 / +' + (q.bonus_domains || 0) + '</td>'
          + '<td data-label="状态">' + st + '</td>'
          + '<td class="cell-actions" data-label="操作"><div class="actions">'
          + (q.status === "pending"
              ? '<button class="btn btn-sm btn-ok-outline" data-q-approve="' + q.id + '" type="button">批准</button>'
                + '<button class="btn btn-sm btn-danger-outline" data-q-reject="' + q.id + '" type="button">驳回</button>'
              : '<span class="sub-muted">已处理</span>')
          + '</div></td>'
          + '</tr>';
      }).join("");
    }

    function renderAdminUsers() {
      const tbody = $("adminUsersTableBody");
      if (!state.adminUsers.length) {
        tbody.innerHTML = '<tr><td colspan="5" class="empty-row">暂无用户。</td></tr>';
        return;
      }
      tbody.innerHTML = state.adminUsers.map((u) => {
        const autoTotal = state.config.default_max_domains + (u.bonus_domains || 0);
        const quotaText = u.max_domains === null ? autoTotal + " (含赠" + (u.bonus_domains || 0) + ")" : u.max_domains + " (手调)";
        return '<tr>'
          + '<td class="cell-primary" data-label="Gitee 账号"><div style="font-weight:600;">' + esc(u.name || u.gitee_login) + '<span class="provider-tag">' + esc(u.provider || "gitee") + '</span></div><div class="sub-muted mono">@' + esc(u.gitee_login) + '</div></td>'
          + '<td data-label="已用 / 配额" class="mono">' + u.used_count + ' / ' + esc(quotaText) + '</td>'
          + '<td data-label="签到" class="mono">' + (u.checkin_days || 0) + ' 天</td>'
          + '<td data-label="状态">' + (u.is_banned ? '<span class="status status-rejected">已封禁</span>' : '<span class="status status-active">正常</span>') + '</td>'
          + '<td class="cell-actions" data-label="操作"><div class="actions">'
          + '<button class="btn btn-sm" data-quota="' + u.id + '" data-cur="' + esc(u.max_domains ?? "") + '" type="button">改配额</button>'
          + '<button class="btn btn-sm ' + (u.is_banned ? 'btn-ok-outline' : 'btn-danger-outline') + '" data-ban="' + u.id + '" type="button">' + (u.is_banned ? '解封' : '封禁') + '</button>'
          + '</div></td>'
          + '</tr>';
      }).join("");
    }

    async function loadMine() {
      const data = await api("/api/subdomains");
      state.mySubdomains = data.subdomains || [];
      renderMine();
    }

    async function loadMe() {
      const data = await api("/api/me");
      state.config = data.config;
      $("siteName").textContent = state.config.site_name;
      $("suffixLabel").textContent = "." + state.config.root_domain;

      $("loadingView").classList.add("hidden");

      if (!data.authenticated) {
        state.user = null;
        $("userBar").classList.add("hidden");
        $("appView").classList.add("hidden");
        $("loginView").classList.remove("hidden");
        renderLoginProviders();
        return;
      }

      state.user = data.user;
      $("loginView").classList.add("hidden");
      $("userBar").classList.remove("hidden");
      $("appView").classList.remove("hidden");

      $("userAvatar").src = state.user.avatar_url || "";
      $("userAvatar").style.display = state.user.avatar_url ? "block" : "none";
      $("userName").innerHTML = esc(state.user.name || state.user.gitee_login)
        + (state.user.is_admin ? '<span class="role-tag">管理员</span>' : '');

      $("statQuota").textContent = state.user.is_admin
        ? state.user.used_count + " / 不限"
        : state.user.used_count + " / " + state.user.quota;
      $("statMode").textContent = state.config.require_approval && !state.user.is_admin
        ? "人工审核"
        : "即时生效";

      const target = state.user.checkin_target || 15;
      const prog = state.user.checkin_progress || 0;
      const totalDays = state.user.checkin_days || 0;
      $("checkinHeading").textContent = "每日签到 · 累计满 " + target + " 天自动 +1 额度";
      $("checkinMeta").textContent = "累计 " + totalDays + " 天 · 本轮 " + prog + " / " + target + " 天";
      $("checkinProgressFill").style.width = Math.min(100, Math.round((prog / target) * 100)) + "%";
      $("checkinBtn").disabled = Boolean(state.user.checked_in_today);
      $("checkinBtn").textContent = state.user.checked_in_today ? "今日已签到" : "今日签到";

      $("approvalTip").textContent = state.config.require_approval && !state.user.is_admin
        ? "提交后需管理员审核通过才会写入 DNS"
        : "合规前缀提交后即时生效，敏感/保留前缀自动拦截";

      if (state.user.is_admin) {
        $("tabAdminSubs").classList.remove("hidden");
        $("tabAdminQuota").classList.remove("hidden");
        $("tabAdminUsers").classList.remove("hidden");
      } else {
        $("tabAdminSubs").classList.add("hidden");
        $("tabAdminQuota").classList.add("hidden");
        $("tabAdminUsers").classList.add("hidden");
      }

      resetForm();
      await loadMine();
      api("/api/quota-requests").then((res) => {
        state.myQuotaRequests = res.requests || [];
        renderMyQuotaRequests();
      }).catch(() => {});
    }

    async function loadAdminSubs() {
      const status = $("adminStatusFilter").value;
      const url = status ? "/api/admin/subdomains?status=" + encodeURIComponent(status) : "/api/admin/subdomains";
      const data = await api(url);
      state.adminSubdomains = data.subdomains || [];
      renderAdminSubs();
    }

    async function loadAdminQuota() {
      const data = await api("/api/admin/quota-requests");
      state.adminQuotaRequests = data.requests || [];
      renderAdminQuota();
    }

    async function loadAdminUsers() {
      const data = await api("/api/admin/users");
      state.adminUsers = data.users || [];
      renderAdminUsers();
    }

    function switchTab(name) {
      document.querySelectorAll(".tab").forEach((b) => {
        b.classList.toggle("active", b.dataset.tab === name);
      });
      $("panelMine").classList.toggle("hidden", name !== "mine");
      $("panelAdminSubs").classList.toggle("hidden", name !== "adminSubs");
      $("panelAdminQuota").classList.toggle("hidden", name !== "adminQuota");
      $("panelAdminUsers").classList.toggle("hidden", name !== "adminUsers");

      if (name === "adminSubs") loadAdminSubs().catch((e) => showToast(e.message, "err"));
      if (name === "adminQuota") loadAdminQuota().catch((e) => showToast(e.message, "err"));
      if (name === "adminUsers") loadAdminUsers().catch((e) => showToast(e.message, "err"));
    }

    document.querySelectorAll(".tab").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    $("typeSelect").addEventListener("change", updateValuePlaceholder);
    $("cancelEditBtn").addEventListener("click", resetForm);
    $("refreshMineBtn").addEventListener("click", () => loadMe().catch((e) => showToast(e.message, "err")));
    $("refreshAdminSubsBtn").addEventListener("click", () => loadAdminSubs().catch((e) => showToast(e.message, "err")));
    $("adminStatusFilter").addEventListener("change", () => loadAdminSubs().catch((e) => showToast(e.message, "err")));
    $("refreshAdminQuotaBtn").addEventListener("click", () => loadAdminQuota().catch((e) => showToast(e.message, "err")));
    $("refreshAdminUsersBtn").addEventListener("click", () => loadAdminUsers().catch((e) => showToast(e.message, "err")));

    $("checkinBtn").addEventListener("click", async () => {
      const btn = $("checkinBtn");
      btn.disabled = true;
      try {
        const res = await api("/api/checkin", { method: "POST" });
        showToast(res.earned_bonus ? "签到成功！累计满 " + res.checkin_target + " 天，已自动 +1 额度" : "签到成功（累计 " + res.checkin_days + " 天）");
        await loadMe();
      } catch (err) {
        showToast(err.message, "err");
        btn.disabled = false;
      }
    });

    $("toggleQuotaReqBtn").addEventListener("click", () => {
      $("quotaReqDrawer").classList.toggle("hidden");
    });
    $("closeQuotaReqBtn").addEventListener("click", () => {
      $("quotaReqDrawer").classList.add("hidden");
    });
    $("quotaReqForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = $("submitQuotaReqBtn");
      btn.disabled = true;
      try {
        await api("/api/quota-requests", {
          method: "POST",
          body: JSON.stringify({ amount: 1, reason: $("quotaReqReason").value.trim() })
        });
        $("quotaReqReason").value = "";
        showToast("已提交额外额度申请，请等待管理员审核");
        const res = await api("/api/quota-requests");
        state.myQuotaRequests = res.requests || [];
        renderMyQuotaRequests();
      } catch (err) {
        showToast(err.message, "err");
      } finally {
        btn.disabled = false;
      }
    });

    $("adminQuotaTableBody").addEventListener("click", async (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      try {
        if (btn.dataset.qApprove) {
          await api("/api/admin/quota-requests/" + btn.dataset.qApprove + "/approve", { method: "POST", body: JSON.stringify({}) });
          showToast("已批准并为用户 +1 额度");
          await loadAdminQuota();
          return;
        }
        if (btn.dataset.qReject) {
          const note = prompt("驳回备注（可选）：", "暂不满足增额条件");
          if (note === null) return;
          await api("/api/admin/quota-requests/" + btn.dataset.qReject + "/reject", {
            method: "POST",
            body: JSON.stringify({ admin_note: note })
          });
          showToast("已驳回该申请");
          await loadAdminQuota();
        }
      } catch (err) {
        showToast(err.message, "err");
      }
    });

    $("logoutBtn").addEventListener("click", async () => {
      await api("/api/logout", { method: "POST" }).catch(() => {});
      location.href = "/";
    });

    $("subdomainForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      hideAlert();
      const editId = $("editId").value;
      const payload = {
        prefix: $("prefixInput").value.trim().toLowerCase(),
        record_type: $("typeSelect").value,
        record_value: $("valueInput").value.trim(),
        proxied: $("proxiedInput").checked,
        remark: $("remarkInput").value.trim()
      };

      const btn = $("submitBtn");
      btn.disabled = true;
      try {
        if (editId) {
          await api("/api/subdomains/" + editId, {
            method: "PUT",
            body: JSON.stringify(payload)
          });
          showToast("已保存更改");
        } else {
          await api("/api/subdomains", {
            method: "POST",
            body: JSON.stringify(payload)
          });
          showToast(state.config.require_approval && !state.user?.is_admin ? "已提交，等待管理员审核" : "二级域名已创建并同步");
        }
        await loadMe();
      } catch (err) {
        showToast(err.message, "err");
      } finally {
        btn.disabled = false;
      }
    });

    $("mineTableBody").addEventListener("click", async (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      if (btn.dataset.copy) {
        await navigator.clipboard?.writeText(btn.dataset.copy).catch(() => {});
        showToast("已复制 " + btn.dataset.copy);
        return;
      }
      if (btn.dataset.edit) {
        const row = state.mySubdomains.find((r) => String(r.id) === btn.dataset.edit);
        if (row) startEdit(row);
        return;
      }
      if (btn.dataset.del) {
        if (!confirm("确定删除该二级域名及其 DNS 解析吗？此操作不可恢复。")) return;
        try {
          await api("/api/subdomains/" + btn.dataset.del, { method: "DELETE" });
          showToast("已删除");
          await loadMe();
        } catch (err) {
          showToast(err.message, "err");
        }
      }
    });

    $("adminSubsTableBody").addEventListener("click", async (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      try {
        if (btn.dataset.approve) {
          await api("/api/admin/subdomains/" + btn.dataset.approve + "/approve", { method: "POST" });
          showToast("已通过并同步至 Cloudflare");
          await loadAdminSubs();
          return;
        }
        if (btn.dataset.reject) {
          const reason = prompt("驳回原因（可选）：", "不符合规范或用途说明不明确");
          if (reason === null) return;
          await api("/api/admin/subdomains/" + btn.dataset.reject + "/reject", {
            method: "POST",
            body: JSON.stringify({ reason })
          });
          showToast("已驳回");
          await loadAdminSubs();
          return;
        }
        if (btn.dataset.adminDel) {
          if (!confirm("确定强制删除该记录及其 Cloudflare DNS 解析吗？")) return;
          await api("/api/admin/subdomains/" + btn.dataset.adminDel, { method: "DELETE" });
          showToast("已删除");
          await loadAdminSubs();
        }
      } catch (err) {
        showToast(err.message, "err");
      }
    });

    $("adminUsersTableBody").addEventListener("click", async (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      try {
        if (btn.dataset.ban) {
          await api("/api/admin/users/" + btn.dataset.ban + "/ban", { method: "POST" });
          showToast("用户状态已更新");
          await loadAdminUsers();
          return;
        }
        if (btn.dataset.quota) {
          const val = prompt("新的配额数量（留空恢复默认）：", btn.dataset.cur || "");
          if (val === null) return;
          const trimmed = val.trim();
          await api("/api/admin/users/" + btn.dataset.quota + "/quota", {
            method: "POST",
            body: JSON.stringify({ max_domains: trimmed === "" ? null : Number(trimmed) })
          });
          showToast("配额已更新");
          await loadAdminUsers();
        }
      } catch (err) {
        showToast(err.message, "err");
      }
    });

    const params = new URLSearchParams(location.search);
    const authError = params.get("auth_error");
    if (authError) {
      showAlert(authError, "err");
      history.replaceState({}, "", "/");
    }

    loadMe().catch((err) => {
      $("loadingView").classList.add("hidden");
      showAlert(err.message, "err");
    });
  </script>
</body>
</html>`;
}
