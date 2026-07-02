import type { ClientMeta, ErrorEvent } from "@wogger/types";
import {
  EnvelopeError,
  normalizeEvent,
  parseEnvelope,
  sanitizeEvent,
  validateEnvelopeSize,
} from "./envelope";
import {
  computeFingerprint,
  deriveCulprit,
  deriveIssueTitle,
} from "./fingerprint";
import { enrichClientMeta } from "./client-meta";
import { hourBucketTs, recordHourlyStats } from "./metrics";
import {
  buildR2Key,
  errorResponse,
  json,
  resolveAppBySlugs,
  timingSafeEqual,
  type AppRow,
  type Env,
} from "./lib";

export async function handleIngest(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  path: string,
): Promise<Response | null> {
  const match = path.match(/^\/api\/([^/]+)\/([^/]+)\/store\/?$/);
  if (request.method !== "POST" || !match) return null;

  const orgSlug = decodeURIComponent(match[1]!);
  const appSlug = decodeURIComponent(match[2]!);

  try {
    const app = await lookupApp(env, orgSlug, appSlug);
    if (!app) return errorResponse("Application not found", 404);

    const authHeader = request.headers.get("X-Wogger-Auth") ?? "";
    if (!(await timingSafeEqual(authHeader, app.dsn_secret_key))) {
      return errorResponse("Unauthorized", 401);
    }

    const body = await request.text();
    validateEnvelopeSize(body);

    const { metadata, event: rawEvent } = parseEnvelope(body);

    if (app.sample_rate < 1 && Math.random() > app.sample_rate) {
      return json({ sampled: false, app_id: app.id }, { status: 202 });
    }

    const eventId = metadata.event_id ?? crypto.randomUUID();
    const normalized = normalizeEvent(rawEvent, eventId, {
      org_id: app.org_id,
      org_slug: app.org_slug,
      id: app.id,
      slug: app.slug,
    });
    const { event, meta } = enrichClientMeta(
      sanitizeEvent(normalized),
      request,
    );

    const timestamp = new Date(event.timestamp);
    const tsMs = timestamp.getTime();
    const fingerprint = await computeFingerprint(app.id, event);
    const issueId = `issue_${fingerprint.slice(0, 16)}`;
    const r2Key = buildR2Key(app.org_id, app.id, eventId, timestamp);

    ctx.waitUntil(
      persistEvent(env, app, event, meta, {
        eventId,
        issueId,
        fingerprint,
        r2Key,
        tsMs,
      }),
    );

    return json({ event_id: eventId, app_id: app.id }, { status: 202 });
  } catch (err) {
    if (err instanceof EnvelopeError) {
      return errorResponse(err.message, err.status);
    }
    console.error(err);
    return errorResponse("Internal server error", 500);
  }
}

async function lookupApp(
  env: Env,
  orgSlug: string,
  appSlug: string,
): Promise<AppRow | null> {
  const cacheKey = `${orgSlug}:${appSlug}`;
  if (env.APP_CACHE) {
    const cached = await env.APP_CACHE.get(cacheKey, "json");
    if (cached) return cached as AppRow;
  }

  const app = await resolveAppBySlugs(env.DB, orgSlug, appSlug);
  if (app && env.APP_CACHE) {
    await env.APP_CACHE.put(cacheKey, JSON.stringify(app), {
      expirationTtl: 60,
    });
  }
  return app;
}

interface PersistArgs {
  eventId: string;
  issueId: string;
  fingerprint: string;
  r2Key: string;
  tsMs: number;
}

async function persistEvent(
  env: Env,
  app: AppRow,
  event: ErrorEvent,
  meta: ClientMeta,
  args: PersistArgs,
): Promise<void> {
  const title = deriveIssueTitle(event);
  const culprit = deriveCulprit(event);
  const level = event.level ?? "error";
  const userKey = event.user_id ?? meta.client_id ?? null;

  const writes: Promise<unknown>[] = [];

  if (env.ERRORS) {
    writes.push(env.ERRORS.put(args.r2Key, JSON.stringify(event)));
  }

  const batch: D1PreparedStatement[] = [
    env.DB.prepare(
      `INSERT INTO issues
        (id, org_id, app_id, fingerprint, title, culprit, level, first_seen, last_seen, event_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
       ON CONFLICT (app_id, fingerprint) DO UPDATE SET
         last_seen = excluded.last_seen,
         event_count = event_count + 1,
         title = excluded.title,
         culprit = excluded.culprit,
         level = excluded.level,
         status = CASE WHEN status = 'resolved' THEN 'unresolved' ELSE status END`,
    ).bind(
      args.issueId,
      app.org_id,
      app.id,
      args.fingerprint,
      title,
      culprit,
      level,
      args.tsMs,
      args.tsMs,
    ),
    env.DB.prepare(
      `INSERT INTO events
        (id, org_id, app_id, issue_id, r2_key, timestamp, environment, release,
         platform, level, message, request_url, user_id, client_id,
         client_ip, runtime, os_name, os_version, browser_name, browser_version,
         device, locale, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      args.eventId,
      app.org_id,
      app.id,
      args.issueId,
      args.r2Key,
      args.tsMs,
      event.environment ?? null,
      event.release ?? null,
      event.platform ?? null,
      level,
      event.message ?? null,
      event.request?.url ?? null,
      event.user_id ?? null,
      meta.client_id,
      meta.client_ip,
      meta.runtime,
      meta.os_name,
      meta.os_version,
      meta.browser_name,
      meta.browser_version,
      meta.device,
      meta.locale,
      meta.user_agent,
    ),
  ];

  if (userKey) {
    batch.push(
      env.DB.prepare(
        `INSERT OR IGNORE INTO issue_users (issue_id, user_key) VALUES (?, ?)`,
      ).bind(args.issueId, userKey),
    );
  }

  batch.push(
    env.DB.prepare(
      `UPDATE issues SET user_count = (
         SELECT COUNT(*) FROM issue_users WHERE issue_id = ?
       ) WHERE id = ?`,
    ).bind(args.issueId, args.issueId),
  );

  batch.push(...recordHourlyStats(env, app.id, args.issueId, hourBucketTs(args.tsMs)));

  writes.push(env.DB.batch(batch));

  await Promise.all(writes);
}
