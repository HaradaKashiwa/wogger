import { describe, expect, it } from "vitest";
import { WoggerClient, MockTransport } from "../src/index";
import { DedupeTracker, RateLimiter } from "../src/rate-limit";

describe("RateLimiter", () => {
  it("allows up to maxPerMinute events in a sliding window", () => {
    const limiter = new RateLimiter(3);
    const now = 1_000_000;

    expect(limiter.tryAcquire(now)).toBe(true);
    expect(limiter.tryAcquire(now + 1)).toBe(true);
    expect(limiter.tryAcquire(now + 2)).toBe(true);
    expect(limiter.tryAcquire(now + 3)).toBe(false);

    expect(limiter.tryAcquire(now + 60_001)).toBe(true);
  });
});

describe("DedupeTracker", () => {
  it("suppresses duplicate keys within the interval", () => {
    const tracker = new DedupeTracker(60_000);
    const now = 1_000_000;

    expect(tracker.tryAcquire("same-error", now)).toBe(true);
    expect(tracker.tryAcquire("same-error", now + 1_000)).toBe(false);
    expect(tracker.tryAcquire("other-error", now + 1_000)).toBe(true);
    expect(tracker.tryAcquire("same-error", now + 60_000)).toBe(true);
  });
});

describe("WoggerClient rate limits", () => {
  const baseOptions = {
    dsn: "https://pub@ingest.example.com/acme/web",
    secret: "secret-key",
    sdk: { name: "wogger-test", version: "0.0.0" },
    platform: "node",
    language: "javascript",
    clientId: "wg_test_client",
  };

  it("drops events over rateLimitRpm", async () => {
    const transport = new MockTransport();
    const client = new WoggerClient({
      ...baseOptions,
      transport,
      rateLimitRpm: 2,
    });

    await client.captureExceptionAsync(new Error("a"));
    await client.captureExceptionAsync(new Error("b"));
    await client.captureExceptionAsync(new Error("c"));

    expect(transport.calls).toHaveLength(2);
  });

  it("drops duplicate errors within dedupeIntervalMs", async () => {
    const transport = new MockTransport();
    const client = new WoggerClient({
      ...baseOptions,
      transport,
      dedupeIntervalMs: 60_000,
    });

    const err = new Error("loop");
    await client.captureExceptionAsync(err);
    await client.captureExceptionAsync(err);
    await client.captureExceptionAsync(new Error("other"));

    expect(transport.calls).toHaveLength(2);
  });
});
