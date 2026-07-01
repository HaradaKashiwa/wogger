import type { Application, ErrorEvent, Organization } from "@wogger/types";
import type { AccessEnv, AccessIdentity } from "./access";
import { requireAccess } from "./access";

export interface Env extends AccessEnv {
  DB: D1Database;
  ERRORS?: R2Bucket;
  APP_CACHE?: KVNamespace;
  WOGGER_METRICS?: AnalyticsEngineDataset;
  INGEST_HOST?: string;
  ASSETS: Fetcher;
}

export interface AppRow extends Omit<Application, "dsn_secret_key"> {
  org_slug: string;
  dsn_secret_key: string;
}

export interface ParsedEnvelope {
  metadata: {
    event_id?: string;
    sent_at?: string;
    sdk?: { name: string; version: string };
  };
  event: ErrorEvent;
}

export type JsonResponse = Response;

export function json(data: unknown, init: ResponseInit = {}): JsonResponse {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Allow-Methods", "GET, POST, PATCH, OPTIONS");
  headers.set(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, X-Wogger-Auth, Cf-Access-Jwt-Assertion",
  );
  return new Response(JSON.stringify(data), { ...init, headers });
}

export function errorResponse(
  message: string,
  status: number,
  extra?: Record<string, unknown>,
): JsonResponse {
  return json({ error: message, ...extra }, { status });
}

export function corsPreflight(): Response {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
      "Access-Control-Allow-Headers":
        "Content-Type, Authorization, X-Wogger-Auth, Cf-Access-Jwt-Assertion",
    },
  });
}

export function nowMs(): number {
  return Date.now();
}

export function id(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
}

export async function hashToken(token: string): Promise<string> {
  const data = new TextEncoder().encode(token);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function timingSafeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const bufA = enc.encode(a);
  const bufB = enc.encode(b);
  if (bufA.byteLength !== bufB.byteLength) return false;
  return crypto.subtle.timingSafeEqual(bufA, bufB);
}


export async function resolveOrgBySlug(
  db: D1Database,
  orgSlug: string,
): Promise<Organization | null> {
  return db
    .prepare("SELECT * FROM organizations WHERE slug = ?")
    .bind(orgSlug)
    .first<Organization>();
}

export async function resolveAppBySlugs(
  db: D1Database,
  orgSlug: string,
  appSlug: string,
): Promise<AppRow | null> {
  return db
    .prepare(
      `SELECT a.*, o.slug AS org_slug
       FROM applications a
       JOIN organizations o ON o.id = a.org_id
       WHERE o.slug = ? AND a.slug = ? AND a.status = 'active'`,
    )
    .bind(orgSlug, appSlug)
    .first<AppRow>();
}

export async function authenticateOrgRequest(
  db: D1Database,
  orgSlug: string,
  request: Request,
  env: Env,
): Promise<{ org: Organization; identity: AccessIdentity | null } | Response> {
  const org = await resolveOrgBySlug(db, orgSlug);
  if (!org) return errorResponse("Organization not found", 404);

  const identity = await requireAccess(request, env);
  if (identity instanceof Response) return identity;

  if (identity === null) {
    return { org, identity: null };
  }

  const member = await db
    .prepare(
      "SELECT role FROM org_members WHERE org_id = ? AND user_id = ?",
    )
    .bind(org.id, identity.sub)
    .first<{ role: string }>();

  if (!member) {
    return errorResponse("Forbidden", 403);
  }

  return { org, identity };
}

export function buildR2Key(
  orgId: string,
  appId: string,
  eventId: string,
  timestamp: Date,
): string {
  const yyyy = timestamp.getUTCFullYear();
  const mm = String(timestamp.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(timestamp.getUTCDate()).padStart(2, "0");
  return `${orgId}/${appId}/${yyyy}/${mm}/${dd}/${eventId}.json`;
}

export function buildDsn(
  host: string,
  publicKey: string,
  orgSlug: string,
  appSlug: string,
): string {
  return `https://${publicKey}@${host}/${orgSlug}/${appSlug}`;
}

export function generateKey(bytes = 16): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return [...arr].map((b) => b.toString(16).padStart(2, "0")).join("");
}
