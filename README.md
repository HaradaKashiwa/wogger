# Wogger

轻量级、边缘部署的错误采集系统，基于 Cloudflare Workers 生态。

## 结构

```
wogger/
├── server/          # Ingest / Query / Admin Workers + D1 migrations
├── web/             # React Dashboard (@cloudflare/kumo)
├── sdk/             # @wogger/workers SDK
└── packages/types/  # 共享类型
```

## 鉴权

Dashboard / Query / Admin API 使用 **Cloudflare Zero Trust (Access)**：

| 配置 | 行为 |
|------|------|
| 未设置 `ACCESS_TEAM_DOMAIN` + `ACCESS_AUD` | **不设权限**，API 开放（适合本地开发） |
| 已设置 | 校验 `Cf-Access-Jwt-Assertion`，并按 `org_members` 校验组织成员 |

在 `server/.dev.vars` 或 Wrangler secrets 中配置：

```bash
ACCESS_TEAM_DOMAIN=myteam          # 或 myteam.cloudflareaccess.com
ACCESS_AUD=<Access Application AUD tag>
```

生产环境将 Dashboard 与 API 置于 Access 应用之后；Access 会在请求中注入 JWT。

Ingest 仍使用 app 级 DSN secret（`X-Wogger-Auth`），与 Zero Trust 无关。

## 本地开发

```bash
pnpm install

# 应用 D1 迁移（Admin Worker 配置）
cp server/.dev.vars.example server/.dev.vars
pnpm --filter @wogger/server db:migrate:local

# 终端 1: Ingest (8787)
pnpm dev:ingest

# 终端 2: Query (8788)
pnpm dev:query

# 终端 3: Admin (8789)
pnpm dev:admin

# 终端 4: Dashboard (5173)
pnpm dev:dashboard
```

### 首次使用（Onboarding）

访问 Dashboard 根路径 `/`：

- 若尚无组织 → 自动跳转 `/onboarding`，一步创建组织 + 首个应用
- 若已配置 → 自动进入 Issue 列表

```bash
pnpm dev:dashboard   # http://localhost:5173
```

### 手动初始化（可选）

```bash
curl -X POST http://localhost:8789/api/setup \
  -H "Content-Type: application/json" \
  -d '{
    "org": {"slug":"acme-corp","name":"Acme Corp"},
    "app": {"slug":"web-checkout","name":"Web Checkout","platform":"workers"}
  }'
```

## 文档

- [TECHSTACK.md](./TECHSTACK.md) — 后端架构
- [UI.md](./UI.md) — Dashboard 设计规范
