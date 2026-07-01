import type { ErrorEvent, EventIndex, Issue } from "@wogger/types";
import {
  authenticateOrgRequest,
  corsPreflight,
  errorResponse,
  json,
  type Env,
} from "./lib";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") return corsPreflight();
    if (request.method !== "GET") return errorResponse("Method not allowed", 405);

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "");

    try {
      const orgIssuesMatch = path.match(/^\/api\/orgs\/([^/]+)\/issues$/);
      if (orgIssuesMatch) {
        return listOrgIssues(decodeURIComponent(orgIssuesMatch[1]!), url, request, env);
      }

      const appMatch = path.match(
        /^\/api\/orgs\/([^/]+)\/apps\/([^/]+)(?:\/(.*))?$/,
      );
      if (!appMatch) return errorResponse("Not found", 404);

      const orgSlug = decodeURIComponent(appMatch[1]!);
      const appSlug = decodeURIComponent(appMatch[2]!);
      const rest = appMatch[3] ?? "";

      if (rest === "issues") {
        return listAppIssues(orgSlug, appSlug, url, request, env);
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

      return errorResponse("Not found", 404);
    } catch (err) {
      console.error(err);
      return errorResponse("Internal server error", 500);
    }
  },
};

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

  if (environment) {
    // environment lives on events; filter issues that have recent matching events
    const filtered: Issue[] = [];
    for (const issue of data) {
      const event = await env.DB.prepare(
        `SELECT id FROM events
         WHERE issue_id = ? AND environment = ?
         ORDER BY timestamp DESC LIMIT 1`,
      )
        .bind(issue.id, environment)
        .first();
      if (event) filtered.push(issue);
    }
    return json({ data: filtered, has_more: hasMore, cursor: nextCursor });
  }

  return json({ data, has_more: hasMore, cursor: nextCursor });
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

  return json({
    data,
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
  const events = await env.DB.prepare(
    `SELECT id, org_id, app_id, issue_id, r2_key, timestamp, environment, release,
            platform, level, message, request_url, user_id
     FROM events WHERE issue_id = ? ORDER BY timestamp DESC LIMIT ?`,
  )
    .bind(issueId, eventLimit)
    .all<EventIndex>();

  return json({ issue, events: events.results ?? [] });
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
