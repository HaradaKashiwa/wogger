import type { ErrorEvent } from "@wogger/types";

function topFrames(event: ErrorEvent, limit = 3): string {
  const frames = event.exception?.stacktrace?.frames ?? [];
  return frames
    .slice(-limit)
    .map((f) => `${f.filename ?? "?"}:${f.lineno ?? 0}:${f.function ?? "?"}`)
    .join("|");
}

/** Stable key for client-side dedupe (matches server fingerprint minus app_id). */
export function eventDedupeKey(event: ErrorEvent): string {
  const type = event.exception?.type ?? "Error";
  const message = event.message ?? event.exception?.value ?? "";
  return `${type}|${topFrames(event)}|${message}`;
}

export class RateLimiter {
  private timestamps: number[] = [];

  constructor(private readonly maxPerMinute: number) {}

  tryAcquire(now = Date.now()): boolean {
    const windowStart = now - 60_000;
    this.timestamps = this.timestamps.filter((t) => t > windowStart);
    if (this.timestamps.length >= this.maxPerMinute) return false;
    this.timestamps.push(now);
    return true;
  }
}

export class DedupeTracker {
  private lastSeen = new Map<string, number>();

  constructor(private readonly intervalMs: number) {}

  tryAcquire(key: string, now = Date.now()): boolean {
    const last = this.lastSeen.get(key);
    if (last !== undefined && now - last < this.intervalMs) return false;

    this.lastSeen.set(key, now);
    if (this.lastSeen.size > 1000) {
      for (const [k, t] of this.lastSeen) {
        if (now - t >= this.intervalMs) this.lastSeen.delete(k);
      }
    }
    return true;
  }
}
