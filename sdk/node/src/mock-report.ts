#!/usr/bin/env node
/**
 * Simulate a Wogger error report.
 *
 * Usage:
 *   pnpm --filter @wogger/node mock-report
 *   WOGGER_DSN=... WOGGER_SECRET=... pnpm --filter @wogger/node mock-report --live
 */
import { mockReport, Wogger } from "./index.js";

const args = new Set(process.argv.slice(2));
const live = args.has("--live");

const dsn =
  process.env.WOGGER_DSN ?? "https://demo@localhost/acme-corp/web-checkout";
const secret = process.env.WOGGER_SECRET ?? "demo-secret";

async function main() {
  const error = new Error("mock report from @wogger/node");

  if (live) {
    const client = Wogger.init({
      dsn,
      secret,
      environment: process.env.WOGGER_ENV ?? "development",
      release: process.env.WOGGER_RELEASE ?? "mock-report",
      clientId: "wg_mock_node",
    });
    client.setUser({ id: "user_mock", email: "mock@example.com" });
    await client.captureExceptionAsync(error, {
      tags: { source: "mock-report", mode: "live" },
    });
    console.log("[wogger] live report sent");
    return;
  }

  const { event, transport } = await mockReport(
    error,
    {
      dsn,
      secret,
      environment: "development",
      release: "mock-report",
      platform: "node",
      language: "javascript",
      runtimeVersion: process.version,
      sdk: { name: "wogger-node", version: "0.1.0" },
      clientId: "wg_mock_node",
    },
    { tags: { source: "mock-report", mode: "mock" } },
  );

  console.log("[wogger] mock report captured (no network)");
  console.log(JSON.stringify({ event_id: event.event_id, message: event.message }, null, 2));
  console.log("\n--- envelope ---\n");
  console.log(transport.calls[0]?.envelope.body);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
