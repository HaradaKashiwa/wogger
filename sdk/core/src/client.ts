import type { ErrorEvent, ErrorLevel, EventContexts } from "@wogger/types";
import { generateClientId } from "@wogger/types";
import { ingestUrl, parseDsn, type ParsedDsn } from "./dsn";
import { buildEnvelope } from "./envelope";
import type { ExceptionContext, RequestLike, WoggerUser } from "./exception";
import { exceptionToEvent } from "./exception";
import { DedupeTracker, RateLimiter, eventDedupeKey } from "./rate-limit";
import type { StackParser } from "./stack";
import { FetchTransport, type Transport } from "./transport";

export interface WoggerClientOptions {
  dsn: string;
  secret: string;
  environment?: string;
  release?: string;
  platform?: string;
  sampleRate?: number;
  /** Max events sent per minute for this client instance. */
  rateLimitRpm?: number;
  /** Suppress identical errors within this interval (ms). */
  dedupeIntervalMs?: number;
  language?: string;
  runtimeVersion?: string;
  clientId?: string;
  sdk: { name: string; version: string };
  transport?: Transport;
  stackParser?: StackParser;
  onSendError?: (error: unknown) => void;
}

export interface CaptureContext {
  request?: RequestLike;
  tags?: Record<string, string>;
  user?: WoggerUser;
  level?: ErrorLevel;
  contexts?: EventContexts;
}

const ENVELOPE_CONTENT_TYPE = "application/x-wogger-envelope";

export class WoggerClient {
  protected readonly dsn: ParsedDsn;
  protected readonly secret: string;
  protected readonly environment?: string;
  protected readonly release?: string;
  protected readonly platform: string;
  protected readonly sampleRate: number;
  protected readonly language: string;
  protected readonly runtimeVersion?: string;
  protected readonly sdk: { name: string; version: string };
  protected readonly transport: Transport;
  protected readonly stackParser?: StackParser;
  protected readonly onSendError: (error: unknown) => void;
  private readonly rateLimiter?: RateLimiter;
  private readonly dedupeTracker?: DedupeTracker;

  readonly clientId: string;
  private user: WoggerUser | undefined;

  constructor(options: WoggerClientOptions) {
    this.dsn = parseDsn(options.dsn);
    this.secret = options.secret;
    this.environment = options.environment;
    this.release = options.release;
    this.platform = options.platform ?? "unknown";
    this.sampleRate = options.sampleRate ?? 1;
    this.language = options.language ?? "javascript";
    this.runtimeVersion = options.runtimeVersion;
    this.sdk = options.sdk;
    this.transport = options.transport ?? new FetchTransport();
    this.stackParser = options.stackParser;
    this.onSendError = options.onSendError ?? ((err) => {
      console.error("[wogger] failed to send event", err);
    });
    if (options.rateLimitRpm != null && options.rateLimitRpm > 0) {
      this.rateLimiter = new RateLimiter(options.rateLimitRpm);
    }
    if (options.dedupeIntervalMs != null && options.dedupeIntervalMs > 0) {
      this.dedupeTracker = new DedupeTracker(options.dedupeIntervalMs);
    }
    this.clientId = options.clientId ?? generateClientId();
  }

  setUser(user: WoggerUser | undefined): void {
    this.user = user;
  }

  getUser(): WoggerUser | undefined {
    return this.user;
  }

  shouldSample(): boolean {
    return this.sampleRate >= 1 || Math.random() <= this.sampleRate;
  }

  buildEvent(error: unknown, context: CaptureContext = {}): ErrorEvent {
    const user = context.user ?? this.user;
    return exceptionToEvent(error, {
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
      sdk: this.sdk,
      stackParser: this.stackParser,
    });
  }

  protected shouldSendEvent(event: ErrorEvent): boolean {
    if (this.dedupeTracker && !this.dedupeTracker.tryAcquire(eventDedupeKey(event))) {
      return false;
    }
    if (this.rateLimiter && !this.rateLimiter.tryAcquire()) {
      return false;
    }
    return true;
  }

  async captureExceptionAsync(error: unknown, context: CaptureContext = {}): Promise<ErrorEvent | null> {
    if (!this.shouldSample()) return null;

    const event = this.buildEvent(error, context);
    if (!this.shouldSendEvent(event)) return null;

    await this.sendEvent(event);
    return event;
  }

  captureException(error: unknown, context: CaptureContext = {}): void {
    void this.captureExceptionAsync(error, context);
  }

  async sendEvent(event: ErrorEvent): Promise<void> {
    const envelope = buildEnvelope({
      event,
      clientId: this.clientId,
      sdk: this.sdk,
    });

    const url = ingestUrl(this.dsn);
    const headers = {
      "Content-Type": ENVELOPE_CONTENT_TYPE,
      "X-Wogger-Auth": this.secret,
    };

    try {
      await this.transport.send({ url, headers, envelope });
    } catch (err) {
      this.onSendError(err);
      throw err;
    }
  }
}

export type { ExceptionContext, RequestLike, WoggerUser };
