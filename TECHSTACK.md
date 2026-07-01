# Wogger

轻量级、边缘部署的错误采集系统，灵感来自 Sentry，专为 Cloudflare Workers 生态设计。

**核心思路**：D1 存索引与 metadata，R2 存完整 error payload，Analytics Engine 存时序指标。采集 Worker 只做校验与写入，查询走 D1 + R2，大盘走 Analytics Engine SQL API。

**多应用**：一个 Wogger 实例服务多个组织（Organization），每个组织下可创建多个应用（Application）。应用之间 **数据、鉴权、指标、限流完全隔离**；组织级 API 可跨应用聚合查询。

---

## 多应用模型

```mermaid
flowchart LR
    Org["Organization<br/>acme-corp"]
    App1["Application<br/>web-checkout"]
    App2["Application<br/>api-gateway"]
    App3["Application<br/>mobile-sdk"]

    Org --> App1
    Org --> App2
    Org --> App3

    App1 --> DSN1["独立 DSN"]
    App2 --> DSN2["独立 DSN"]
    App3 --> DSN3["独立 DSN"]
```

| 层级 | 标识 | 说明 |
|------|------|------|
| **Organization** | `org_id` / `org_slug` | 租户边界；管理成员、计费、跨应用大盘 |
| **Application** | `app_id` / `app_slug` | 一个可部署单元（Web、Worker、Mobile）；独立 DSN、issue 空间、保留策略 |

**隔离原则**

- Issue fingerprint 仅在 **同一 app 内** 合并，不同 app 即使错误相同也分属不同 issue
- R2 key、D1 索引、AE index 均带 `app_id` 前缀，防止串数据
- 鉴权：Ingest 用 **app 级 DSN**；Query / Admin 用 **org 级 API Token** + RBAC

**DSN 格式**

```
https://{public_key}@ingest.example.com/{org_slug}/{app_slug}
```

SDK 只需配置一个 DSN，Ingest Worker 从 URL 路径解析 `org_slug` + `app_slug`，再与 header 中的 secret 联合校验。

---

## 架构概览

```mermaid
flowchart TB
    subgraph clients [Clients]
        SDK["Client SDK<br/>(Workers / Browser)"]
        Tail["Tail Worker<br/>(optional)"]
    end

    subgraph edge [Cloudflare Edge]
        Ingest["Ingest Worker<br/>POST /api/:org/:app/store"]
        Query["Query Worker<br/>GET /api/orgs/:org/apps/:app/issues"]
    end

    subgraph storage [Storage Layer]
        D1[("D1<br/>索引 & metadata")]
        R2[("R2<br/>完整 error payload")]
        AE[("Analytics Engine<br/>指标 & 趋势")]
    end

    subgraph ops [Operations]
        SQL["Analytics SQL API"]
        Dash["Dashboard / Grafana"]
    end

    SDK -->|error envelope| Ingest
    Tail -->|Worker exception events| Ingest
    Ingest -->|metadata + issue upsert| D1
    Ingest -->|full event JSON| R2
    Ingest -->|writeDataPoint| AE
    Query -->|list / search| D1
    Query -->|fetch stack trace| R2
    AE --> SQL --> Dash
```

---

## 组件职责

| 组件 | 职责 | 不做什么 |
|------|------|----------|
| **Ingest Worker** | 解析 org/app、鉴权、采样、写 D1/R2/AE | 不做聚合查询、不存大字段进 D1 |
| **Query Worker** | 单 app / 跨 app 分页、event 详情、R2 读取 | 不做实时指标（交给 AE） |
| **Admin Worker** | 创建 org/app、轮换 DSN、暂停应用 | 不处理 error envelope |
| **D1** | 组织、应用、issue 分组、事件索引、可筛选 metadata | 不存 stack trace / breadcrumbs |
| **R2** | 完整 error payload（请求上下文、堆栈、附件） | 不做 SQL 查询 |
| **Analytics Engine** | 错误率、按环境/版本/类型分布、处理延迟 | 不做 issue 去重与详情 |

---

## 数据流

### 1. 错误上报（热路径）

```
Client SDK
  → POST /api/{org_slug}/{app_slug}/store/
  → Ingest Worker
      1. 解析 URL → lookup applications（org_slug + app_slug）
      2. 校验 DSN secret（timingSafeEqual）；检查 app.status = active
      3. 解析 envelope；按 app.sample_rate 采样（可选丢弃）
      4. fingerprint = hash(app_id + type + top_frames + message)  // app 级隔离
      5. event_id = crypto.randomUUID()
      6. ctx.waitUntil(Promise.all([
           R2.put({org_id}/{app_id}/..., payload),
           D1.batch([upsert issue, insert event]),
           AE.writeDataPoint(metrics)   // 非阻塞，不 await
         ]))
  → 202 Accepted { event_id, app_id }
```

Ingest 必须在 **50ms 内** 返回；R2 与 D1 写入放入 `ctx.waitUntil()`，Analytics Engine 使用 fire-and-forget 的 `writeDataPoint()`。

### 2. Issue 查询（冷路径）

```
Dashboard（单应用）
  → GET /api/orgs/{org}/apps/{app}/issues?status=unresolved
  → Query Worker → D1 WHERE app_id = ?

Dashboard（组织跨应用）
  → GET /api/orgs/{org}/issues?app=web,api&status=unresolved
  → Query Worker → D1 WHERE org_id = ? AND app_id IN (...)

Event 详情
  → GET /api/orgs/{org}/apps/{app}/events/{event_id}
  → Query Worker → D1（查 r2_key，校验 app_id 归属）→ R2.get(key)
```

### 3. 指标查询

```
Grafana / 自建 Dashboard
  → Analytics Engine SQL API
  → SELECT ... FROM wogger_errors WHERE index1 = '{org_id}:{app_id}' ...
  → 组织大盘：WHERE blob1 = '{org_id}' GROUP BY blob2（app_slug）
```

---

## R2 对象布局

按 **组织 + 应用 + 日期 + 事件 ID** 分片；每个 app 可配置独立 `retention_days`。

```
wogger-errors/
  {org_id}/
    {app_id}/
      {yyyy}/{mm}/{dd}/
        {event_id}.json          # 完整 envelope + 解析后的字段
        {event_id}.json.gz       # 可选：大于 32KB 时 gzip
```

**Object key 示例**

```
org_acme/app_checkout/2026/07/01/550e8400-e29b-41d4-a716-446655440000.json
```

**Payload 结构（R2 内 JSON）**

```json
{
  "event_id": "550e8400-e29b-41d4-a716-446655440000",
  "org_id": "org_acme",
  "org_slug": "acme-corp",
  "app_id": "app_checkout",
  "app_slug": "web-checkout",
  "timestamp": "2026-07-01T12:00:00.000Z",
  "platform": "javascript",
  "environment": "production",
  "release": "1.2.3",
  "level": "error",
  "message": "TypeError: Cannot read properties of undefined",
  "exception": {
    "type": "TypeError",
    "value": "Cannot read properties of undefined",
    "stacktrace": { "frames": [] }
  },
  "request": {
    "url": "https://app.example.com/checkout",
    "method": "POST",
    "headers": { "user-agent": "..." }
  },
  "tags": { "region": "apac" },
  "breadcrumbs": [],
  "contexts": {},
  "sdk": { "name": "wogger-workers", "version": "0.1.0" }
}
```

**R2 生命周期建议**

| 规则 | 动作 |
|------|------|
| Standard → Infrequent Access | 30 天后（错误详情访问频率低） |
| 过期删除 | 默认 90 天（`applications.retention_days` 按 app 配置） |

---

## D1 Schema

D1 只存 **可索引、可筛选、可聚合** 的字段；单行不超过 1 MB。

```sql
-- 组织（租户）
CREATE TABLE organizations (
  id            TEXT PRIMARY KEY,          -- e.g. "org_acme"
  slug          TEXT NOT NULL UNIQUE,      -- URL 友好，e.g. "acme-corp"
  name          TEXT NOT NULL,
  created_at    INTEGER NOT NULL
);

-- 应用（多应用核心表；每个 app 独立 DSN 与配置）
CREATE TABLE applications (
  id              TEXT PRIMARY KEY,        -- e.g. "app_checkout"
  org_id          TEXT NOT NULL REFERENCES organizations(id),
  slug            TEXT NOT NULL,           -- e.g. "web-checkout"
  name            TEXT NOT NULL,
  platform        TEXT,                    -- workers | browser | node
  dsn_public_key  TEXT NOT NULL UNIQUE,
  dsn_secret_key  TEXT NOT NULL,
  retention_days  INTEGER NOT NULL DEFAULT 90,
  sample_rate     REAL NOT NULL DEFAULT 1.0,  -- 0.0–1.0，服务端采样
  rate_limit_rpm  INTEGER NOT NULL DEFAULT 1000,
  status          TEXT NOT NULL DEFAULT 'active',  -- active | paused
  created_at      INTEGER NOT NULL,
  UNIQUE (org_id, slug)
);
CREATE INDEX idx_apps_org ON applications(org_id);
CREATE INDEX idx_apps_dsn ON applications(dsn_public_key);

-- 组织成员与 Query API 鉴权（Ingest 不走此表）
CREATE TABLE org_members (
  id            TEXT PRIMARY KEY,
  org_id        TEXT NOT NULL REFERENCES organizations(id),
  user_id       TEXT NOT NULL,             -- 外部 IdP sub 或 email hash
  role          TEXT NOT NULL DEFAULT 'member',  -- owner | admin | member | viewer
  created_at    INTEGER NOT NULL,
  UNIQUE (org_id, user_id)
);

-- Issue = 同一 app 内、同一 fingerprint 的错误分组
CREATE TABLE issues (
  id            TEXT PRIMARY KEY,
  org_id        TEXT NOT NULL,             -- 冗余，便于 org 级查询
  app_id        TEXT NOT NULL REFERENCES applications(id),
  fingerprint   TEXT NOT NULL,
  title         TEXT NOT NULL,
  culprit       TEXT,
  level         TEXT NOT NULL DEFAULT 'error',
  status        TEXT NOT NULL DEFAULT 'unresolved',
  first_seen    INTEGER NOT NULL,
  last_seen     INTEGER NOT NULL,
  event_count   INTEGER NOT NULL DEFAULT 1,
  UNIQUE (app_id, fingerprint)
);
CREATE INDEX idx_issues_app_status ON issues(app_id, status, last_seen DESC);
CREATE INDEX idx_issues_org_status ON issues(org_id, status, last_seen DESC);

-- 事件索引（指向 R2）
CREATE TABLE events (
  id            TEXT PRIMARY KEY,
  org_id        TEXT NOT NULL,
  app_id        TEXT NOT NULL,
  issue_id      TEXT NOT NULL REFERENCES issues(id),
  r2_key        TEXT NOT NULL,
  timestamp     INTEGER NOT NULL,
  environment   TEXT,
  release       TEXT,
  platform      TEXT,
  level         TEXT,
  message       TEXT,
  request_url   TEXT,
  user_id       TEXT
);
CREATE INDEX idx_events_app_time ON events(app_id, timestamp DESC);
CREATE INDEX idx_events_org_time ON events(org_id, timestamp DESC);
CREATE INDEX idx_events_issue ON events(issue_id, timestamp DESC);
```

**Issue upsert 逻辑**（fingerprint 作用域 = app）

```sql
INSERT INTO issues (id, org_id, app_id, fingerprint, title, culprit, level, first_seen, last_seen, event_count)
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
ON CONFLICT (app_id, fingerprint) DO UPDATE SET
  last_seen   = excluded.last_seen,
  event_count = event_count + 1,
  title       = excluded.title,
  culprit     = excluded.culprit;
```

**应用 lookup**（Ingest 热路径，建议 KV 缓存 `org_slug:app_slug → app row`，TTL 60s）

```sql
SELECT a.*, o.slug AS org_slug
FROM applications a
JOIN organizations o ON o.id = a.org_id
WHERE o.slug = ? AND a.slug = ? AND a.status = 'active';
```

## Analytics Engine 指标

Dataset 名称：`wogger_errors`。每个错误事件写 **一个** data point。

- **index** = `{org_id}:{app_id}`（≤96 bytes）：按应用隔离 AE 采样
- **blob1** = `org_id`：支持组织级跨应用聚合，无需逐 app 查

```typescript
env.WOGGER_METRICS.writeDataPoint({
  blobs: [
    orgId,               // blob1  组织级 GROUP BY
    appSlug,             // blob2  应用标识（人类可读）
    environment,         // blob3
    level,               // blob4
    exceptionType,       // blob5
    platform,            // blob6
    release,             // blob7
  ],
  doubles: [
    1,                   // double1  event_count
    ingestLatencyMs,     // double2
  ],
  indexes: [`${orgId}:${appId}`],
});
```

**常用 SQL 示例**

```sql
-- 单应用：近 24h 各环境错误数
SELECT
  blob3 AS environment,
  SUM(double1 * _sample_interval) AS errors
FROM wogger_errors
WHERE index1 = 'org_acme:app_checkout'
  AND timestamp >= NOW() - INTERVAL '1' DAY
GROUP BY blob3;

-- 组织跨应用：近 7d 各 app 错误数
SELECT
  blob2 AS app,
  SUM(double1 * _sample_interval) AS errors
FROM wogger_errors
WHERE blob1 = 'org_acme'
  AND timestamp >= NOW() - INTERVAL '7' DAY
GROUP BY blob2
ORDER BY errors DESC;

-- 单应用 exception type Top 10
SELECT
  blob5 AS type,
  SUM(double1 * _sample_interval) AS count
FROM wogger_errors
WHERE index1 = 'org_acme:app_checkout'
  AND timestamp >= NOW() - INTERVAL '7' DAY
GROUP BY blob5
ORDER BY count DESC
LIMIT 10;
```

> 高流量 app 可能触发 AE 采样（按 index 隔离，不影响同 org 其他 app）；聚合时用 `_sample_interval` 修正。

---

## Worker 拓扑

建议拆成两个 Worker，通过 **Service Binding** 通信（内网、无公网 RTT）：

```
┌─────────────────┐     service binding      ┌─────────────────┐
│  wogger-ingest  │ ───────────────────────► │  wogger-query   │
│  (public route) │                          │  (auth + API)   │
└────────┬────────┘                          └────────┬────────┘
         │                                              │
         └──────────────────┬───────────────────────────┘
                            ▼
                    D1 + R2 + Analytics Engine
```

| Worker | 路由 | 绑定 |
|--------|------|------|
| `wogger-ingest` | `POST /api/:org/:app/store` | D1, R2, AE, KV（app 缓存） |
| `wogger-query` | `GET /api/orgs/:org/apps/:app/*` | D1, R2 |
| `wogger-admin` | `POST /api/orgs`, `POST /api/orgs/:org/apps` | D1 |

**Admin API（多应用管理）**

| 方法 | 路径 | 说明 |
|------|------|------|
| `POST` | `/api/orgs` | 创建组织 |
| `GET` | `/api/orgs/:org/apps` | 列出组织下所有应用 |
| `POST` | `/api/orgs/:org/apps` | 创建应用，返回 DSN |
| `PATCH` | `/api/orgs/:org/apps/:app` | 更新 sample_rate、retention、status |
| `POST` | `/api/orgs/:org/apps/:app/rotate-dsn` | 轮换 secret，旧 key 24h 内仍有效 |

可选：**Tail Worker** 订阅其他 Worker 的 `exception` / `outcome`，自动转成 Wogger envelope 调用 Ingest（零 SDK 改造）。

---

## Client SDK 契约

### Envelope 格式（简化 Sentry Envelope）

```
POST /api/{org_slug}/{app_slug}/store/
Content-Type: application/x-wogger-envelope
X-Wogger-Auth: {dsn_secret_key}

{metadata_line}\n
{payload_line}
```

DSN 示例：`https://abc123@ingest.example.com/acme-corp/web-checkout`

metadata line（JSON）：

```json
{"event_id":"...","sent_at":"2026-07-01T12:00:00Z","sdk":{"name":"wogger-workers","version":"0.1.0"}}
```

payload line：完整 event JSON（与 R2 内结构一致）。

### Workers SDK 用法（目标 API）

```typescript
import { Wogger } from "@wogger/workers";

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    // 每个 Worker 部署绑定各自 app 的 DSN
    const wogger = Wogger.init({
      dsn: env.WOGGER_DSN,  // https://key@host/acme-corp/api-gateway
      environment: env.ENVIRONMENT,
      release: env.RELEASE,
    });

    try {
      return await handle(request, env);
    } catch (err) {
      wogger.captureException(err, { request, ctx });
      throw err;
    }
  },
};
```

SDK 内部：`fetch(ingestUrl, { body: envelope })`，失败时 **静默丢弃** 或写入 `console.error`，绝不影响业务响应。

---

## wrangler 配置示例

```jsonc
{
  "name": "wogger-ingest",
  "main": "src/ingest.ts",
  "compatibility_date": "2026-07-01",
  "compatibility_flags": ["nodejs_compat"],
  "observability": { "enabled": true, "head_sampling_rate": 1 },

  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "wogger",
      "database_id": "<DATABASE_ID>",
      "migrations_dir": "migrations"
    }
  ],

  "kv_namespaces": [
    { "binding": "APP_CACHE", "id": "<KV_ID>" }
  ],

  "r2_buckets": [
    { "binding": "ERRORS", "bucket_name": "wogger-errors" }
  ],

  "analytics_engine_datasets": [
    { "binding": "WOGGER_METRICS", "dataset": "wogger_errors" }
  ],

  "services": [
    { "binding": "QUERY", "service": "wogger-query" }
  ]
}
```

---

## 安全与限流

| 项 | 策略 |
|----|------|
| Ingest 鉴权 | app 级 DSN secret；`timingSafeEqual`；校验 URL slug 与 D1 记录一致 |
| Query 鉴权 | org 级 Bearer Token + `org_members.role`（viewer 只读） |
| 体积限制 | 单事件 body ≤ 256 KB；超出返回 `413` |
| 速率限制 | per `app_id`：`applications.rate_limit_rpm` + KV 滑动窗口；WAF 作兜底 |
| 暂停应用 | `status = paused` 时 Ingest 返回 `403`，已有数据保留 |
| PII | SDK 默认 strip cookies / authorization headers；`user_id` 仅存 hash |
| R2 访问 | 桶私有；仅 Query Worker 通过 binding 读取 |

---

## 与 Sentry 的差异（刻意轻量化）

| 能力 | Sentry | Wogger |
|------|--------|--------|
| 部署 | SaaS / 自托管 | 纯 Cloudflare 边缘 |
| Issue 合并 / ML 分组 | 有 | 仅 fingerprint hash |
| Performance / Replay | 有 | 不在 v1 范围 |
| 存储 | Postgres + 对象存储 | D1 + R2 |
| 指标 | 内置 | Analytics Engine |
| 成本模型 | 按 event 计费 | R2 零 egress + D1/AE 按量 |

---

## 目录结构（规划）

```
wogger/
├── TECHSTACK.md              # 后端架构
├── UI.md                     # 前端设计语言
├── wrangler.jsonc
├── migrations/
│   └── 0001_init.sql
├── src/
│   ├── ingest.ts             # 采集 Worker（多 app 路由）
│   ├── query.ts              # 查询 Worker（app / org 级）
│   ├── admin.ts              # 组织与应用管理
│   ├── fingerprint.ts        # 错误分组（含 app_id 盐）
│   ├── envelope.ts           # 解析 / 校验
│   └── types.ts
├── packages/
│   └── workers-sdk/          # @wogger/workers
└── tail/
    └── wogger-tail.ts        # 可选 Tail Worker 桥接
```

---

## 实施顺序

1. **D1 migrations** — `organizations` / `applications` / `issues` / `events`
2. **Admin Worker** — 创建 org / app，生成 DSN
3. **Ingest Worker** — 多 app 鉴权 → R2 put → D1 batch → AE write
4. **Query Worker** — 单 app 与 org 跨 app issue 列表、event 详情
5. **Workers SDK** — DSN 解析 org/app slug + `captureException`
6. **Analytics 大盘** — AE SQL（单 app + org 聚合）
7. **Tail Worker** — 自动采集未捕获的 Worker 异常

---

## 参考

- [Cloudflare Workers](https://developers.cloudflare.com/workers/)
- [D1 Database](https://developers.cloudflare.com/d1/)
- [R2 Object Storage](https://developers.cloudflare.com/r2/)
- [Workers Analytics Engine](https://developers.cloudflare.com/analytics/analytics-engine/)
