import type { ErrorEvent, ErrorLevel, EventContexts } from "@wogger/types";
import {
  contextsFromRequest,
  generateClientId,
  localeFromAcceptLanguage,
} from "@wogger/types";

export interface WoggerUser {
  id: string;
  email?: string;
  username?: string;
}

export interface WoggerOptions {
  dsn: string;
  secret: string;
  environment?: string;
  release?: string;
  platform?: string;
  sampleRate?: number;
  /** Runtime language label, e.g. javascript, python, go */
  language?: string;
  runtimeVersion?: string;
  /**
   * Anonymous client / install ID. Generated on init if omitted.
   * Pass a persisted value (e.g. from KV/localStorage) to survive restarts.
   */
  clientId?: string;
}

export interface CaptureContext {
  request?: Request;
  ctx?: ExecutionContext;
  tags?: Record<string, string>;
  user?: WoggerUser;
  level?: ErrorLevel;
  /** Override or extend auto-detected contexts (os, browser, device, …) */
  contexts?: EventContexts;
}

interface ParsedDsn {
  publicKey: string;
  host: string;
  orgSlug: string;
  appSlug: string;
}

export class Wogger {
  private readonly dsn: ParsedDsn;
  private readonly secret: string;
  private readonly environment?: string;
  private readonly release?: string;
  private readonly platform?: string;
  private readonly sampleRate: number;
  private readonly language?: string;
  private readonly runtimeVersion?: string;
  /** Anonymous SDK client ID, assigned at init. */
  readonly clientId: string;
  private user: WoggerUser | undefined;
  private readonly sdk = { name: "wogger-workers", version: "0.1.0" };

  private constructor(options: WoggerOptions) {
    this.dsn = parseDsn(options.dsn);
    this.secret = options.secret;
    this.environment = options.environment;
    this.release = options.release;
    this.platform = options.platform ?? "workers";
    this.sampleRate = options.sampleRate ?? 1;
    this.language = options.language ?? "javascript";
    this.runtimeVersion = options.runtimeVersion;
    this.clientId = options.clientId ?? generateClientId();
  }

  static init(options: WoggerOptions): Wogger {
    return new Wogger(options);
  }

  /** Set the logged-in business user (distinct from anonymous clientId). */
  setUser(user: WoggerUser | undefined): void {
    this.user = user;
  }

  getUser(): WoggerUser | undefined {
    return this.user;
  }

  captureException(error: unknown, context: CaptureContext = {}): void {
    if (this.sampleRate < 1 && Math.random() > this.sampleRate) return;

    const user = context.user ?? this.user;
    const event = exceptionToEvent(error, {
      clientId: this.clientId,
      environment: this.environment,
      release: this.release,
      platform: this.platform,
      language: this.language,
      runtimeVersion: this.runtimeVersion,
      request: context.request,
      tags: context.tags,
      user,
      level: context.level,
      contexts: context.contexts,
    });

    const exec = context.ctx;
    const send = () => this.send(event).catch((err) => {
      console.error("[wogger] failed to send event", err);
    });

    if (exec) {
      exec.waitUntil(send());
    } else {
      void send();
    }
  }

  private async send(event: ErrorEvent): Promise<void> {
    const eventId = crypto.randomUUID();
    const metadata = JSON.stringify({
      event_id: eventId,
      sent_at: new Date().toISOString(),
      sdk: this.sdk,
      client_id: this.clientId,
    });
    const payload = JSON.stringify({ ...event, event_id: eventId });
    const body = `${metadata}\n${payload}`;

    const url = `https://${this.dsn.host}/api/${this.dsn.orgSlug}/${this.dsn.appSlug}/store/`;
    await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-wogger-envelope",
        "X-Wogger-Auth": this.secret,
      },
      body,
    });
  }
}

function parseDsn(dsn: string): ParsedDsn {
  let parsed: URL;
  try {
    parsed = new URL(dsn);
  } catch {
    throw new Error(`Invalid Wogger DSN: ${dsn}`);
  }

  const publicKey = parsed.username;
  const host = parsed.host;
  const segments = parsed.pathname.replace(/^\/+|\/+$/g, "").split("/");

  if (!publicKey || segments.length < 2) {
    throw new Error(`Invalid Wogger DSN path: expected /org/app`);
  }

  return {
    publicKey,
    host,
    orgSlug: segments[0]!,
    appSlug: segments[1]!,
  };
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

function exceptionToEvent(
  error: unknown,
  ctx: {
    clientId: string;
    environment?: string;
    release?: string;
    platform?: string;
    language?: string;
    runtimeVersion?: string;
    request?: Request;
    tags?: Record<string, string>;
    user?: WoggerUser;
    level?: ErrorLevel;
    contexts?: EventContexts;
  },
): ErrorEvent {
  const err = error instanceof Error ? error : new Error(String(error));
  const platform = ctx.platform ?? "workers";

  let contexts: EventContexts = {
    client: { id: ctx.clientId },
    runtime: {
      name: platform,
      language: ctx.language,
      version: ctx.runtimeVersion,
    },
  };

  if (ctx.request) {
    contexts = mergeContexts(contexts, contextsFromRequest(ctx.request, platform, {
      language: ctx.language,
      runtimeVersion: ctx.runtimeVersion,
    }));
    contexts = mergeContexts(contexts, { client: { id: ctx.clientId } });
    const locale = localeFromAcceptLanguage(ctx.request.headers);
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
      stacktrace: parseStack(err.stack),
    },
    tags: {
      ...ctx.tags,
      "wogger.client_id": ctx.clientId,
    },
    contexts,
    sdk: { name: "wogger-workers", version: "0.1.0" },
  };

  if (ctx.request) {
    event.request = {
      url: ctx.request.url,
      method: ctx.request.method,
      headers: {
        "user-agent": ctx.request.headers.get("user-agent") ?? "",
        "accept-language": ctx.request.headers.get("accept-language") ?? "",
        "cf-connecting-ip": ctx.request.headers.get("cf-connecting-ip") ?? "",
        "cf-ipcountry": ctx.request.headers.get("cf-ipcountry") ?? "",
      },
    };
  }

  if (ctx.user?.id) {
    event.user_id = ctx.user.id;
  }

  return event;
}

function parseStack(stack?: string): import("@wogger/types").StackTrace {
  if (!stack) return { frames: [] };

  const lines = stack.split("\n").slice(1);
  const frames = lines
    .map((line) => {
      const match = line.trim().match(/at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/);
      if (!match) return null;
      return {
        function: match[1] ?? "<anonymous>",
        filename: match[2],
        lineno: Number(match[3]),
        colno: Number(match[4]),
        in_app: true,
      };
    })
    .filter((frame): frame is NonNullable<typeof frame> => frame !== null);

  return { frames: frames.reverse() };
}

export { contextsFromRequest, generateClientId, parseDsn };
