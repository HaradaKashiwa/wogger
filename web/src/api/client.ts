const ORG_SLUG_KEY = "wogger-org-slug";

export function getOrgSlug(): string | null {
  return localStorage.getItem(ORG_SLUG_KEY);
}

export function setOrgSlug(slug: string): void {
  localStorage.setItem(ORG_SLUG_KEY, slug);
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(url, {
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

export const api = {
  getSetup() {
    return request<SetupStatus>("/admin-api/api/setup");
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
    }>("/admin-api/api/setup", { method: "POST", body: JSON.stringify(body) });
  },
  listIssues(org: string, app: string, params: URLSearchParams) {
    return request<{ data: import("@wogger/types").Issue[]; has_more: boolean; cursor?: string }>(
      `/api/orgs/${org}/apps/${app}/issues?${params}`,
    );
  },
  listOrgIssues(org: string, params: URLSearchParams) {
    return request<{ data: (import("@wogger/types").Issue & { app_slug?: string })[]; has_more: boolean; cursor?: string }>(
      `/api/orgs/${org}/issues?${params}`,
    );
  },
  getIssue(org: string, app: string, issueId: string) {
    return request<{
      issue: import("@wogger/types").Issue;
      events: import("@wogger/types").EventIndex[];
    }>(`/api/orgs/${org}/apps/${app}/issues/${issueId}`);
  },
  getEvent(org: string, app: string, eventId: string) {
    return request<{
      index: import("@wogger/types").EventIndex;
      payload: import("@wogger/types").ErrorEvent | null;
    }>(`/api/orgs/${org}/apps/${app}/events/${eventId}`);
  },
  listApps(org: string) {
    return request<{ data: import("@wogger/types").Application[] }>(
      `/admin-api/api/orgs/${org}/apps`,
    );
  },
  createApp(org: string, body: { slug: string; name: string; platform?: string }) {
    return request<{ app: import("@wogger/types").Application; dsn: string; dsn_secret_key: string }>(
      `/admin-api/api/orgs/${org}/apps`,
      { method: "POST", body: JSON.stringify(body) },
    );
  },
  updateApp(
    org: string,
    app: string,
    body: Partial<{ sample_rate: number; retention_days: number; status: "active" | "paused"; name: string }>,
  ) {
    return request<{ app: import("@wogger/types").Application }>(
      `/admin-api/api/orgs/${org}/apps/${app}`,
      { method: "PATCH", body: JSON.stringify(body) },
    );
  },
  rotateDsn(org: string, app: string) {
    return request<{ dsn: string; dsn_secret_key: string }>(
      `/admin-api/api/orgs/${org}/apps/${app}/rotate-dsn`,
      { method: "POST" },
    );
  },
};
