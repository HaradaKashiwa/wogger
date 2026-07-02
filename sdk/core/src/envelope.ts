import type { ErrorEvent } from "@wogger/types";

export interface EnvelopeMetadata {
  event_id: string;
  sent_at: string;
  sdk: { name: string; version: string };
  client_id: string;
}

export interface ParsedEnvelope {
  metadata: EnvelopeMetadata;
  event: ErrorEvent;
  body: string;
}

export interface BuildEnvelopeOptions {
  event: ErrorEvent;
  clientId: string;
  sdk: { name: string; version: string };
  eventId?: string;
  sentAt?: string;
}

export function buildEnvelope(options: BuildEnvelopeOptions): ParsedEnvelope {
  const eventId = options.eventId ?? crypto.randomUUID();
  const sentAt = options.sentAt ?? new Date().toISOString();
  const metadata: EnvelopeMetadata = {
    event_id: eventId,
    sent_at: sentAt,
    sdk: options.sdk,
    client_id: options.clientId,
  };
  const event: ErrorEvent = { ...options.event, event_id: eventId };
  const body = `${JSON.stringify(metadata)}\n${JSON.stringify(event)}`;
  return { metadata, event, body };
}

export function parseEnvelope(body: string): ParsedEnvelope {
  const newline = body.indexOf("\n");
  if (newline === -1) {
    throw new Error("Invalid envelope: expected metadata and payload separated by newline");
  }

  const metadata = JSON.parse(body.slice(0, newline)) as EnvelopeMetadata;
  const event = JSON.parse(body.slice(newline + 1)) as ErrorEvent;
  return { metadata, event, body };
}
