import type { ParsedEnvelope } from "./envelope";

export interface TransportRequest {
  url: string;
  headers: Record<string, string>;
  envelope: ParsedEnvelope;
}

export interface Transport {
  send(request: TransportRequest): Promise<void>;
}

export class FetchTransport implements Transport {
  async send({ url, headers, envelope }: TransportRequest): Promise<void> {
    await fetch(url, {
      method: "POST",
      headers,
      body: envelope.body,
    });
  }
}

export class MockTransport implements Transport {
  calls: TransportRequest[] = [];

  async send(request: TransportRequest): Promise<void> {
    this.calls.push({
      url: request.url,
      headers: { ...request.headers },
      envelope: {
        metadata: { ...request.envelope.metadata },
        event: { ...request.envelope.event },
        body: request.envelope.body,
      },
    });
  }

  clear(): void {
    this.calls = [];
  }

  lastEvent() {
    return this.calls.at(-1)?.envelope.event;
  }

  lastEnvelope() {
    return this.calls.at(-1)?.envelope;
  }
}
