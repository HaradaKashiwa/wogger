import {
  WoggerClient,
  type CaptureContext as CoreCaptureContext,
  type WoggerClientOptions,
  createMockClient,
  mockReport,
  parseDsn,
  contextsFromRequest,
  generateClientId,
  MockTransport,
  type MockClientOptions,
  type MockReportResult,
  type RequestLike,
  type WoggerUser,
} from "@wogger/sdk-core";

export interface WoggerOptions extends Omit<WoggerClientOptions, "sdk" | "platform" | "language"> {
  platform?: string;
  language?: string;
}

export interface CaptureContext extends CoreCaptureContext {
  request?: Request;
  ctx?: ExecutionContext;
}

const SDK = { name: "wogger-workers", version: "0.1.0" };

export class Wogger extends WoggerClient {
  private constructor(options: WoggerClientOptions) {
    super(options);
  }

  static init(options: WoggerOptions): Wogger {
    return new Wogger({
      ...options,
      platform: options.platform ?? "workers",
      language: options.language ?? "javascript",
      sdk: SDK,
    });
  }

  /** Client + MockTransport; nothing is sent over the network. */
  static initWithMock(options: WoggerOptions): { client: Wogger; transport: MockTransport } {
    const transport = new MockTransport();
    const client = new Wogger({
      ...options,
      platform: options.platform ?? "workers",
      language: options.language ?? "javascript",
      sdk: SDK,
      transport,
    });
    return { client, transport };
  }

  captureException(error: unknown, context: CaptureContext = {}): void {
    if (!this.shouldSample()) return;

    const { request, ctx, ...rest } = context;
    const coreContext: CoreCaptureContext = {
      ...rest,
      request: request ? requestToLike(request) : undefined,
    };

    const send = () =>
      this.captureExceptionAsync(error, coreContext).catch((err) => {
        console.error("[wogger] failed to send event", err);
      });

    if (ctx) {
      ctx.waitUntil(send());
    } else {
      void send();
    }
  }
}

function requestToLike(request: Request): RequestLike {
  return {
    url: request.url,
    method: request.method,
    headers: request.headers,
  };
}

export {
  contextsFromRequest,
  createMockClient,
  generateClientId,
  mockReport,
  parseDsn,
  MockTransport,
  type MockClientOptions,
  type MockReportResult,
  type WoggerUser,
};
