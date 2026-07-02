import type { Application, Organization } from "@wogger/types";
import { isAccessEnabled, requireAccess } from "./access";
import {
  errorsInTimeline,
  parseTimelineHours,
  queryAppsErrorTimelines,
  queryOrgErrorTimeline,
  queryOrgStats,
} from "./metrics";
import {
  authenticateOrgRequest,
  buildDsn,
  errorResponse,
  generateKey,
  hashToken,
  id,
  json,
  nowMs,
  resolveOrgBySlug,
  type Env,
} from "./lib";

export async function handleAdmin(
  request: Request,
  env: Env,
  path: string,
): Promise<Response | null> {
  try {
    if (request.method === "GET" && path === "/api/setup") {
      return getSetup(env);
    }

    if (request.method === "POST" && path === "/api/setup") {
      return bootstrapSetup(request, env);
    }

    if (request.method === "POST" && path === "/api/orgs") {
      return createOrg(request, env);
    }

    const orgMatch = path.match(/^\/api\/orgs\/([^/]+)(?:\/(.*))?$/);
    if (!orgMatch) return null;

    const orgSlug = decodeURIComponent(orgMatch[1]!);
    const rest = orgMatch[2] ?? "";

    if (request.method === "GET" && rest === "apps") {
      return listApps(orgSlug, request, env);
    }

    if (request.method === "POST" && rest === "apps") {
      return createApp(orgSlug, request, env);
    }

    const appMatch = rest.match(/^apps\/([^/]+)(?:\/(.*))?$/);
    if (appMatch) {
      const appSlug = decodeURIComponent(appMatch[1]!);
      const appRest = appMatch[2] ?? "";

      if (request.method === "PATCH" && appRest === "") {
        return updateApp(orgSlug, appSlug, request, env);
      }

      if (request.method === "POST" && appRest === "rotate-dsn") {
        return rotateDsn(orgSlug, appSlug, request, env);
      }
    }

    return null;
  } catch (err) {
    console.error(err);
    return errorResponse("Internal server error", 500);
  }
}

async function getSetup(env: Env): Promise<Response> {
  const org = await env.DB.prepare(
    "SELECT * FROM organizations ORDER BY created_at ASC LIMIT 1",
  ).first<Organization>();

  if (!org) {
    return json({
      ready: false,
      org: null,
      app: null,
      access_enabled: isAccessEnabled(env),
    });
  }

  const app = await env.DB.prepare(
    `SELECT id, org_id, slug, name, platform, dsn_public_key, retention_days,
            sample_rate, rate_limit_rpm, status, created_at
     FROM applications WHERE org_id = ? ORDER BY created_at ASC LIMIT 1`,
  )
    .bind(org.id)
    .first<Omit<Application, "dsn_secret_key">>();

  return json({
    ready: true,
    org,
    app: app ?? null,
    access_enabled: isAccessEnabled(env),
  });
}

async function bootstrapSetup(request: Request, env: Env): Promise<Response> {
  const identity = await requireAccess(request, env);
  if (identity instanceof Response) return identity;

  const existing = await env.DB.prepare(
    "SELECT id FROM organizations LIMIT 1",
  ).first();

  if (existing) {
    return errorResponse("Setup already completed", 409);
  }

  const body = (await request.json()) as {
    org?: { slug?: string; name?: string };
    app?: { slug?: string; name?: string; platform?: string };
  };

  if (!body.org?.slug || !body.org?.name || !body.app?.slug || !body.app?.name) {
    return errorResponse("org and app slug/name are required", 400);
  }

  const orgId = id("org");
  const appId = id("app");
  const createdAt = nowMs();
  const apiToken = generateKey(24);
  const tokenHash = await hashToken(apiToken);
  const publicKey = generateKey(12);
  const secretKey = generateKey(24);
  const host = env.INGEST_HOST ?? "localhost:8787";
  const dsn = buildDsn(host, publicKey, body.org.slug, body.app.slug);

  const batch = [
    env.DB.prepare(
      "INSERT INTO organizations (id, slug, name, created_at) VALUES (?, ?, ?, ?)",
    ).bind(orgId, body.org.slug, body.org.name, createdAt),
    env.DB.prepare(
      "INSERT INTO org_api_tokens (id, org_id, token_hash, name, created_at) VALUES (?, ?, ?, ?, ?)",
    ).bind(id("tok"), orgId, tokenHash, "default", createdAt),
    env.DB.prepare(
      `INSERT INTO applications
        (id, org_id, slug, name, platform, dsn_public_key, dsn_secret_key,
         retention_days, sample_rate, rate_limit_rpm, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
    ).bind(
      appId,
      orgId,
      body.app.slug,
      body.app.name,
      body.app.platform ?? null,
      publicKey,
      secretKey,
      90,
      1.0,
      1000,
      createdAt,
    ),
  ];

  if (identity) {
    batch.push(
      env.DB.prepare(
        `INSERT INTO org_members (id, org_id, user_id, role, created_at)
         VALUES (?, ?, ?, 'owner', ?)`,
      ).bind(id("mem"), orgId, identity.sub, createdAt),
    );
  }

  await env.DB.batch(batch);

  const org: Organization = {
    id: orgId,
    slug: body.org.slug,
    name: body.org.name,
    created_at: createdAt,
  };

  const app: Omit<Application, "dsn_secret_key"> = {
    id: appId,
    org_id: orgId,
    slug: body.app.slug,
    name: body.app.name,
    platform: body.app.platform ?? null,
    dsn_public_key: publicKey,
    retention_days: 90,
    sample_rate: 1.0,
    rate_limit_rpm: 1000,
    status: "active",
    created_at: createdAt,
  };

  return json(
    { org, app, api_token: apiToken, dsn, dsn_secret_key: secretKey },
    { status: 201 },
  );
}

async function createOrg(request: Request, env: Env): Promise<Response> {
  const identity = await requireAccess(request, env);
  if (identity instanceof Response) return identity;

  const body = (await request.json()) as {
    slug?: string;
    name?: string;
    api_token?: string;
  };

  if (!body.slug || !body.name) {
    return errorResponse("slug and name are required", 400);
  }

  const orgId = id("org");
  const createdAt = nowMs();
  const apiToken = body.api_token ?? generateKey(24);
  const tokenHash = await hashToken(apiToken);

  const batch = [
    env.DB.prepare(
      "INSERT INTO organizations (id, slug, name, created_at) VALUES (?, ?, ?, ?)",
    ).bind(orgId, body.slug, body.name, createdAt),
    env.DB.prepare(
      "INSERT INTO org_api_tokens (id, org_id, token_hash, name, created_at) VALUES (?, ?, ?, ?, ?)",
    ).bind(id("tok"), orgId, tokenHash, "default", createdAt),
  ];

  if (identity) {
    batch.push(
      env.DB.prepare(
        `INSERT INTO org_members (id, org_id, user_id, role, created_at)
         VALUES (?, ?, ?, 'owner', ?)`,
      ).bind(id("mem"), orgId, identity.sub, createdAt),
    );
  }

  await env.DB.batch(batch);

  const org: Organization = {
    id: orgId,
    slug: body.slug,
    name: body.name,
    created_at: createdAt,
  };

  return json({ org, api_token: apiToken }, { status: 201 });
}

async function listApps(
  orgSlug: string,
  request: Request,
  env: Env,
): Promise<Response> {
  const auth = await authenticateOrgRequest(env.DB, orgSlug, request, env);
  if (auth instanceof Response) return auth;

  const url = new URL(request.url);
  const includeTimeline = url.searchParams.get("include_timeline") === "1";
  const includeSummary = url.searchParams.get("include_summary") === "1";
  const timelineHours = parseTimelineHours(url.searchParams.get("hours"));

  const apps = await env.DB.prepare(
    `SELECT id, org_id, slug, name, platform, dsn_public_key, retention_days,
            sample_rate, rate_limit_rpm, status, created_at
     FROM applications WHERE org_id = ? ORDER BY created_at DESC`,
  )
    .bind(auth.org.id)
    .all<Omit<Application, "dsn_secret_key">>();

  const host = env.INGEST_HOST ?? "localhost:8787";
  const data = (apps.results ?? []).map((app) => ({
    ...app,
    dsn: buildDsn(host, app.dsn_public_key, orgSlug, app.slug),
  }));

  if (!includeTimeline) {
    return json({ data });
  }

  const timelines = await queryAppsErrorTimelines(
    env,
    data.map((app) => app.id),
    timelineHours,
  );
  const enriched = data.map((app) => ({
    ...app,
    hourly_errors: timelines[app.id] ?? [],
    errors_24h: errorsInTimeline(timelines[app.id] ?? []),
  }));

  if (!includeSummary) {
    return json({ data: enriched, hours: timelineHours });
  }

  const [timeline, stats] = await Promise.all([
    queryOrgErrorTimeline(env, auth.org.id, timelineHours),
    queryOrgStats(env, auth.org.id),
  ]);

  return json({
    data: enriched,
    hours: timelineHours,
    summary: {
      errors_24h: errorsInTimeline(timeline),
      active_apps: stats.active_apps,
      unresolved_issues: stats.unresolved_issues,
      timeline,
    },
  });
}

async function createApp(
  orgSlug: string,
  request: Request,
  env: Env,
): Promise<Response> {
  const auth = await authenticateOrgRequest(env.DB, orgSlug, request, env);
  if (auth instanceof Response) return auth;

  const body = (await request.json()) as {
    slug?: string;
    name?: string;
    platform?: string;
    sample_rate?: number;
    retention_days?: number;
  };

  if (!body.slug || !body.name) {
    return errorResponse("slug and name are required", 400);
  }

  const appId = id("app");
  const publicKey = generateKey(12);
  const secretKey = generateKey(24);
  const createdAt = nowMs();
  const host = env.INGEST_HOST ?? "localhost:8787";
  const dsn = buildDsn(host, publicKey, orgSlug, body.slug);

  await env.DB.prepare(
    `INSERT INTO applications
      (id, org_id, slug, name, platform, dsn_public_key, dsn_secret_key,
       retention_days, sample_rate, rate_limit_rpm, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
  )
    .bind(
      appId,
      auth.org.id,
      body.slug,
      body.name,
      body.platform ?? null,
      publicKey,
      secretKey,
      body.retention_days ?? 90,
      body.sample_rate ?? 1.0,
      1000,
      createdAt,
    )
    .run();

  return json(
    {
      app: {
        id: appId,
        org_id: auth.org.id,
        slug: body.slug,
        name: body.name,
        platform: body.platform ?? null,
        dsn_public_key: publicKey,
        retention_days: body.retention_days ?? 90,
        sample_rate: body.sample_rate ?? 1.0,
        rate_limit_rpm: 1000,
        status: "active",
        created_at: createdAt,
      },
      dsn,
      dsn_secret_key: secretKey,
    },
    { status: 201 },
  );
}

async function updateApp(
  orgSlug: string,
  appSlug: string,
  request: Request,
  env: Env,
): Promise<Response> {
  const auth = await authenticateOrgRequest(env.DB, orgSlug, request, env);
  if (auth instanceof Response) return auth;

  const body = (await request.json()) as {
    sample_rate?: number;
    retention_days?: number;
    status?: "active" | "paused";
    name?: string;
  };

  const app = await env.DB.prepare(
    `SELECT a.* FROM applications a
     JOIN organizations o ON o.id = a.org_id
     WHERE o.slug = ? AND a.slug = ?`,
  )
    .bind(orgSlug, appSlug)
    .first<Application>();

  if (!app) return errorResponse("Application not found", 404);

  const sampleRate = body.sample_rate ?? app.sample_rate;
  const retentionDays = body.retention_days ?? app.retention_days;
  const status = body.status ?? app.status;
  const name = body.name ?? app.name;

  await env.DB.prepare(
    `UPDATE applications
     SET sample_rate = ?, retention_days = ?, status = ?, name = ?
     WHERE id = ?`,
  )
    .bind(sampleRate, retentionDays, status, name, app.id)
    .run();

  return json({
    app: {
      ...app,
      sample_rate: sampleRate,
      retention_days: retentionDays,
      status,
      name,
    },
  });
}

async function rotateDsn(
  orgSlug: string,
  appSlug: string,
  request: Request,
  env: Env,
): Promise<Response> {
  const auth = await authenticateOrgRequest(env.DB, orgSlug, request, env);
  if (auth instanceof Response) return auth;

  const org = await resolveOrgBySlug(env.DB, orgSlug);
  if (!org) return errorResponse("Organization not found", 404);

  const app = await env.DB.prepare(
    `SELECT * FROM applications WHERE org_id = ? AND slug = ?`,
  )
    .bind(org.id, appSlug)
    .first<Application>();

  if (!app) return errorResponse("Application not found", 404);

  const secretKey = generateKey(24);
  await env.DB.prepare("UPDATE applications SET dsn_secret_key = ? WHERE id = ?")
    .bind(secretKey, app.id)
    .run();

  const host = env.INGEST_HOST ?? "localhost:8787";
  const dsn = buildDsn(host, app.dsn_public_key, orgSlug, appSlug);

  return json({ dsn, dsn_secret_key: secretKey });
}
