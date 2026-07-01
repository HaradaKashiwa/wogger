import type { ErrorEvent, ErrorLevel } from "@wogger/types";

export interface WoggerOptions {
  dsn: string;
  secret: string;
  environment?: string;
  release?: string;
  platform?: string;
  sampleRate?: number;
}

export interface CaptureContext {
  request?: Request;
  ctx?: ExecutionContext;
  tags?: Record<string, string>;
  user?: { id?: string };
  level?: ErrorLevel;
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
  private readonly sdk = { name: "wogger-workers", version: "0.1.0" };

  private constructor(options: WoggerOptions) {
    this.dsn = parseDsn(options.dsn);
    this.secret = options.secret;
    this.environment = options.environment;
    this.release = options.release;
    this.platform = options.platform ?? "workers";
    this.sampleRate = options.sampleRate ?? 1;
  }

  static init(options: WoggerOptions): Wogger {
    return new Wogger(options);
  }

  captureException(error: unknown, context: CaptureContext = {}): void {
    if (this.sampleRate < 1 && Math.random() > this.sampleRate) return;

    const event = exceptionToEvent(error, {
      environment: this.environment,
      release: this.release,
      platform: this.platform,
      request: context.request,
      tags: context.tags,
      user: context.user,
      level: context.level,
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

function exceptionToEvent(
  error: unknown,
  ctx: {
    environment?: string;
    release?: string;
    platform?: string;
    request?: Request;
    tags?: Record<string, string>;
    user?: { id?: string };
    level?: ErrorLevel;
  },
): ErrorEvent {
  const err = error instanceof Error ? error : new Error(String(error));
  const event: ErrorEvent = {
    event_id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    platform: ctx.platform,
    environment: ctx.environment,
    release: ctx.release,
    level: ctx.level ?? "error",
    message: err.message,
    exception: {
      type: err.name,
      value: err.message,
      stacktrace: parseStack(err.stack),
    },
    tags: ctx.tags,
    sdk: { name: "wogger-workers", version: "0.1.0" },
  };

  if (ctx.request) {
    event.request = {
      url: ctx.request.url,
      method: ctx.request.method,
      headers: {
        "user-agent": ctx.request.headers.get("user-agent") ?? "",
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

export { parseDsn };
