export type AppStatus = "active" | "paused";
export type IssueStatus = "unresolved" | "resolved" | "ignored";
export type OrgRole = "owner" | "admin" | "member" | "viewer";
export type ErrorLevel = "fatal" | "error" | "warning" | "info";

export interface Organization {
  id: string;
  slug: string;
  name: string;
  created_at: number;
}

export interface Application {
  id: string;
  org_id: string;
  slug: string;
  name: string;
  platform: string | null;
  dsn_public_key: string;
  dsn_secret_key?: string;
  retention_days: number;
  sample_rate: number;
  rate_limit_rpm: number;
  status: AppStatus;
  created_at: number;
}

export interface Issue {
  id: string;
  org_id: string;
  app_id: string;
  fingerprint: string;
  title: string;
  culprit: string | null;
  level: ErrorLevel;
  status: IssueStatus;
  first_seen: number;
  last_seen: number;
  event_count: number;
  /** Distinct users (user_id, or client_id when no user_id). */
  user_count: number;
}

/** Hourly error count bucket (Analytics Engine timeline). */
export interface ErrorTimelineBucket {
  /** ISO 8601 hour start (UTC). */
  hour: string;
  count: number;
}

export interface MetricsBreakdownItem {
  key: string;
  count: number;
}

export interface MetricsTopIssue {
  id: string;
  title: string;
  count: number;
}

export interface AppMetricsSummary {
  hours: number;
  total: number;
  previous_total: number;
  affected_users: number;
  new_issues: number;
  unresolved_issues: number;
  buckets: ErrorTimelineBucket[];
  by_level: MetricsBreakdownItem[];
  by_environment: MetricsBreakdownItem[];
  by_release: MetricsBreakdownItem[];
  by_platform: MetricsBreakdownItem[];
  by_runtime: MetricsBreakdownItem[];
  by_os: MetricsBreakdownItem[];
  by_browser: MetricsBreakdownItem[];
  by_device: MetricsBreakdownItem[];
  by_url: MetricsBreakdownItem[];
  top_issues: MetricsTopIssue[];
}

export interface EventIndex {
  id: string;
  org_id: string;
  app_id: string;
  issue_id: string;
  r2_key: string;
  timestamp: number;
  environment: string | null;
  release: string | null;
  platform: string | null;
  level: string | null;
  message: string | null;
  request_url: string | null;
  user_id: string | null;
  client_id: string | null;
  client_ip: string | null;
  runtime: string | null;
  os_name: string | null;
  os_version: string | null;
  browser_name: string | null;
  browser_version: string | null;
  device: string | null;
  locale: string | null;
  user_agent: string | null;
}

/** Name + version pair used across OS / browser / runtime contexts. */
export interface NameVersionContext {
  name?: string;
  version?: string;
}

export interface OsContext extends NameVersionContext {
  build?: string;
}

export interface BrowserContext extends NameVersionContext {}

export interface DeviceContext {
  name?: string;
  model?: string;
  brand?: string;
  family?: string;
  /** desktop | mobile | tablet | server | bot | unknown */
  type?: string;
}

export interface RuntimeContext extends NameVersionContext {
  /** Programming language, e.g. javascript, python, go */
  language?: string;
}

export interface GeoContext {
  country?: string;
  region?: string;
  city?: string;
}

export interface ClientContext {
  /** Anonymous SDK install ID, assigned at init (wg_…) */
  id?: string;
  ip?: string;
  geo?: GeoContext;
}

/** Sentry-compatible contexts; SDKs may add custom keys. */
export interface EventContexts {
  os?: OsContext;
  browser?: BrowserContext;
  device?: DeviceContext;
  runtime?: RuntimeContext;
  client?: ClientContext;
  [key: string]: Record<string, unknown> | OsContext | BrowserContext | DeviceContext | RuntimeContext | ClientContext | undefined;
}

/** Flattened client fields stored on events for list/filter. */
export interface ClientMeta {
  client_id: string | null;
  client_ip: string | null;
  runtime: string | null;
  os_name: string | null;
  os_version: string | null;
  browser_name: string | null;
  browser_version: string | null;
  device: string | null;
  locale: string | null;
  user_agent: string | null;
}

export interface StackFrame {
  filename?: string;
  function?: string;
  lineno?: number;
  colno?: number;
  in_app?: boolean;
}

export interface StackTrace {
  frames: StackFrame[];
}

export interface ExceptionPayload {
  type?: string;
  value?: string;
  stacktrace?: StackTrace;
}

export interface ErrorEvent {
  event_id: string;
  org_id?: string;
  org_slug?: string;
  app_id?: string;
  app_slug?: string;
  timestamp: string;
  platform?: string;
  environment?: string;
  release?: string;
  level?: ErrorLevel;
  message?: string;
  exception?: ExceptionPayload;
  request?: {
    url?: string;
    method?: string;
    headers?: Record<string, string>;
  };
  tags?: Record<string, string>;
  breadcrumbs?: unknown[];
  contexts?: EventContexts;
  /** Anonymous SDK client ID (see contexts.client.id) */
  client_id?: string;
  /** Logged-in business user ID (optional, set via SDK setUser) */
  user_id?: string;
  sdk?: { name: string; version: string };
}

export interface IngestResponse {
  event_id: string;
  app_id: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  cursor?: string;
  has_more: boolean;
}

export {
  contextsFromRequest,
  deviceLabel,
  generateClientId,
  isBrowserPlatform,
  localeFromAcceptLanguage,
  parseUserAgent,
} from "./client-meta";
