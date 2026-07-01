import type { ErrorEvent } from "@wogger/types";
import type { ParsedEnvelope } from "./lib";

const MAX_BODY_BYTES = 256 * 1024;

export function parseEnvelope(body: string): ParsedEnvelope {
  const lines = body.split("\n").filter((line) => line.trim().length > 0);
  if (lines.length < 2) {
    throw new EnvelopeError("Invalid envelope: expected metadata and payload lines");
  }

  let metadata: ParsedEnvelope["metadata"];
  let event: ErrorEvent;

  try {
    metadata = JSON.parse(lines[0]!) as ParsedEnvelope["metadata"];
  } catch {
    throw new EnvelopeError("Invalid envelope metadata JSON");
  }

  try {
    event = JSON.parse(lines[1]!) as ErrorEvent;
  } catch {
    throw new EnvelopeError("Invalid envelope payload JSON");
  }

  return { metadata, event };
}

export function validateEnvelopeSize(body: string): void {
  const bytes = new TextEncoder().encode(body).byteLength;
  if (bytes > MAX_BODY_BYTES) {
    throw new EnvelopeError("Payload too large", 413);
  }
}

export class EnvelopeError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "EnvelopeError";
    this.status = status;
  }
}

export function normalizeEvent(
  event: ErrorEvent,
  eventId: string,
  app: {
    org_id: string;
    org_slug: string;
    id: string;
    slug: string;
  },
): ErrorEvent {
  return {
    ...event,
    event_id: eventId,
    org_id: app.org_id,
    org_slug: app.org_slug,
    app_id: app.id,
    app_slug: app.slug,
    timestamp: event.timestamp ?? new Date().toISOString(),
    level: event.level ?? "error",
    message:
      event.message ??
      event.exception?.value ??
      event.exception?.type ??
      "Unknown error",
  };
}

export function stripSensitiveHeaders(
  headers: Record<string, string> | undefined,
): Record<string, string> | undefined {
  if (!headers) return headers;
  const blocked = new Set([
    "cookie",
    "authorization",
    "x-api-key",
    "set-cookie",
  ]);
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    if (!blocked.has(key.toLowerCase())) {
      out[key] = value;
    }
  }
  return out;
}

export function sanitizeEvent(event: ErrorEvent): ErrorEvent {
  if (!event.request?.headers) return event;
  return {
    ...event,
    request: {
      ...event.request,
      headers: stripSensitiveHeaders(event.request.headers),
    },
  };
}
