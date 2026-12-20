# cf-gitee-subdomain

基于 **Cloudflare Workers + D1 + Gitee OAuth** 的零服务器、大陆直连友好的二级域名自助分发平台。

## 特性

- **免 VPS 全托管**：纯 Cloudflare Workers + D1 边缘架构，零外部 CDN/字体依赖，大陆直连打开即用。
- **Gitee OAuth 登录**：内置 CSRF `state` 防护，Session 令牌仅以 SHA-256 哈希存储于 D1。
- **默认 1 额度 + 合规即生效**：新用户默认 `1` 个免费额度，合规前缀提交后直接同步 Cloudflare DNS（也可切换为全量人工审核模式）。
- **每日签到扩容**：按北京时间（UTC+8）统计，累计签到每满 `15` 天自动 `+1` 额度，带进度条展示。
- **额外额度申请与审核**：用户可填写理由申请 `+1` 额度，管理员后台一键批准或驳回。
- **防滥用与敏感拦截**：
  - 保留前缀精确黑名单（`RESERVED_PREFIXES`）
  - 敏感关键词包含拦截（`SENSITIVE_KEYWORDS`，防仿冒/钓鱼/违规）
  - 封禁用户时自动回收并删除其 Cloudflare 上的活跃 DNS 记录
- **清爽 UI + 移动端适配**：桌面端细线表格、移动端自动切换为卡片列表，内置极简矢量 SVG Favicon。

---

## 一键傻瓜式部署（推荐）

只要本地有 **Node.js 18+**，新部署任意域名只需两行命令：

```bash
npm install
npm run quick-deploy
```

交互式脚本 `scripts/deploy.mjs` 会自动帮你完成：
1. 检查并引导登录 Cloudflare (`wrangler login`)
2. 自动创建（或复用）D1 数据库并初始化 `schema.sql`
3. 自动生成本地 `wrangler.toml`（已加入 `.gitignore`，不会误提交你的个人域名配置）
4. 自动部署 Worker 并绑定自定义域名（如 `dns.example.com`）
5. **自动识别 Zone ID**，并引导写入 `CF_API_TOKEN`、`GITEE_CLIENT_ID`、`GITEE_CLIENT_SECRET`
6. 打印最终访问地址与需要填入 Gitee 的回调地址

---

## 提前准备的两个凭证

### 1. Cloudflare API Token（最小权限）
进入 Cloudflare 控制台 → 右上角头像 → **我的个人资料** → **API 令牌** → **创建令牌** → **编辑区域 DNS**：
- 权限：`区域` → `DNS` → `编辑`
- 区域资源：`特定区域` → 选择你的目标域名
- IP 过滤：保持**允许所有 IP 地址**

### 2. Gitee OAuth 应用
登录 Gitee → **设置** → **第三方应用** → **创建应用**：
- **应用主页**：`https://dns.你的域名`
- **应用回调地址**：`https://dns.你的域名/auth/gitee/callback`
- **权限**：勾选 `user_info`

---

## 手动部署（可选）

```bash
cp wrangler.example.toml wrangler.toml
# 修改 wrangler.toml 中的 ROOT_DOMAIN、routes、ADMIN_GITEE_LOGINS 等字段

npm install
npx wrangler login
npx wrangler d1 create subdomain-db
# 将输出的 database_id 填入 wrangler.toml

npm run db:init:remote
npm run deploy

npx wrangler secret put CF_ZONE_ID
npx wrangler secret put CF_API_TOKEN
npx wrangler secret put GITEE_CLIENT_ID
npx wrangler secret put GITEE_CLIENT_SECRET
```

---

## 目录结构

```text
├── scripts/deploy.mjs          # 一键交互式部署脚本
├── migrations/                 # 已有 D1 数据库增量迁移 SQL
├── src/
│   ├── index.ts                # 路由、Gitee OAuth、签到、额度与管理 API
│   ├── cloudflare.ts           # Cloudflare DNS v4 API 封装
│   ├── validation.ts           # 前缀黑名单、敏感词与记录值校验
│   ├── crypto.ts               # 随机令牌与 SHA-256
│   ├── types.ts                # TypeScript 类型定义
│   └── ui.ts                   # 零外部依赖响应式前端 + SVG Favicon
├── schema.sql                  # D1 完整建表语句
├── wrangler.example.toml       # 公开配置模板（wrangler.toml 已被 gitignore）
└── package.json
```

---

## 开源协议

[MIT License](./LICENSE)
