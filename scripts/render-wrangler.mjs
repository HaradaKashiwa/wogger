#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { loadEnv, ROOT } from "./load-env.mjs";
import { wranglerAccountConfig } from "./wrangler-env.mjs";

const env = loadEnv();
const outDir = path.join(ROOT, "server", ".deploy");
const schema = "../node_modules/wrangler/config-schema.json";

function isTruthy(value) {
  if (value == null) return false;
  const v = String(value).trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes" || v === "on";
}

function routes(domain) {
  if (!domain?.trim()) return undefined;
  const host = domain.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  // Custom domains: hostname only — no paths or wildcards.
  return [{ pattern: host, custom_domain: true }];
}

function write(name, config) {
  fs.mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, name);
  fs.writeFileSync(file, JSON.stringify(config, null, 2) + "\n");
  console.log(`  wrote ${path.relative(ROOT, file)}`);
}

console.log("Rendering wrangler config from .env.deploy…");

write("wrangler.jsonc", {
  $schema: schema,
  ...wranglerAccountConfig(env),
  name: env.WORKER_NAME || "wogger",
  main: "../src/index.ts",
  compatibility_date: env.COMPATIBILITY_DATE || "2026-07-01",
  compatibility_flags: ["nodejs_compat"],
  observability: { enabled: true, head_sampling_rate: 1 },
  assets: {
    directory: "../../web/dist",
    binding: "ASSETS",
    not_found_handling: "single-page-application",
  },
  d1_databases: [
    {
      binding: "DB",
      database_name: env.D1_NAME || "wogger",
      database_id: env.D1_DATABASE_ID,
      migrations_dir: "../migrations",
    },
  ],
  kv_namespaces: [{ binding: "APP_CACHE", id: env.KV_NAMESPACE_ID }],
  r2_buckets: [{ binding: "ERRORS", bucket_name: env.R2_BUCKET || "wogger-errors" }],
  ...(isTruthy(env.AE_ENABLED)
    ? {
        analytics_engine_datasets: [
          { binding: "WOGGER_METRICS", dataset: env.AE_DATASET || "wogger_errors" },
        ],
      }
    : {}),
  vars: {
    INGEST_HOST: env.INGEST_HOST,
  },
  ...(routes(env.DOMAIN) ? { routes: routes(env.DOMAIN) } : {}),
});

console.log("✓ wrangler config ready");
