# Wogger UI

Wogger Dashboard 的前端设计规范。基于 **React + Vite + React Router**，组件库使用 [**@cloudflare/kumo**](https://github.com/cloudflare/kumo)，与 [TECHSTACK.md](./TECHSTACK.md) 中的多应用后端模型一一对应。

---

## 技术栈

| 层 | 选型 | 说明 |
|----|------|------|
| 框架 | React 19 | 函数组件 + Hooks |
| 构建 | Vite 6 | 开发 HMR、生产分包 |
| 路由 | React Router 7 | 嵌套路由、loader/action 数据预取 |
| 组件库 | `@cloudflare/kumo` | Cloudflare 设计系统，Base UI + Tailwind v4 |
| 图标 | `@phosphor-icons/react` | Kumo 官方 peer dependency |
| 样式 | Tailwind CSS v4 + Kumo semantic tokens | 禁止 raw Tailwind 色板 |
| 部署 | Cloudflare Pages | 静态资源 + `_worker.js` SPA fallback |

```bash
pnpm create vite apps/dashboard --template react-ts
cd apps/dashboard
pnpm add react-router @cloudflare/kumo @phosphor-icons/react
pnpm add -D tailwindcss @tailwindcss/vite
```

---

## 设计语言

### 定位

Wogger UI 是 **开发者工具（Developer Tool）**，不是营销站点。设计目标：

1. **快** — issue 列表 1 秒内可扫读；堆栈与 metadata 层级清晰
2. **准** — 错误级别、环境、应用边界视觉上不可混淆
3. **稳** — 继承 Kumo / Cloudflare 的可信感；深色模式为默认工作场景
4. **轻** — 信息密度适中，避免 Sentry 式的视觉噪音

### 气质关键词

```
精确 · 克制 · 工程感 · 边缘原生
```

- **精确**：用语准确（Issue / Event / App，不用「问题」「条目」混称）
- **克制**：颜色只表达语义（danger / warning / success），不做装饰性渐变
- **工程感**：等宽字体展示 stack trace、DSN、event_id；数据表格优先于卡片墙
- **边缘原生**：与 Cloudflare 控制台视觉同族，降低 Cloudflare 用户的认知成本

### 视觉层级

Kumo Surface 三层结构映射 Wogger 页面深度：

```
bg-kumo-base        页面背景、全宽列表
  bg-kumo-elevated  侧栏、顶栏、Issue 详情主面板
    bg-kumo-recessed  堆栈帧、JSON 预览、代码块内嵌区
```

| 层级 | 用途 | Wogger 示例 |
|------|------|-------------|
| `base` | 画布 | Issue 列表页背景 |
| `elevated` | 浮起面板 | App 切换器、Filter 栏、Event 详情卡片 |
| `recessed` | 内凹内容区 | Stack trace、Breadcrumbs 时间线 |

---

## 色彩语义

### 原则

**只使用 Kumo semantic tokens**，禁止 `bg-blue-500`、`text-gray-600`、`dark:*`。深浅模式通过 `data-mode` 自动切换。

```html
<html data-mode="dark" lang="zh-CN">
```

Wogger 自定义样式同样遵循 semantic 命名；需要 Wogger 专属 accent 时扩展 token，不 bypass Kumo。

### 文本

| Token | 用途 |
|-------|------|
| `text-kumo-strong` | 页面标题、Issue 标题 |
| `text-kumo-default` | 正文、表格单元格 |
| `text-kumo-subtle` | 时间戳、event 计数、次要 label |
| `text-kumo-inactive` | 已 resolve / 已 ignore 的 issue |
| `text-kumo-placeholder` | 搜索框、Filter 占位 |

### 表面与边框

| Token | 用途 |
|-------|------|
| `bg-kumo-base` / `elevated` / `recessed` | 见上文层级 |
| `border-kumo-line` | 表格行分割、面板边框 |
| `ring-kumo-hairline` | Focus ring、选中行 |

### 域语义色（Wogger 扩展约定）

在 Kumo 语义色上映射 **错误监控** 领域含义，全站统一：

| 语义 | Kumo token | 用于 |
|------|------------|------|
| Fatal / Error | `text-kumo-danger` · `bg-kumo-danger` · Badge variant `danger` | `level: fatal \| error`、未 resolve issue 计数 |
| Warning | `text-kumo-warning` · Badge `warning` | `level: warning` |
| Info | `text-kumo-info` · Badge `info` | 提示、breadcrumb 系统事件 |
| Success | `text-kumo-success` · Badge `success` | Issue resolved、DSN 复制成功 |
| Brand / 主操作 | `bg-kumo-brand` · Button `primary` | 创建 App、保存设置 |
| 环境 Production | Badge `danger` 或自定义 `environment=production` | 红色系，提醒生产环境 |
| 环境 Staging | Badge `warning` |  staging |
| 环境 Development | Badge `neutral` | dev / local |

**Issue 状态**

| status | 视觉 |
|--------|------|
| `unresolved` | 默认字色 + 左侧 2px `border-kumo-danger` 指示条 |
| `resolved` | `text-kumo-inactive` + Badge `success`「已解决」 |
| `ignored` | `text-kumo-inactive` + Badge `neutral`「已忽略」 |

---

##  typography

| 场景 | 样式 |
|------|------|
| 页面标题 | `text-kumo-strong text-xl font-semibold` |
| 区块标题 | `text-kumo-strong text-base font-medium` |
| 表格 / 列表 | `text-kumo-default text-sm` |
| 元数据 label | `text-kumo-subtle text-xs uppercase tracking-wide` |
| Stack trace | Kumo `CodeBlock` 或 `font-mono text-sm` in `bg-kumo-recessed` |
| event_id / DSN | `font-mono text-xs text-kumo-subtle` + 一键复制 Button `ghost` |

不引入额外 web font；使用 Kumo 默认系统字体栈，保证加载速度与 Cloudflare 控制台一致。

---

## 间距与布局

### 网格

- 内容区最大宽度：`max-w-7xl`（1280px），居中
- 页面水平内边距：`px-6`（移动端 `px-4`）
- 区块垂直间距：`space-y-6`
- 表格行高：紧凑 `py-2.5`，详情页 `py-3`

### 应用 Shell

```
┌──────────────────────────────────────────────────────────────┐
│ TopBar: Org 切换 · App 切换 · 全局搜索(Command) · 用户菜单    │
├──────────┬───────────────────────────────────────────────────┤
│ Sidebar  │  Main Content                                     │
│ · 概览   │  Breadcrumbs                                      │
│ · Issues │  ┌─────────────────────────────────────────────┐  │
│ · 指标   │  │ Page header + actions                       │  │
│ · 应用   │  ├─────────────────────────────────────────────┤  │
│ · 设置   │  │ Content (Table / Detail / Chart)            │  │
│          │  └─────────────────────────────────────────────┘  │
└──────────┴───────────────────────────────────────────────────┘
```

- **Sidebar**：`Surface` + 固定宽 `w-56`；当前路由 `bg-kumo-recessed`
- **TopBar**：`bg-kumo-elevated border-b border-kumo-line` 高 `h-14`
- **Main**：`bg-kumo-base` 可滚动；详情页可采用 **主栏 + 右侧 metadata 栏**（`w-80`）

### 响应式

| 断点 | 行为 |
|------|------|
| `< md` | Sidebar 收为 Drawer；表格隐藏次要列 |
| `md–lg` | 保留 Sidebar；metadata 栏折叠为 Tabs |
| `≥ lg` | 完整三栏布局 |

---

## Kumo 组件映射

优先使用 Kumo 组件；缺失能力再用 `@cloudflare/kumo/primitives`。

| Wogger 功能 | Kumo 组件 | 备注 |
|-------------|-----------|------|
| 主按钮 / 次按钮 | `Button` `primary` / `secondary` / `ghost` |  destructive 操作用 `danger` |
| Issue / Event 列表 | `Table` + `Pagination` | 行可点击，hover `bg-kumo-recessed` |
| 状态标签 | `Badge` | 映射 level / status / environment |
| 筛选器 | `Select` · `Checkbox` · `Switch` | 环境、status、时间范围 |
| 搜索 | `Input` + Command palette | `⌘K` 全局搜索 issue / event_id |
| 确认操作 | `Dialog` | 删除 app、rotate DSN |
| 反馈 | `Toast` | 复制 DSN、保存设置 |
| 空状态 | `EmptyState` | 无 issue、无 app |
| 加载 | `Loader` / Skeleton | 列表 skeleton 3–5 行 |
| Stack trace | `CodeBlock` | `Collapsible` 折叠深层 frame |
| 设置表单 | `Input` · `Textarea` · `Field` 组合 | sample_rate、retention |
| 导航 | `Breadcrumbs` · `Tabs` | Org > App > Issue |
| 侧栏 | `Surface` · 自定义 `NavLink` | 配合 React Router |
| 图表（指标页） | 自定义 + `Surface` 容器 | 数据来自 AE SQL API；图表库待定 |

**导入规范**（tree-shaking）：

```tsx
import { Button } from "@cloudflare/kumo/components/button";
import { Badge } from "@cloudflare/kumo/components/badge";
import { Table } from "@cloudflare/kumo/components/table";
import { cn } from "@cloudflare/kumo/cn";
```

**样式入口**（`src/styles/app.css`）：

```css
@source "../node_modules/@cloudflare/kumo/dist/**/*.{js,jsx,ts,tsx}";
@import "@cloudflare/kumo/styles/tailwind";
@import "tailwindcss";
```

---

## 路由结构

React Router 7 嵌套路由，URL 反映 **Org → App** 多应用模型：

```
/                                    → 组织选择 /  onboarding
/o/:orgSlug                          → 组织概览（跨 app 指标）
/o/:orgSlug/issues                   → 组织级 issue 聚合
/o/:orgSlug/apps                     → 应用列表
/o/:orgSlug/apps/new                 → 创建应用
/o/:orgSlug/a/:appSlug               → 应用概览
/o/:orgSlug/a/:appSlug/issues        → Issue 列表（主工作区）
/o/:orgSlug/a/:appSlug/issues/:issueId
/o/:orgSlug/a/:appSlug/events/:eventId
/o/:orgSlug/a/:appSlug/metrics       → Analytics 图表
/o/:orgSlug/a/:appSlug/settings      → DSN、采样、保留策略
/o/:orgSlug/settings                 → 成员、Org 设置
```

**路由约定**

- `:orgSlug` / `:appSlug` 与 TECHSTACK DSN 路径一致，便于从 DSN 反查 Dashboard URL
- 列表页 loader 预取；详情页并行 fetch issue + recent events
- 切换 App 时保留 filter query（`?status=unresolved&env=production`）

---

## 核心页面规范

### Issue 列表

```
[Filter bar: status · environment · level · 时间范围 · 搜索]
[Table]
  指示条 | 标题 + culprit | level Badge | env Badge | 次数 | 最后出现
[Pagination]
```

- 默认排序：`last_seen DESC`
- 未 resolve issue 的指示条：`border-l-2 border-kumo-danger`
- 标题单行 truncate；courtesy `text-kumo-subtle`

### Issue 详情

- **左主栏**：Issue 标题、操作（Resolve / Ignore）、Event 时间线列表
- **右栏**（`Surface elevated`）：Tags、首次/末次出现、event 计数、关联 release
- Event 选中后在主栏下方展开 **Stack trace**（`CodeBlock` + 帧折叠）

### Event 详情

- 顶部：event_id（mono + 复制）、timestamp、environment、release
- Tabs：`Stack trace` · `Breadcrumbs` · `Request` · `Context` · `Raw JSON`
- Request headers 默认 **脱敏展示**（与 TECHSTACK PII 策略一致）

### 应用设置

- DSN 展示：`Input` readOnly + 复制；secret 仅创建/rotate 时展示一次
- `sample_rate`：`Slider` 0–100%
- `retention_days`：`Input` type number
- 危险区：`Surface` + `border-kumo-danger`：暂停应用、轮换 DSN、删除

### 组织概览

- 卡片网格：各 App 24h 错误数（`Surface` + 数字 `text-kumo-strong text-2xl`）
- 跨 App Top Issues 表格（最多 10 条）
- 错误趋势：折线图占位，semantic 色 `text-kumo-danger` 主线

---

## Wogger 组件（业务层）

在 `packages/ui` 或 `apps/dashboard/src/components` 封装，**不 fork Kumo**：

| 组件 | 职责 |
|------|------|
| `<AppShell>` | TopBar + Sidebar + Outlet |
| `<OrgSwitcher>` | 组织下拉，Kumo `DropdownMenu` |
| `<AppSwitcher>` | 当前 org 下 app 列表 |
| `<IssueStatusBadge>` | status → Badge variant |
| `<LevelBadge>` | fatal/error/warning/info |
| `<EnvironmentBadge>` | production/staging/development |
| `<StackTrace>` | 解析 frames → CodeBlock + Collapsible |
| `<CopyableId>` | mono + copy toast |
| `<RelativeTime>` | 相对时间，hover 显示绝对时间 |
| `<IssueIndicator>` | 左侧 status 色条 |
| `<EmptyIssues>` | EmptyState 预设文案 |

业务组件内部只用 Kumo + semantic tokens：

```tsx
export function LevelBadge({ level }: { level: string }) {
  const variant =
    level === "fatal" || level === "error"
      ? "danger"
      : level === "warning"
        ? "warning"
        : "info";
  return <Badge variant={variant}>{level}</Badge>;
}
```

---

## 交互模式

| 模式 | 规范 |
|------|------|
| 复制 | 点击 Copy 图标 → Toast「已复制」；2s 内不可重复触发 |
|  destructive | 必须 `Dialog` 二次确认；按钮 `danger` |
| 列表 → 详情 | 行点击或 Enter；支持 `⌘` 点击新标签（`<a>` 语义） |
| 加载 | 首屏 Skeleton；后续 stale-while-revalidate |
| 错误 | API 失败 → Toast `danger` + 可重试 Button |
| 快捷键 | `⌘K` 搜索；`/` 聚焦列表搜索；`r` resolve（详情页，需确认） |

---

## 无障碍

- Kumo / Base UI 已内置 ARIA；不移除 focus 样式
- Issue 指示条 **不仅依赖颜色**：unresolved 同时有加粗标题或图标（`WarningCircle`）
- 表格使用语义 `<table>`；堆栈帧用 `<ol>` 有序列表
- 对比度：沿用 Kumo token，不自定义低对比灰色
- 语言：`lang="zh-CN"`；时间 locale 跟随用户设置

---

## 主题与偏好

```tsx
// src/providers/theme.tsx
const mode = localStorage.getItem("wogger-mode") ?? "dark";
document.documentElement.setAttribute("data-mode", mode);
```

| 偏好 | 存储 | 默认 |
|------|------|------|
|  color mode | `localStorage wogger-mode` | `dark` |
|  sidebar collapsed | `localStorage wogger-sidebar` | `false` |
|  时间格式 | 用户设置 | 相对时间 |

不实现自定义主题色；`data-theme="fedramp"` 仅在合规部署场景启用。

---

## 目录结构

```
apps/dashboard/
├── index.html
├── vite.config.ts
├── src/
│   ├── main.tsx                 # RouterProvider + Kumo styles
│   ├── styles/
│   │   └── app.css              # @source kumo + tailwind
│   ├── routes/
│   │   ├── root.tsx             # AppShell layout
│   │   ├── org/
│   │   │   ├── overview.tsx
│   │   │   ├── issues.tsx
│   │   │   └── settings.tsx
│   │   └── app/
│   │       ├── overview.tsx
│   │       ├── issues/
│   │       │   ├── list.tsx
│   │       │   ├── detail.tsx
│   │       │   └── event.tsx
│   │       ├── metrics.tsx
│   │       └── settings.tsx
│   ├── components/              # Wogger 业务组件
│   ├── hooks/                   # useOrg, useApp, useIssues
│   ├── api/                     # Query / Admin API client
│   └── lib/
│       └── cn.ts                # re-export @cloudflare/kumo/cn
└── public/
```

---

## 代码规范

| 规则 | 说明 |
|------|------|
| 颜色 | 仅 `*-kumo-*` semantic tokens |
| 深浅模式 | 禁止 Tailwind `dark:` |
| className | 使用 `cn()` 组合 |
| 图标 | Phosphor `Regular`  weight；16px  inline，20px  导航 |
| 数据获取 | React Router `loader` + `useFetcher`；或 TanStack Query（可选） |
| 类型 | API 响应与 TECHSTACK schema 对齐，共享 `packages/types` |

---

## 与后端边界

| UI 能力 | API（见 TECHSTACK） |
|---------|---------------------|
| Issue 列表 | `GET /api/orgs/:org/apps/:app/issues` |
| 组织聚合 | `GET /api/orgs/:org/issues?app=` |
| Event 详情 | `GET /api/orgs/:org/apps/:app/events/:id` |
| 指标图表 | Analytics Engine SQL API（经 Query Worker 代理） |
| App 管理 | Admin Worker CRUD |
| 鉴权 | Org Bearer Token；登录流程 UI 层待定 |

Dashboard **不**直接访问 R2 / D1；所有数据经 Query / Admin Worker。

---

## 参考

- [TECHSTACK.md](./TECHSTACK.md) — 后端架构与 API
- [@cloudflare/kumo](https://github.com/cloudflare/kumo) — 组件库
- [Kumo Colors](https://kumo-ui.com/colors) — Semantic tokens
- [React Router](https://reactrouter.com/) — 路由
- [Phosphor Icons](https://phosphoricons.com/) — 图标
