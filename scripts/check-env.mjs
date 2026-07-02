#!/usr/bin/env node
import { loadEnv } from "./load-env.mjs";

const env = loadEnv();
const required = [
  "CLOUDFLARE_ACCOUNT_ID",
  "D1_DATABASE_ID",
  "KV_NAMESPACE_ID",
  "INGEST_HOST",
];
const missing = required.filter((key) => !env[key]?.trim());

if (missing.length > 0) {
  console.error("Missing required variables in .env.deploy:");
  for (const key of missing) console.error(`  - ${key}`);
  console.error("\nFirst time? Run: make setup");
  process.exit(1);
}

console.log("✓ .env.deploy OK");
