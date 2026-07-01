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
  contexts?: Record<string, unknown>;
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
