# cf-subdomain-hub

基于 **Cloudflare Workers + D1** 的零服务器二级域名自助分发平台，支持 **Gitee / GitHub / Discord** 多平台 OAuth 登录（每个平台均为可选，至少启用一个）。

## 特性

- **免 VPS 全托管**：纯 Cloudflare Workers + D1 边缘架构，零外部 CDN/字体依赖，访问飞快。
- **多平台登录（按需开启）**：支持 **Gitee**、**GitHub**、**Discord**，只需设置对应平台的 `CLIENT_ID` / `CLIENT_SECRET` 即可自动显示对应登录按钮（至少配置一个）。
- **默认 1 额度 + 合规即生效**：新用户默认 `1` 个免费额度，合规前缀提交后直接同步 Cloudflare DNS（也可切换为全量人工审核模式）。
- **每日签到扩容**：按北京时间（UTC+8）统计，累计签到每满 `15` 天自动 `+1` 额度，带进度条展示。
- **额外额度申请与审核**：用户可填写理由申请 `+1` 额度，管理员后台一键批准或驳回。
- **防滥用与敏感拦截**：
  - 保留前缀精确黑名单（`RESERVED_PREFIXES`）
  - 敏感关键词包含拦截（`SENSITIVE_KEYWORDS`，防仿冒/钓鱼/违规）
  - 封禁用户时自动回收并删除其 Cloudflare 上的活跃 DNS 记录
- **清爽 UI + 移动端适配**：桌面端细线表格、移动端自动切换为卡片列表，内置极简矢量 SVG Favicon。

---

## 傻瓜式可视化部署（最推荐，零命令行）

只要电脑装有 **Node.js 18+**，下载/解压项目后：

- **Windows**：直接**双击 `deploy.bat`**（自动绕开 PowerShell 执行策略报错！）
- **macOS / Linux**：终端运行 `chmod +x deploy.sh && ./deploy.sh`

脚本会自动安装依赖并在浏览器打开可视化部署向导 `http://127.0.0.1:4321`：
1. **一键登录 Cloudflare**，自动列出你账号下的所有域名供下拉选择（自动识别 Zone ID）
2. **勾选登录方式**（Gitee / GitHub / Discord，至少选 1 个），自动生成并可一键复制回调地址，附带跳转链接
3. **点击「开始部署」**，实时查看日志：自动创建/复用 D1 数据库 → 初始化表结构 → 部署 Worker → 绑定域名 → 上传 Secrets
4. 部署完成后直接点「打开站点」即可使用！

---

## 命令行交互式部署（备选）

```bash
# Windows PowerShell 如遇 npm.ps1 拦截，请改用 npm.cmd
npm install
npm run quick-deploy
```

交互式脚本 `scripts/deploy.mjs` 同样支持上述全部自动步骤。

---

## 各平台 OAuth 回调地址

把下面的 `dns.你的域名` 替换成你自己的面板域名：

| 平台 | 回调地址 | 需要的 Secret |
| :--- | :--- | :--- |
| **Gitee** | `https://dns.你的域名/auth/gitee/callback` | `GITEE_CLIENT_ID`、`GITEE_CLIENT_SECRET` |
| **GitHub** | `https://dns.你的域名/auth/github/callback` | `GITHUB_CLIENT_ID`、`GITHUB_CLIENT_SECRET` |
| **Discord** | `https://dns.你的域名/auth/discord/callback` | `DISCORD_CLIENT_ID`、`DISCORD_CLIENT_SECRET` |

管理员识别字段（在 `wrangler.toml` 的 `[vars]` 中按需填写，不用的留空即可）：
- `ADMIN_GITEE_LOGINS`：Gitee 用户名
- `ADMIN_GITHUB_LOGINS`：GitHub 用户名
- `ADMIN_DISCORD_LOGINS`：Discord 用户名或数字 ID

### Cloudflare API Token（最小权限）
Cloudflare 控制台 → 右上角头像 → **我的个人资料** → **API 令牌** → **创建令牌** → **编辑区域 DNS**：
- 权限：`区域` → `DNS` → `编辑`
- 区域资源：`特定区域` → 选择你的目标域名
- IP 过滤：保持**允许所有 IP 地址**

---

## 已有旧版本数据库升级

如果你之前已经部署了仅支持 Gitee 的版本，拉取最新代码后执行：

```bash
npx wrangler d1 execute <你的数据库名> --remote --file=./migrations/002_multi_oauth.sql
npm run deploy
```

如需新增 GitHub 或 Discord 登录，再运行 `npx wrangler secret put` 添加对应的 `CLIENT_ID` / `CLIENT_SECRET` 即可自动出现在登录页。

---

## 开源协议

[MIT License](./LICENSE)
