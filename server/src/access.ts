import { createRemoteJWKSet, jwtVerify } from "jose";

export interface AccessEnv {
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
}

export interface AccessIdentity {
  sub: string;
  email?: string;
}

export function isAccessEnabled(env: AccessEnv): boolean {
  return Boolean(env.ACCESS_TEAM_DOMAIN?.trim() && env.ACCESS_AUD?.trim());
}

function normalizeTeamDomain(raw: string): string {
  const trimmed = raw.trim();
  return trimmed.includes(".") ? trimmed : `${trimmed}.cloudflareaccess.com`;
}

let cachedJwksTeam: string | null = null;
let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getJwks(teamDomain: string) {
  if (cachedJwksTeam !== teamDomain) {
    cachedJwks = createRemoteJWKSet(
      new URL(`https://${teamDomain}/cdn-cgi/access/certs`),
    );
    cachedJwksTeam = teamDomain;
  }
  return cachedJwks!;
}

function accessError(message: string, status: number): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * When Zero Trust is configured, require a valid Cf-Access-Jwt-Assertion.
 * When not configured, returns null (no auth).
 */
export async function requireAccess(
  request: Request,
  env: AccessEnv,
): Promise<AccessIdentity | null | Response> {
  if (!isAccessEnabled(env)) return null;

  const token =
    request.headers.get("Cf-Access-Jwt-Assertion") ??
    request.headers.get("CF-Access-Jwt-Assertion");

  if (!token) {
    return accessError("Unauthorized", 401);
  }

  try {
    const teamDomain = normalizeTeamDomain(env.ACCESS_TEAM_DOMAIN!);
    const { payload } = await jwtVerify(token, getJwks(teamDomain), {
      audience: env.ACCESS_AUD,
    });

    if (!payload.sub) {
      return accessError("Unauthorized", 401);
    }

    return {
      sub: payload.sub,
      email: typeof payload.email === "string" ? payload.email : undefined,
    };
  } catch {
    return accessError("Unauthorized", 401);
  }
}
