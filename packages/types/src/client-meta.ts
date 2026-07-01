import type {
  BrowserContext,
  DeviceContext,
  EventContexts,
  OsContext,
} from "./index";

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

/** Best-effort UA parse when SDK did not send structured contexts. */
export function parseUserAgent(ua: string): {
  os?: OsContext;
  browser?: BrowserContext;
  device?: DeviceContext;
} {
  if (!ua.trim()) return {};

  const os: OsContext = {};
  const browser: BrowserContext = {};
  const device: DeviceContext = {};

  if (/iPhone|iPad|iPod/i.test(ua)) {
    os.name = "iOS";
    device.type = /iPad/i.test(ua) ? "tablet" : "mobile";
    device.family = /iPad/i.test(ua) ? "iPad" : "iPhone";
    const ver = ua.match(/OS (\d+[_.\d]*)/i);
    if (ver) os.version = ver[1]!.replace(/_/g, ".");
  } else if (/Android/i.test(ua)) {
    os.name = "Android";
    device.type = "mobile";
    const ver = ua.match(/Android (\d+(?:\.\d+)?)/i);
    if (ver) os.version = ver[1];
  } else if (/Windows NT/i.test(ua)) {
    os.name = "Windows";
    device.type = "desktop";
    const ver = ua.match(/Windows NT (\d+\.\d+)/i);
    if (ver) os.version = ver[1];
  } else if (/Mac OS X/i.test(ua)) {
    os.name = "macOS";
    device.type = "desktop";
    const ver = ua.match(/Mac OS X (\d+[_.\d]*)/i);
    if (ver) os.version = ver[1]!.replace(/_/g, ".");
  } else if (/Linux/i.test(ua)) {
    os.name = "Linux";
    device.type = "desktop";
  }

  if (/Edg\//i.test(ua)) {
    browser.name = "Edge";
    const ver = ua.match(/Edg\/(\d+(?:\.\d+)?)/i);
    if (ver) browser.version = ver[1];
  } else if (/Chrome\//i.test(ua) && !/Edg/i.test(ua)) {
    browser.name = "Chrome";
    const ver = ua.match(/Chrome\/(\d+(?:\.\d+)?)/i);
    if (ver) browser.version = ver[1];
  } else if (/Firefox\//i.test(ua)) {
    browser.name = "Firefox";
    const ver = ua.match(/Firefox\/(\d+(?:\.\d+)?)/i);
    if (ver) browser.version = ver[1];
  } else if (/Safari/i.test(ua) && !/Chrome/i.test(ua)) {
    browser.name = "Safari";
    const ver = ua.match(/Version\/(\d+(?:\.\d+)?)/i);
    if (ver) browser.version = ver[1];
  }

  if (/bot|crawl|spider/i.test(ua)) {
    device.type = "bot";
  }

  return {
    os: os.name ? os : undefined,
    browser: browser.name ? browser : undefined,
    device: device.type || device.family ? device : undefined,
  };
}

function geoFromHeaders(
  headers: Record<string, string> | Headers,
): EventContexts["client"] {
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

export function localeFromAcceptLanguage(
  headers: Record<string, string> | Headers,
): string | undefined {
  const accept = header(headers, "accept-language");
  if (!accept) return undefined;
  return accept.split(",")[0]?.split(";")[0]?.trim();
}

/** Build Sentry-style contexts from an HTTP request (any SDK / language). */
export function contextsFromRequest(
  request: Request,
  platform: string,
  options?: { language?: string; runtimeVersion?: string },
): EventContexts {
  const headers = request.headers;
  const ua = headers.get("user-agent") ?? "";
  const parsed = parseUserAgent(ua);

  return {
    runtime: {
      name: platform,
      version: options?.runtimeVersion,
      language: options?.language,
    },
    client: {
      ip: ipFromHeaders(headers),
      geo: geoFromHeaders(headers)?.geo,
    },
    ...(parsed.os ? { os: parsed.os } : {}),
    ...(parsed.browser ? { browser: parsed.browser } : {}),
    ...(parsed.device ? { device: parsed.device } : {}),
  };
}

export function deviceLabel(device?: DeviceContext): string | null {
  if (!device) return null;
  return device.model ?? device.name ?? device.family ?? device.type ?? null;
}

/** Generate a stable anonymous client ID for SDK init. */
export function generateClientId(): string {
  return `wg_${crypto.randomUUID()}`;
}

export function isBrowserPlatform(platform: string | undefined): boolean {
  if (!platform) return false;
  const p = platform.toLowerCase();
  return p === "browser" || p === "javascript" || p === "web";
}
