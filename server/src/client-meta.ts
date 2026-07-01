import type { ClientMeta, ErrorEvent, EventContexts } from "@wogger/types";
import {
  deviceLabel,
  isBrowserPlatform,
  localeFromAcceptLanguage,
  parseUserAgent,
} from "@wogger/types";

const CF_HEADERS = {
  ip: "cf-connecting-ip",
  country: "cf-ipcountry",
  region: "cf-region",
  city: "cf-city",
} as const;

function header(
  headers: Record<string, string> | Headers | undefined,
  name: string,
): string | undefined {
  if (!headers) return undefined;
  if (headers instanceof Headers) {
    const v = headers.get(name);
    return v && v.trim() ? v.trim() : undefined;
  }
  const lower = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === lower && value.trim()) return value.trim();
  }
  return undefined;
}

function mergeContexts(
  base: EventContexts | undefined,
  patch: EventContexts,
): EventContexts {
  const out: EventContexts = { ...(base ?? {}) };
  for (const [key, value] of Object.entries(patch)) {
    if (value && typeof value === "object") {
      out[key] = { ...(out[key] as Record<string, unknown> | undefined), ...value };
    }
  }
  return out;
}

function geoFromHeaders(headers: Record<string, string> | Headers): EventContexts["client"] {
  const country = header(headers, CF_HEADERS.country);
  const region = header(headers, CF_HEADERS.region);
  const city = header(headers, CF_HEADERS.city);
  if (!country && !region && !city) return undefined;
  return { geo: { country, region, city } };
}

function ipFromHeaders(headers: Record<string, string> | Headers): string | undefined {
  return (
    header(headers, CF_HEADERS.ip) ??
    header(headers, "x-forwarded-for")?.split(",")[0]?.trim() ??
    header(headers, "x-real-ip")
  );
}

/** Merge SDK contexts, original request headers, and ingest request (browser direct). */
export function enrichClientMeta(
  event: ErrorEvent,
  ingestRequest: Request,
): { event: ErrorEvent; meta: ClientMeta } {
  const originalHeaders = event.request?.headers ?? {};
  const ingestHeaders = ingestRequest.headers;

  const userAgent =
    header(originalHeaders, "user-agent") ?? ingestHeaders.get("user-agent") ?? null;

  let contexts = mergeContexts(event.contexts, {});

  const clientIp =
    contexts.client?.ip ??
    ipFromHeaders(originalHeaders) ??
    (isBrowserPlatform(event.platform) ? ipFromHeaders(ingestHeaders) : undefined) ??
    null;

  const clientGeo =
    contexts.client?.geo ?? geoFromHeaders(originalHeaders)?.geo ?? geoFromHeaders(ingestHeaders)?.geo;

  contexts = mergeContexts(contexts, {
    client: {
      ...(clientIp ? { ip: clientIp } : {}),
      ...(clientGeo ? { geo: clientGeo } : {}),
    },
  });

  if (!contexts.runtime?.name && event.platform) {
    contexts = mergeContexts(contexts, {
      runtime: { name: event.platform },
    });
  }

  const parsed = parseUserAgent(userAgent ?? "");
  if (!contexts.os?.name && parsed.os) contexts = mergeContexts(contexts, { os: parsed.os });
  if (!contexts.browser?.name && parsed.browser) {
    contexts = mergeContexts(contexts, { browser: parsed.browser });
  }
  if (!contexts.device?.type && parsed.device) {
    contexts = mergeContexts(contexts, { device: parsed.device });
  }

  const locale =
    localeFromAcceptLanguage(originalHeaders) ??
    localeFromAcceptLanguage(ingestHeaders) ??
    null;

  const enriched: ErrorEvent = {
    ...event,
    client_id: contexts.client?.id ?? event.client_id,
    contexts,
    request: event.request
      ? {
          ...event.request,
          headers: {
            ...event.request.headers,
            ...(userAgent ? { "user-agent": userAgent } : {}),
          },
        }
      : event.request,
  };

  const meta: ClientMeta = {
    client_id: contexts.client?.id ?? event.client_id ?? null,
    client_ip: clientIp,
    runtime: contexts.runtime?.name ?? event.platform ?? null,
    os_name: contexts.os?.name ?? null,
    os_version: contexts.os?.version ?? null,
    browser_name: contexts.browser?.name ?? null,
    browser_version: contexts.browser?.version ?? null,
    device: deviceLabel(contexts.device),
    locale,
    user_agent: userAgent ? userAgent.slice(0, 512) : null,
  };

  return { event: enriched, meta };
}
