import type { ErrorEvent, ErrorLevel, EventContexts } from "@wogger/types";
import {
  contextsFromRequest,
  localeFromAcceptLanguage,
} from "@wogger/types";
import type { StackParser } from "./stack";
import { parseV8Stack } from "./stack";

export interface WoggerUser {
  id: string;
  email?: string;
  username?: string;
}

export interface RequestLike {
  url: string;
  method: string;
  headers: Headers | Record<string, string | null | undefined>;
}

export interface ExceptionContext {
  clientId: string;
  environment?: string;
  release?: string;
  platform?: string;
  language?: string;
  runtimeVersion?: string;
  request?: RequestLike;
  tags?: Record<string, string>;
  user?: WoggerUser;
  level?: ErrorLevel;
  contexts?: EventContexts;
  sdk: { name: string; version: string };
  stackParser?: StackParser;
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

function headerValue(headers: RequestLike["headers"], name: string): string {
  if (headers instanceof Headers) {
    return headers.get(name) ?? "";
  }
  const lower = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === lower) return value ?? "";
  }
  return "";
}

function toFetchHeaders(headers: RequestLike["headers"]): Headers {
  if (headers instanceof Headers) return headers;
  const out = new Headers();
  for (const [key, value] of Object.entries(headers)) {
    if (value != null) out.set(key, value);
  }
  return out;
}

export function exceptionToEvent(error: unknown, ctx: ExceptionContext): ErrorEvent {
  const err = error instanceof Error ? error : new Error(String(error));
  const platform = ctx.platform ?? "unknown";
  const stackParser = ctx.stackParser ?? parseV8Stack;

  let contexts: EventContexts = {
    client: { id: ctx.clientId },
    runtime: {
      name: platform,
      language: ctx.language,
      version: ctx.runtimeVersion,
    },
  };

  if (ctx.request) {
    const fetchHeaders = toFetchHeaders(ctx.request.headers);
    const pseudoRequest = new Request(ctx.request.url, {
      method: ctx.request.method,
      headers: fetchHeaders,
    });
    contexts = mergeContexts(contexts, contextsFromRequest(pseudoRequest, platform, {
      language: ctx.language,
      runtimeVersion: ctx.runtimeVersion,
    }));
    contexts = mergeContexts(contexts, { client: { id: ctx.clientId } });
    const locale = localeFromAcceptLanguage(fetchHeaders);
    if (locale) {
      contexts = mergeContexts(contexts, {
        runtime: { ...contexts.runtime, name: platform, language: ctx.language },
      });
    }
  }

  if (ctx.contexts) {
    contexts = mergeContexts(contexts, ctx.contexts);
  }

  const event: ErrorEvent = {
    event_id: crypto.randomUUID(),
    client_id: ctx.clientId,
    timestamp: new Date().toISOString(),
    platform,
    environment: ctx.environment,
    release: ctx.release,
    level: ctx.level ?? "error",
    message: err.message,
    exception: {
      type: err.name,
      value: err.message,
      stacktrace: stackParser(err.stack),
    },
    tags: {
      ...ctx.tags,
      "wogger.client_id": ctx.clientId,
    },
    contexts,
    sdk: ctx.sdk,
  };

  if (ctx.request) {
    event.request = {
      url: ctx.request.url,
      method: ctx.request.method,
      headers: {
        "user-agent": headerValue(ctx.request.headers, "user-agent"),
        "accept-language": headerValue(ctx.request.headers, "accept-language"),
        "cf-connecting-ip": headerValue(ctx.request.headers, "cf-connecting-ip"),
        "cf-ipcountry": headerValue(ctx.request.headers, "cf-ipcountry"),
      },
    };
  }

  if (ctx.user?.id) {
    event.user_id = ctx.user.id;
  }

  return event;
}
