import { describe, expect, it } from "vitest";
import { mockReport, parseEnvelope } from "../src/index";

describe("mockReport", () => {
  it("captures an envelope without network I/O", async () => {
    const { event, transport } = await mockReport(
      new Error("boom"),
      {
        dsn: "https://pub@ingest.example.com/acme/web",
        secret: "secret-key",
        sdk: { name: "wogger-test", version: "0.0.0" },
        platform: "node",
        language: "javascript",
        clientId: "wg_test_client",
      },
      { tags: { source: "unit-test" } },
    );

    expect(event.message).toBe("boom");
    expect(event.tags?.source).toBe("unit-test");
    expect(transport.calls).toHaveLength(1);

    const parsed = parseEnvelope(transport.calls[0]!.envelope.body);
    expect(parsed.metadata.client_id).toBe("wg_test_client");
    expect(parsed.event.exception?.type).toBe("Error");
    expect(transport.calls[0]!.url).toBe("https://ingest.example.com/api/acme/web/store/");
    expect(transport.calls[0]!.headers["X-Wogger-Auth"]).toBe("secret-key");
  });
});
