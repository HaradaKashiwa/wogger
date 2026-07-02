import type { AppMetricsSummary, ErrorTimelineBucket, MetricsBreakdownItem, MetricsTopIssue } from "@wogger/types";
import type { Env } from "./lib";

const HOUR_MS = 60 * 60 * 1000;

export function hourBucketTs(tsMs: number): number {
  return Math.floor(tsMs / HOUR_MS) * HOUR_MS;
}

export function recordHourlyStats(
  env: Env,
  appId: string,
  issueId: string,
  hourTs: number,
): D1PreparedStatement[] {
  return [
    env.DB.prepare(
      `INSERT INTO issue_hourly (issue_id, hour_ts, count)
       VALUES (?, ?, 1)
       ON CONFLICT (issue_id, hour_ts) DO UPDATE SET count = count + 1`,
    ).bind(issueId, hourTs),
    env.DB.prepare(
      `INSERT INTO app_hourly (app_id, hour_ts, count)
       VALUES (?, ?, 1)
       ON CONFLICT (app_id, hour_ts) DO UPDATE SET count = count + 1`,
    ).bind(appId, hourTs),
  ];
}

export function fillHourlyBuckets(
  rows: { hour_ts: number; count: number }[],
  hours = 24,
): ErrorTimelineBucket[] {
  const now = new Date();
  now.setUTCMinutes(0, 0, 0);
  const startMs = now.getTime() - (hours - 1) * HOUR_MS;

  const counts = new Map<number, number>();
  for (const row of rows) {
    counts.set(row.hour_ts, (counts.get(row.hour_ts) ?? 0) + row.count);
  }

  const buckets: ErrorTimelineBucket[] = [];
  for (let i = 0; i < hours; i++) {
    const hourTs = startMs + i * HOUR_MS;
    buckets.push({
      hour: new Date(hourTs).toISOString(),
      count: counts.get(hourTs) ?? 0,
    });
  }
  return buckets;
}

function sinceHourTs(hours: number): number {
  const now = new Date();
  now.setUTCMinutes(0, 0, 0);
  return now.getTime() - (hours - 1) * HOUR_MS;
}

function assertIssueId(issueId: string): void {
  if (!/^issue_[a-f0-9]+$/.test(issueId)) {
    throw new Error("Invalid issue id");
  }
}

export async function queryAppErrorTimeline(
  env: Env,
  appId: string,
  hours = 24,
): Promise<ErrorTimelineBucket[]> {
  const since = sinceHourTs(hours);
  const result = await env.DB.prepare(
    `SELECT hour_ts, count FROM app_hourly
     WHERE app_id = ? AND hour_ts >= ?
     ORDER BY hour_ts ASC`,
  )
    .bind(appId, since)
    .all<{ hour_ts: number; count: number }>();

  return fillHourlyBuckets(result.results ?? [], hours);
}

export async function queryIssueErrorTimeline(
  env: Env,
  issueId: string,
  hours = 24,
): Promise<ErrorTimelineBucket[]> {
  assertIssueId(issueId);
  const since = sinceHourTs(hours);
  const result = await env.DB.prepare(
    `SELECT hour_ts, count FROM issue_hourly
     WHERE issue_id = ? AND hour_ts >= ?
     ORDER BY hour_ts ASC`,
  )
    .bind(issueId, since)
    .all<{ hour_ts: number; count: number }>();

  return fillHourlyBuckets(result.results ?? [], hours);
}

export async function queryIssuesErrorTimelines(
  env: Env,
  issueIds: string[],
  hours = 24,
): Promise<Record<string, ErrorTimelineBucket[]>> {
  const out: Record<string, ErrorTimelineBucket[]> = {};
  for (const id of issueIds) {
    out[id] = fillHourlyBuckets([], hours);
  }
  if (issueIds.length === 0) return out;

  for (const id of issueIds) assertIssueId(id);

  const since = sinceHourTs(hours);
  const placeholders = issueIds.map(() => "?").join(", ");
  const result = await env.DB.prepare(
    `SELECT issue_id, hour_ts, count FROM issue_hourly
     WHERE issue_id IN (${placeholders}) AND hour_ts >= ?
     ORDER BY hour_ts ASC`,
  )
    .bind(...issueIds, since)
    .all<{ issue_id: string; hour_ts: number; count: number }>();

  const grouped = new Map<string, { hour_ts: number; count: number }[]>();
  for (const row of result.results ?? []) {
    const list = grouped.get(row.issue_id) ?? [];
    list.push({ hour_ts: row.hour_ts, count: row.count });
    grouped.set(row.issue_id, list);
  }

  for (const id of issueIds) {
    out[id] = fillHourlyBuckets(grouped.get(id) ?? [], hours);
  }
  return out;
}

export function errorsInTimeline(buckets: ErrorTimelineBucket[]): number {
  return buckets.reduce((sum, bucket) => sum + bucket.count, 0);
}

export function parseTimelineHours(raw: string | null | undefined): number {
  const hours = Number(raw ?? 24);
  if (!Number.isFinite(hours)) return 24;
  return Math.min(Math.max(Math.floor(hours), 1), 168);
}

export async function queryAppsErrorTimelines(
  env: Env,
  appIds: string[],
  hours = 24,
): Promise<Record<string, ErrorTimelineBucket[]>> {
  const out: Record<string, ErrorTimelineBucket[]> = {};
  for (const id of appIds) {
    out[id] = fillHourlyBuckets([], hours);
  }
  if (appIds.length === 0) return out;

  const since = sinceHourTs(hours);
  const placeholders = appIds.map(() => "?").join(", ");
  const result = await env.DB.prepare(
    `SELECT app_id, hour_ts, count FROM app_hourly
     WHERE app_id IN (${placeholders}) AND hour_ts >= ?
     ORDER BY hour_ts ASC`,
  )
    .bind(...appIds, since)
    .all<{ app_id: string; hour_ts: number; count: number }>();

  const grouped = new Map<string, { hour_ts: number; count: number }[]>();
  for (const row of result.results ?? []) {
    const list = grouped.get(row.app_id) ?? [];
    list.push({ hour_ts: row.hour_ts, count: row.count });
    grouped.set(row.app_id, list);
  }

  for (const id of appIds) {
    out[id] = fillHourlyBuckets(grouped.get(id) ?? [], hours);
  }
  return out;
}

export async function queryOrgErrorTimeline(
  env: Env,
  orgId: string,
  hours = 24,
): Promise<ErrorTimelineBucket[]> {
  const since = sinceHourTs(hours);
  const result = await env.DB.prepare(
    `SELECT ah.hour_ts, SUM(ah.count) AS count
     FROM app_hourly ah
     JOIN applications a ON a.id = ah.app_id
     WHERE a.org_id = ? AND ah.hour_ts >= ?
     GROUP BY ah.hour_ts
     ORDER BY ah.hour_ts ASC`,
  )
    .bind(orgId, since)
    .all<{ hour_ts: number; count: number }>();

  return fillHourlyBuckets(result.results ?? [], hours);
}

export async function queryOrgStats(
  env: Env,
  orgId: string,
): Promise<{ active_apps: number; unresolved_issues: number }> {
  const row = await env.DB.prepare(
    `SELECT
       (SELECT COUNT(*) FROM applications WHERE org_id = ? AND status = 'active') AS active_apps,
       (SELECT COUNT(*) FROM issues WHERE org_id = ? AND status = 'unresolved') AS unresolved_issues`,
  )
    .bind(orgId, orgId)
    .first<{ active_apps: number; unresolved_issues: number }>();

  return {
    active_apps: row?.active_apps ?? 0,
    unresolved_issues: row?.unresolved_issues ?? 0,
  };
}

const EVENT_BREAKDOWN_COLUMNS = [
  "level",
  "environment",
  "release",
  "platform",
  "runtime",
  "os_name",
  "browser_name",
  "device",
  "request_url",
] as const;

async function queryEventBreakdown(
  env: Env,
  appId: string,
  sinceMs: number,
  column: (typeof EVENT_BREAKDOWN_COLUMNS)[number],
  limit = 10,
): Promise<MetricsBreakdownItem[]> {
  const result = await env.DB.prepare(
    `SELECT COALESCE(${column}, 'unknown') AS key, COUNT(*) AS count
     FROM events
     WHERE app_id = ? AND timestamp >= ?
     GROUP BY COALESCE(${column}, 'unknown')
     ORDER BY count DESC
     LIMIT ?`,
  )
    .bind(appId, sinceMs, limit)
    .all<MetricsBreakdownItem>();

  return result.results ?? [];
}

async function queryTopIssues(
  env: Env,
  appId: string,
  sinceMs: number,
  limit = 10,
): Promise<MetricsTopIssue[]> {
  const result = await env.DB.prepare(
    `SELECT e.issue_id AS id, i.title, COUNT(*) AS count
     FROM events e
     JOIN issues i ON i.id = e.issue_id
     WHERE e.app_id = ? AND e.timestamp >= ?
     GROUP BY e.issue_id
     ORDER BY count DESC
     LIMIT ?`,
  )
    .bind(appId, sinceMs, limit)
    .all<MetricsTopIssue>();

  return result.results ?? [];
}

async function queryPreviousPeriodTotal(
  env: Env,
  appId: string,
  hours: number,
): Promise<number> {
  const currentSince = sinceHourTs(hours);
  const previousSince = currentSince - hours * HOUR_MS;
  const row = await env.DB.prepare(
    `SELECT COALESCE(SUM(count), 0) AS total
     FROM app_hourly
     WHERE app_id = ? AND hour_ts >= ? AND hour_ts < ?`,
  )
    .bind(appId, previousSince, currentSince)
    .first<{ total: number }>();

  return row?.total ?? 0;
}

export async function queryAppMetricsSummary(
  env: Env,
  appId: string,
  hours = 24,
): Promise<AppMetricsSummary> {
  const sinceMs = Date.now() - hours * HOUR_MS;

  const [
    buckets,
    previousTotal,
    affectedUsers,
    newIssues,
    unresolvedIssues,
    byLevel,
    byEnvironment,
    byRelease,
    byPlatform,
    byRuntime,
    byOs,
    byBrowser,
    byDevice,
    byUrl,
    topIssues,
  ] = await Promise.all([
    queryAppErrorTimeline(env, appId, hours),
    queryPreviousPeriodTotal(env, appId, hours),
    env.DB.prepare(
      `SELECT COUNT(DISTINCT COALESCE(user_id, client_id)) AS count
       FROM events
       WHERE app_id = ? AND timestamp >= ?
         AND COALESCE(user_id, client_id) IS NOT NULL`,
    )
      .bind(appId, sinceMs)
      .first<{ count: number }>(),
    env.DB.prepare(
      `SELECT COUNT(*) AS count FROM issues WHERE app_id = ? AND first_seen >= ?`,
    )
      .bind(appId, sinceMs)
      .first<{ count: number }>(),
    env.DB.prepare(
      `SELECT COUNT(*) AS count FROM issues WHERE app_id = ? AND status = 'unresolved'`,
    )
      .bind(appId)
      .first<{ count: number }>(),
    queryEventBreakdown(env, appId, sinceMs, "level"),
    queryEventBreakdown(env, appId, sinceMs, "environment"),
    queryEventBreakdown(env, appId, sinceMs, "release"),
    queryEventBreakdown(env, appId, sinceMs, "platform"),
    queryEventBreakdown(env, appId, sinceMs, "runtime"),
    queryEventBreakdown(env, appId, sinceMs, "os_name"),
    queryEventBreakdown(env, appId, sinceMs, "browser_name"),
    queryEventBreakdown(env, appId, sinceMs, "device"),
    queryEventBreakdown(env, appId, sinceMs, "request_url"),
    queryTopIssues(env, appId, sinceMs),
  ]);

  return {
    hours,
    total: errorsInTimeline(buckets),
    previous_total: previousTotal,
    affected_users: affectedUsers?.count ?? 0,
    new_issues: newIssues?.count ?? 0,
    unresolved_issues: unresolvedIssues?.count ?? 0,
    buckets,
    by_level: byLevel,
    by_environment: byEnvironment,
    by_release: byRelease,
    by_platform: byPlatform,
    by_runtime: byRuntime,
    by_os: byOs,
    by_browser: byBrowser,
    by_device: byDevice,
    by_url: byUrl,
    top_issues: topIssues,
  };
}
