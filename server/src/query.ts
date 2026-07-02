import type { ErrorEvent, EventIndex, ErrorTimelineBucket, Issue, IssueStatus } from "@wogger/types";
import {
  errorsInTimeline,
  queryAppErrorTimeline,
  queryAppMetricsSummary,
  queryIssueErrorTimeline,
  queryIssuesErrorTimelines,
} from "./metrics";
import { authenticateOrgRequest, errorResponse, json, type Env } from "./lib";

export async function handleQuery(
  request: Request,
  env: Env,
  path: string,
  url: URL,
): Promise<Response | null> {
  try {
    if (request.method === "PATCH") {
      const bulkPatchMatch = path.match(/^\/api\/orgs\/([^/]+)\/apps\/([^/]+)\/issues$/);
      if (bulkPatchMatch) {
        return bulkPatchIssues(
          decodeURIComponent(bulkPatchMatch[1]!),
          decodeURIComponent(bulkPatchMatch[2]!),
          request,
          env,
        );
      }

      const issuePatchMatch = path.match(
        /^\/api\/orgs\/([^/]+)\/apps\/([^/]+)\/issues\/([^/]+)$/,
      );
      if (issuePatchMatch) {
        return patchIssue(
          decodeURIComponent(issuePatchMatch[1]!),
          decodeURIComponent(issuePatchMatch[2]!),
          decodeURIComponent(issuePatchMatch[3]!),
          request,
          env,
        );
      }

      return null;
    }

    if (request.method !== "GET") return null;
    const orgIssuesMatch = path.match(/^\/api\/orgs\/([^/]+)\/issues$/);
    if (orgIssuesMatch) {
      return listOrgIssues(decodeURIComponent(orgIssuesMatch[1]!), url, request, env);
    }

    const appMatch = path.match(/^\/api\/orgs\/([^/]+)\/apps\/([^/]+)(?:\/(.*))?$/);
    if (!appMatch) return null;

    const orgSlug = decodeURIComponent(appMatch[1]!);
    const appSlug = decodeURIComponent(appMatch[2]!);
    const rest = appMatch[3] ?? "";

    if (rest === "issues") {
      return listAppIssues(orgSlug, appSlug, url, request, env);
    }

    if (rest === "metrics/summary") {
      return getAppMetricsSummary(orgSlug, appSlug, url, request, env);
    }

    if (rest === "metrics/timeline") {
      return getAppMetricsTimeline(orgSlug, appSlug, url, request, env);
    }

    const issueTimelineMatch = rest.match(/^issues\/([^/]+)\/timeline$/);
    if (issueTimelineMatch) {
      return getIssueMetricsTimeline(
        orgSlug,
        appSlug,
        decodeURIComponent(issueTimelineMatch[1]!),
        url,
        request,
        env,
      );
    }

    const issueMatch = rest.match(/^issues\/([^/]+)$/);
    if (issueMatch) {
      return getIssue(
        orgSlug,
        appSlug,
        decodeURIComponent(issueMatch[1]!),
        url,
        request,
        env,
      );
    }

    const eventMatch = rest.match(/^events\/([^/]+)$/);
    if (eventMatch) {
      return getEvent(
        orgSlug,
        appSlug,
        decodeURIComponent(eventMatch[1]!),
        request,
        env,
      );
    }

    return null;
  } catch (err) {
    console.error(err);
    return errorResponse("Internal server error", 500);
  }
}

async function resolveAppId(
  db: D1Database,
  orgSlug: string,
  appSlug: string,
): Promise<{ org_id: string; app_id: string } | null> {
  return db
    .prepare(
      `SELECT a.org_id, a.id AS app_id
       FROM applications a
       JOIN organizations o ON o.id = a.org_id
       WHERE o.slug = ? AND a.slug = ?`,
    )
    .bind(orgSlug, appSlug)
    .first<{ org_id: string; app_id: string }>();
}

function parseListParams(url: URL) {
  const status = url.searchParams.get("status") ?? "unresolved";
  const environment = url.searchParams.get("environment");
  const level = url.searchParams.get("level");
  const search = url.searchParams.get("q");
  const limit = Math.min(Number(url.searchParams.get("limit") ?? 50), 100);
  const cursor = url.searchParams.get("cursor");
  return { status, environment, level, search, limit, cursor };
}

async function listAppIssues(
  orgSlug: string,
  appSlug: string,
  url: URL,
  request: Request,
  env: Env,
): Promise<Response> {
  const auth = await authenticateOrgRequest(env.DB, orgSlug, request, env);
  if (auth instanceof Response) return auth;

  const app = await resolveAppId(env.DB, orgSlug, appSlug);
  if (!app) return errorResponse("Application not found", 404);

  const { status, environment, level, search, limit, cursor } =
    parseListParams(url);
  const includeTimeline = url.searchParams.get("include_timeline") === "1";
  const timelineHours = parseTimelineHours(url);

  let sql = `
    SELECT i.* FROM issues i
    WHERE i.app_id = ?
  `;
  const binds: unknown[] = [app.app_id];

  if (status !== "all") {
    sql += " AND i.status = ?";
    binds.push(status);
  }
  if (level) {
    sql += " AND i.level = ?";
    binds.push(level);
  }
  if (search) {
    sql += " AND (i.title LIKE ? OR i.culprit LIKE ?)";
    binds.push(`%${search}%`, `%${search}%`);
  }
  if (cursor) {
    sql += " AND i.last_seen < ?";
    binds.push(Number(cursor));
  }

  sql += " ORDER BY i.last_seen DESC LIMIT ?";
  binds.push(limit + 1);

  const result = await env.DB.prepare(sql).bind(...binds).all<Issue>();
  const rows = result.results ?? [];
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? String(data.at(-1)!.last_seen) : undefined;

  let enriched: (Issue & {
    hourly_errors?: ErrorTimelineBucket[];
    errors_24h?: number;
  })[] = data;

  if (includeTimeline) {
    const timelines = await queryIssuesErrorTimelines(
      env,
      data.map((issue) => issue.id),
      timelineHours,
    );
    enriched = data.map((issue) => ({
      ...issue,
      hourly_errors: timelines[issue.id] ?? [],
      errors_24h: errorsInTimeline(timelines[issue.id] ?? []),
    }));
  }

  if (environment) {
    const filtered: typeof enriched = [];
    for (const issue of enriched) {
      const event = await env.DB.prepare(
        `SELECT id FROM events
         WHERE issue_id = ? AND environment = ?
         ORDER BY timestamp DESC LIMIT 1`,
      )
        .bind(issue.id, environment)
        .first();
      if (event) filtered.push(issue);
    }
    return json({
      data: filtered,
      has_more: hasMore,
      cursor: nextCursor,
    });
  }

  return json({
    data: enriched,
    has_more: hasMore,
    cursor: nextCursor,
  });
}

function parseTimelineHours(url: URL): number {
  const hours = Number(url.searchParams.get("hours") ?? 24);
  if (!Number.isFinite(hours)) return 24;
  return Math.min(Math.max(Math.floor(hours), 1), 168);
}

async function getAppMetricsSummary(
  orgSlug: string,
  appSlug: string,
  url: URL,
  request: Request,
  env: Env,
): Promise<Response> {
  const auth = await authenticateOrgRequest(env.DB, orgSlug, request, env);
  if (auth instanceof Response) return auth;

  const app = await resolveAppId(env.DB, orgSlug, appSlug);
  if (!app) return errorResponse("Application not found", 404);

  const hours = parseTimelineHours(url);
  const summary = await queryAppMetricsSummary(env, app.app_id, hours);

  return json(summary);
}

async function getAppMetricsTimeline(
  orgSlug: string,
  appSlug: string,
  url: URL,
  request: Request,
  env: Env,
): Promise<Response> {
  const auth = await authenticateOrgRequest(env.DB, orgSlug, request, env);
  if (auth instanceof Response) return auth;

  const app = await resolveAppId(env.DB, orgSlug, appSlug);
  if (!app) return errorResponse("Application not found", 404);

  const hours = parseTimelineHours(url);
  const buckets = await queryAppErrorTimeline(env, app.app_id, hours);

  return json({
    buckets,
    hours,
    total: errorsInTimeline(buckets),
  });
}

async function getIssueMetricsTimeline(
  orgSlug: string,
  appSlug: string,
  issueId: string,
  url: URL,
  request: Request,
  env: Env,
): Promise<Response> {
  const auth = await authenticateOrgRequest(env.DB, orgSlug, request, env);
  if (auth instanceof Response) return auth;

  const app = await resolveAppId(env.DB, orgSlug, appSlug);
  if (!app) return errorResponse("Application not found", 404);

  const issue = await env.DB.prepare("SELECT id FROM issues WHERE id = ? AND app_id = ?")
    .bind(issueId, app.app_id)
    .first();
  if (!issue) return errorResponse("Issue not found", 404);

  const hours = parseTimelineHours(url);
  const buckets = await queryIssueErrorTimeline(env, issueId, hours);

  return json({
    issue_id: issueId,
    buckets,
    hours,
    total: errorsInTimeline(buckets),
  });
}

async function listOrgIssues(
  orgSlug: string,
  url: URL,
  request: Request,
  env: Env,
): Promise<Response> {
  const auth = await authenticateOrgRequest(env.DB, orgSlug, request, env);
  if (auth instanceof Response) return auth;

  const appsParam = url.searchParams.get("app");
  const appSlugs = appsParam?.split(",").filter(Boolean) ?? [];
  const { status, limit, cursor } = parseListParams(url);
  const includeTimeline = url.searchParams.get("include_timeline") === "1";
  const timelineHours = parseTimelineHours(url);

  let sql = `
    SELECT i.*, a.slug AS app_slug FROM issues i
    JOIN applications a ON a.id = i.app_id
    WHERE i.org_id = ?
  `;
  const binds: unknown[] = [auth.org.id];

  if (status !== "all") {
    sql += " AND i.status = ?";
    binds.push(status);
  }
  if (appSlugs.length > 0) {
    sql += ` AND a.slug IN (${appSlugs.map(() => "?").join(",")})`;
    binds.push(...appSlugs);
  }
  if (cursor) {
    sql += " AND i.last_seen < ?";
    binds.push(Number(cursor));
  }

  sql += " ORDER BY i.last_seen DESC LIMIT ?";
  binds.push(limit + 1);

  const result = await env.DB.prepare(sql).bind(...binds).all<Issue & { app_slug: string }>();
  const rows = result.results ?? [];
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;

  let enriched: (Issue & {
    app_slug: string;
    hourly_errors?: ErrorTimelineBucket[];
    errors_24h?: number;
  })[] = data;

  if (includeTimeline) {
    const timelines = await queryIssuesErrorTimelines(
      env,
      data.map((issue) => issue.id),
      timelineHours,
    );
    enriched = data.map((issue) => ({
      ...issue,
      hourly_errors: timelines[issue.id] ?? [],
      errors_24h: errorsInTimeline(timelines[issue.id] ?? []),
    }));
  }

  return json({
    data: enriched,
    has_more: hasMore,
    cursor: hasMore ? String(data.at(-1)!.last_seen) : undefined,
  });
}

async function getIssue(
  orgSlug: string,
  appSlug: string,
  issueId: string,
  url: URL,
  request: Request,
  env: Env,
): Promise<Response> {
  const auth = await authenticateOrgRequest(env.DB, orgSlug, request, env);
  if (auth instanceof Response) return auth;

  const app = await resolveAppId(env.DB, orgSlug, appSlug);
  if (!app) return errorResponse("Application not found", 404);

  const issue = await env.DB.prepare(
    "SELECT * FROM issues WHERE id = ? AND app_id = ?",
  )
    .bind(issueId, app.app_id)
    .first<Issue>();

  if (!issue) return errorResponse("Issue not found", 404);

  const eventLimit = Math.min(Number(url.searchParams.get("event_limit") ?? 20), 50);
  const timelineHours = parseTimelineHours(url);

  const [events, hourlyErrors] = await Promise.all([
    env.DB.prepare(
      `SELECT id, org_id, app_id, issue_id, r2_key, timestamp, environment, release,
              platform, level, message, request_url, user_id, client_id,
              client_ip, runtime, os_name, os_version, browser_name, browser_version,
              device, locale, user_agent
       FROM events WHERE issue_id = ? ORDER BY timestamp DESC LIMIT ?`,
    )
      .bind(issueId, eventLimit)
      .all<EventIndex>(),
    queryIssueErrorTimeline(env, issueId, timelineHours),
  ]);

  return json({
    issue,
    events: events.results ?? [],
    hourly_errors: hourlyErrors,
    errors_24h: errorsInTimeline(hourlyErrors),
  });
}

async function getEvent(
  orgSlug: string,
  appSlug: string,
  eventId: string,
  request: Request,
  env: Env,
): Promise<Response> {
  const auth = await authenticateOrgRequest(env.DB, orgSlug, request, env);
  if (auth instanceof Response) return auth;

  const app = await resolveAppId(env.DB, orgSlug, appSlug);
  if (!app) return errorResponse("Application not found", 404);

  const index = await env.DB.prepare(
    "SELECT * FROM events WHERE id = ? AND app_id = ?",
  )
    .bind(eventId, app.app_id)
    .first<EventIndex>();

  if (!index) return errorResponse("Event not found", 404);

  if (!env.ERRORS) {
    return json({ index, payload: null });
  }

  const object = await env.ERRORS.get(index.r2_key);
  if (!object) {
    return json({ index, payload: null });
  }

  const payload = (await object.json()) as ErrorEvent;
  return json({ index, payload });
}

const ISSUE_STATUSES: IssueStatus[] = ["unresolved", "resolved", "ignored"];
const ISSUE_ID_RE = /^issue_[a-f0-9]+$/;

function parseIssueStatus(raw: unknown): IssueStatus | null {
  if (typeof raw !== "string" || !ISSUE_STATUSES.includes(raw as IssueStatus)) {
    return null;
  }
  return raw as IssueStatus;
}

async function bulkPatchIssues(
  orgSlug: string,
  appSlug: string,
  request: Request,
  env: Env,
): Promise<Response> {
  const auth = await authenticateOrgRequest(env.DB, orgSlug, request, env);
  if (auth instanceof Response) return auth;

  const app = await resolveAppId(env.DB, orgSlug, appSlug);
  if (!app) return errorResponse("Application not found", 404);

  const body = (await request.json()) as { issue_ids?: unknown; status?: unknown };
  const status = parseIssueStatus(body.status);
  if (!status) {
    return errorResponse("status must be unresolved, resolved, or ignored", 400);
  }

  if (!Array.isArray(body.issue_ids) || body.issue_ids.length === 0) {
    return errorResponse("issue_ids must be a non-empty array", 400);
  }
  if (body.issue_ids.length > 100) {
    return errorResponse("issue_ids must contain at most 100 items", 400);
  }

  const issueIds = body.issue_ids as unknown[];
  if (!issueIds.every((id) => typeof id === "string" && ISSUE_ID_RE.test(id))) {
    return errorResponse("invalid issue id in issue_ids", 400);
  }

  const uniqueIds = [...new Set(issueIds as string[])];
  const placeholders = uniqueIds.map(() => "?").join(", ");
  await env.DB.prepare(
    `UPDATE issues SET status = ? WHERE app_id = ? AND id IN (${placeholders})`,
  )
    .bind(status, app.app_id, ...uniqueIds)
    .run();

  const result = await env.DB.prepare(
    `SELECT id FROM issues WHERE app_id = ? AND id IN (${placeholders})`,
  )
    .bind(app.app_id, ...uniqueIds)
    .all<{ id: string }>();

  const updatedIds = (result.results ?? []).map((row) => row.id);

  return json({ updated: updatedIds.length, issue_ids: updatedIds, status });
}

async function patchIssue(
  orgSlug: string,
  appSlug: string,
  issueId: string,
  request: Request,
  env: Env,
): Promise<Response> {
  const auth = await authenticateOrgRequest(env.DB, orgSlug, request, env);
  if (auth instanceof Response) return auth;

  const app = await resolveAppId(env.DB, orgSlug, appSlug);
  if (!app) return errorResponse("Application not found", 404);

  const body = (await request.json()) as { status?: unknown };
  const status = parseIssueStatus(body.status);
  if (!status) {
    return errorResponse("status must be unresolved, resolved, or ignored", 400);
  }

  if (!ISSUE_ID_RE.test(issueId)) {
    return errorResponse("invalid issue id", 400);
  }

  const existing = await env.DB.prepare(
    "SELECT id FROM issues WHERE id = ? AND app_id = ?",
  )
    .bind(issueId, app.app_id)
    .first();

  if (!existing) return errorResponse("Issue not found", 404);

  await env.DB.prepare("UPDATE issues SET status = ? WHERE id = ? AND app_id = ?")
    .bind(status, issueId, app.app_id)
    .run();

  const issue = await env.DB.prepare("SELECT * FROM issues WHERE id = ?")
    .bind(issueId)
    .first<Issue>();

  return json({ issue });
}
