# Wogger

轻量级、边缘部署的错误采集系统，基于 Cloudflare Workers 生态。

## 结构

```
wogger/
├── server/          # 单一 Worker（API + 静态 Dashboard）
├── web/             # React Dashboard 源码（构建到 web/dist）
├── sdk/
│   ├── core/        # @wogger/sdk-core（TS 共享核心 + MockTransport）
│   ├── workers/     # @wogger/workers（Cloudflare Workers）
│   ├── node/        # @wogger/node（Node.js）
│   └── go/          # Go SDK
└── packages/types/  # 共享类型
```

单一 Worker 路由：

| 路径 | 职责 |
|------|------|
| `/api/*` | Ingest / Query / Admin API |
| `/*` | Dashboard 静态资源（SPA） |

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

## 部署（一键）

```bash
wrangler login
cp .env.deploy.example .env.deploy

make setup    # 首次：自动创建 D1 / R2 / KV，写入 ID
# 编辑 .env.deploy，至少设置 INGEST_HOST

make deploy   # 构建 Web + 迁移 + 发布单一 Worker（含 Dashboard 静态资源）
```

`.env.deploy` 主要字段：

| 变量 | 说明 |
|------|------|
| `D1_DATABASE_ID` / `KV_NAMESPACE_ID` | `make setup` 自动填入 |
| `INGEST_HOST` | 公网域名（DSN / API 链接；可与 `WORKER_URL` 主机名一致） |
| `WORKER_URL` | `make deploy` 自动写入 |
| `ACCESS_TEAM_DOMAIN` / `ACCESS_AUD` | 可选 Zero Trust |
| `DOMAIN` | 可选自定义域名 route（留空则仅 `*.workers.dev`） |
| `AE_ENABLED=1` | 可选 Analytics Engine 指标（需先在 Dashboard 启用） |

## 本地开发

```bash
pnpm install
cp server/.dev.vars.example server/.dev.vars
pnpm --filter @wogger/server db:migrate:local

# 终端 1：构建 Dashboard 并启动 Worker（:8787，含 API + 静态资源）
pnpm --filter @wogger/dashboard build
make dev

# 终端 2（可选）：Vite HMR，API 代理到 Worker
make dev-web    # http://localhost:5173
```

### 首次使用（Onboarding）

访问 Dashboard 根路径 `/`：

- 若尚无组织 → 自动跳转 `/onboarding`，一步创建组织 + 首个应用
- 若已配置 → 自动进入 Issue 列表

```bash
make dev-web   # 或 make dev 后直接访问 :8787
```

### 手动初始化（可选）

```bash
curl -X POST http://localhost:8787/api/setup \
  -H "Content-Type: application/json" \
  -d '{
    "org": {"slug":"acme-corp","name":"Acme Corp"},
    "app": {"slug":"web-checkout","name":"Web Checkout","platform":"workers"}
  }'
```

## 文档

- [TECHSTACK.md](./TECHSTACK.md) — 后端架构
- [UI.md](./UI.md) — Dashboard 设计规范
