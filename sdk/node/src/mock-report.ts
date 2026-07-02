#!/usr/bin/env node
/**
 * Simulate a Wogger error report.
 *
 * Usage:
 *   pnpm --filter @wogger/node mock-report
 *   pnpm --filter @wogger/node mock-report -- --live --count 5
 *   WOGGER_DSN=... WOGGER_SECRET=... pnpm --filter @wogger/node mock-report -- --live --count 10
 */
import { createMockClient, Wogger } from "./index.js";

function parseCount(argv: string[]): number {
  const eq = argv.find((a) => a.startsWith("--count="));
  if (eq) return Math.max(1, Number(eq.slice("--count=".length)) || 1);

  const idx = argv.indexOf("--count");
  if (idx >= 0 && argv[idx + 1]) return Math.max(1, Number(argv[idx + 1]) || 1);

  return 1;
}

const argv = process.argv.slice(2);
const live = argv.includes("--live");
const count = parseCount(argv);

const dsn =
  process.env.WOGGER_DSN ?? "https://demo@localhost/acme-corp/web-checkout";
const secret = process.env.WOGGER_SECRET ?? "demo-secret";
const message = process.env.WOGGER_MESSAGE ?? "mock report from @wogger/node";

async function main() {
  const error = new Error(message);

  if (live) {
    const client = Wogger.init({
      dsn,
      secret,
      environment: process.env.WOGGER_ENV ?? "development",
      release: process.env.WOGGER_RELEASE ?? "mock-report",
      clientId: "wg_mock_node",
    });
    client.setUser({ id: "user_mock", email: "mock@example.com" });

    for (let i = 0; i < count; i++) {
      await client.captureExceptionAsync(error, {
        tags: { source: "mock-report", mode: "live", run: String(i + 1) },
      });
      console.log(`[wogger] live report sent ${i + 1}/${count}`);
    }
    if (count > 1) {
      console.log(`[wogger] done — expect 1 issue with event_count=${count}`);
    }
    return;
  }

  const { client, transport } = createMockClient({
    dsn,
    secret,
    environment: "development",
    release: "mock-report",
    platform: "node",
    language: "javascript",
    runtimeVersion: process.version,
    sdk: { name: "wogger-node", version: "0.1.0" },
    clientId: "wg_mock_node",
  });

  for (let i = 0; i < count; i++) {
    await client.captureExceptionAsync(error, {
      tags: { source: "mock-report", mode: "mock", run: String(i + 1) },
    });
  }

  const last = transport.lastEvent();
  console.log("[wogger] mock report captured (no network)");
  console.log(
    JSON.stringify(
      { event_id: last?.event_id, message: last?.message, count: transport.calls.length },
      null,
      2,
    ),
  );
  console.log("\n--- envelope ---\n");
  console.log(transport.calls.at(-1)?.envelope.body);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
