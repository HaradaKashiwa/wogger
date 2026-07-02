import {
  WoggerClient,
  type CaptureContext,
  type WoggerClientOptions,
  createMockClient,
  mockReport,
  parseDsn,
  contextsFromRequest,
  generateClientId,
  MockTransport,
  type MockClientOptions,
  type MockReportResult,
  type WoggerUser,
} from "@wogger/sdk-core";

export interface WoggerOptions extends Omit<WoggerClientOptions, "sdk" | "platform" | "language" | "runtimeVersion"> {
  platform?: string;
  language?: string;
}

const SDK = { name: "wogger-node", version: "0.1.0" };

export class Wogger extends WoggerClient {
  private constructor(options: WoggerClientOptions) {
    super(options);
  }

  static init(options: WoggerOptions): Wogger {
    return new Wogger({
      ...options,
      platform: options.platform ?? "node",
      language: options.language ?? "javascript",
      runtimeVersion: process.version,
      sdk: SDK,
    });
  }

  static initWithMock(options: WoggerOptions): { client: Wogger; transport: MockTransport } {
    const transport = new MockTransport();
    const client = new Wogger({
      ...options,
      platform: options.platform ?? "node",
      language: options.language ?? "javascript",
      runtimeVersion: process.version,
      sdk: SDK,
      transport,
    });
    return { client, transport };
  }
}

export {
  contextsFromRequest,
  createMockClient,
  generateClientId,
  mockReport,
  parseDsn,
  MockTransport,
  type CaptureContext,
  type MockClientOptions,
  type MockReportResult,
  type WoggerUser,
};
