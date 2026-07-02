const ORG_SLUG_KEY = "wogger-org-slug";

export function getOrgSlug(): string | null {
  return localStorage.getItem(ORG_SLUG_KEY);
}

export function setOrgSlug(slug: string): void {
  localStorage.setItem(ORG_SLUG_KEY, slug);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(path, {
    ...init,
    headers,
    credentials: "include",
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export interface SetupStatus {
  ready: boolean;
  org: import("@wogger/types").Organization | null;
  app: import("@wogger/types").Application | null;
  access_enabled?: boolean;
}

export type IssueWithTimeline = import("@wogger/types").Issue & {
  hourly_errors?: import("@wogger/types").ErrorTimelineBucket[];
  errors_24h?: number;
};

export type AppWithTimeline = import("@wogger/types").Application & {
  dsn: string;
  hourly_errors?: import("@wogger/types").ErrorTimelineBucket[];
  errors_24h?: number;
};

export interface OrgOverviewSummary {
  errors_24h: number;
  active_apps: number;
  unresolved_issues: number;
  timeline: import("@wogger/types").ErrorTimelineBucket[];
}

export interface MetricsTimelineResponse {
  buckets: import("@wogger/types").ErrorTimelineBucket[];
  hours: number;
  total: number;
}

export type AppMetricsSummary = import("@wogger/types").AppMetricsSummary;

export const api = {
  getSetup() {
    return request<SetupStatus>("/api/setup");
  },
  setup(body: {
    org: { slug: string; name: string };
    app: { slug: string; name: string; platform?: string };
  }) {
    return request<{
      org: import("@wogger/types").Organization;
      app: import("@wogger/types").Application;
      api_token: string;
      dsn: string;
      dsn_secret_key: string;
    }>("/api/setup", { method: "POST", body: JSON.stringify(body) });
  },
  listIssues(org: string, app: string, params: URLSearchParams) {
    if (!params.has("include_timeline")) params.set("include_timeline", "1");
    return request<{
      data: IssueWithTimeline[];
      has_more: boolean;
      cursor?: string;
    }>(`/api/orgs/${org}/apps/${app}/issues?${params}`);
  },
  listOrgIssues(org: string, params: URLSearchParams) {
    if (!params.has("include_timeline")) params.set("include_timeline", "1");
    return request<{
      data: (IssueWithTimeline & { app_slug?: string })[];
      has_more: boolean;
      cursor?: string;
    }>(`/api/orgs/${org}/issues?${params}`);
  },
  getIssue(org: string, app: string, issueId: string) {
    return request<{
      issue: import("@wogger/types").Issue;
      events: import("@wogger/types").EventIndex[];
      hourly_errors: import("@wogger/types").ErrorTimelineBucket[];
      errors_24h: number;
    }>(`/api/orgs/${org}/apps/${app}/issues/${issueId}`);
  },
  updateIssueStatus(
    org: string,
    app: string,
    issueId: string,
    status: import("@wogger/types").IssueStatus,
  ) {
    return request<{ issue: import("@wogger/types").Issue }>(
      `/api/orgs/${org}/apps/${app}/issues/${issueId}`,
      { method: "PATCH", body: JSON.stringify({ status }) },
    );
  },
  bulkUpdateIssueStatus(
    org: string,
    app: string,
    issueIds: string[],
    status: import("@wogger/types").IssueStatus,
  ) {
    return request<{
      updated: number;
      issue_ids: string[];
      status: import("@wogger/types").IssueStatus;
    }>(`/api/orgs/${org}/apps/${app}/issues`, {
      method: "PATCH",
      body: JSON.stringify({ issue_ids: issueIds, status }),
    });
  },
  getAppMetricsTimeline(org: string, app: string, hours = 24) {
    return request<MetricsTimelineResponse>(
      `/api/orgs/${org}/apps/${app}/metrics/timeline?hours=${hours}`,
    );
  },
  getAppMetricsSummary(org: string, app: string, hours = 24) {
    return request<AppMetricsSummary>(
      `/api/orgs/${org}/apps/${app}/metrics/summary?hours=${hours}`,
    );
  },
  getEvent(org: string, app: string, eventId: string) {
    return request<{
      index: import("@wogger/types").EventIndex;
      payload: import("@wogger/types").ErrorEvent | null;
    }>(`/api/orgs/${org}/apps/${app}/events/${eventId}`);
  },
  listApps(org: string, params?: URLSearchParams) {
    const search = params ?? new URLSearchParams();
    const qs = search.toString();
    return request<{
      data: AppWithTimeline[];
      hours?: number;
      summary?: OrgOverviewSummary;
    }>(`/api/orgs/${org}/apps${qs ? `?${qs}` : ""}`);
  },
  createApp(org: string, body: { slug: string; name: string; platform?: string }) {
    return request<{ app: import("@wogger/types").Application; dsn: string; dsn_secret_key: string }>(
      `/api/orgs/${org}/apps`,
      { method: "POST", body: JSON.stringify(body) },
    );
  },
  updateApp(
    org: string,
    app: string,
    body: Partial<{ sample_rate: number; retention_days: number; status: "active" | "paused"; name: string }>,
  ) {
    return request<{ app: import("@wogger/types").Application }>(
      `/api/orgs/${org}/apps/${app}`,
      { method: "PATCH", body: JSON.stringify(body) },
    );
  },
  rotateDsn(org: string, app: string) {
    return request<{ dsn: string; dsn_secret_key: string }>(
      `/api/orgs/${org}/apps/${app}/rotate-dsn`,
      { method: "POST" },
    );
  },
};
