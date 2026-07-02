import type { ErrorEvent } from "@wogger/types";
import { WoggerClient, type CaptureContext, type WoggerClientOptions } from "./client";
import { MockTransport } from "./transport";

export interface MockClientResult {
  client: WoggerClient;
  transport: MockTransport;
}

export type MockClientOptions = Omit<WoggerClientOptions, "transport">;

/** Wire a client to MockTransport — nothing hits the network. */
export function createMockClient(options: MockClientOptions): MockClientResult {
  const transport = new MockTransport();
  const client = new WoggerClient({ ...options, transport });
  return { client, transport };
}

export interface MockReportResult {
  event: ErrorEvent;
  transport: MockTransport;
}

/**
 * Build and "send" an event through MockTransport only.
 * Useful for demos, tests, and verifying envelope shape.
 */
export async function mockReport(
  error: unknown,
  options: MockClientOptions,
  context: CaptureContext = {},
): Promise<MockReportResult> {
  const { client, transport } = createMockClient(options);
  const event = await client.captureExceptionAsync(error, context);
  if (!event) {
    throw new Error("Event was dropped by sample rate");
  }
  return { event, transport };
}

export type { CaptureContext };
