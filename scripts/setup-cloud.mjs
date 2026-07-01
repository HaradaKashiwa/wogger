#!/usr/bin/env node
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { envPath, loadEnv, saveEnv, ROOT } from "./load-env.mjs";
import { requireAccountId, wranglerProcessEnv } from "./wrangler-env.mjs";

requireAccountId();

const env = loadEnv();
const server = path.join(ROOT, "server");

function wrangler(args) {
  const r = spawnSync("pnpm", ["exec", "wrangler", ...args], {
    cwd: server,
    encoding: "utf8",
    env: wranglerProcessEnv(),
  });
  if (r.status !== 0) {
    console.error(r.stderr || r.stdout);
    process.exit(r.status ?? 1);
  }
  return r.stdout + r.stderr;
}

function extract(pattern, text) {
  const m = text.match(pattern);
  return m?.[1] ?? null;
}

if (!fs.existsSync(envPath())) {
  fs.copyFileSync(envPath(".env.deploy.example"), envPath());
}

const updates = {};
const d1Name = env.D1_NAME || "wogger";
const kvName = env.KV_NAME || "wogger-app-cache";
const r2Bucket = env.R2_BUCKET || "wogger-errors";

console.log("==> Cloudflare resource setup");

if (!env.D1_DATABASE_ID) {
  console.log(`Creating D1: ${d1Name}`);
  const out = wrangler(["d1", "create", d1Name]);
  const id =
    extract(/database_id\s*=\s*"?([a-f0-9-]+)"?/i, out) ??
    extract(/"database_id"\s*:\s*"([a-f0-9-]+)"/i, out);
  if (!id) {
    console.error("Could not parse D1 database_id from wrangler output");
    process.exit(1);
  }
  updates.D1_DATABASE_ID = id;
  console.log(`  D1_DATABASE_ID=${id}`);
} else {
  console.log(`  D1 already set: ${env.D1_DATABASE_ID}`);
}

if (!env.KV_NAMESPACE_ID) {
  console.log(`Creating KV: ${kvName}`);
  const out = wrangler(["kv", "namespace", "create", kvName]);
  const id =
    extract(/id\s*=\s*"?([a-f0-9]+)"?/i, out) ??
    extract(/"id"\s*:\s*"([a-f0-9]+)"/i, out);
  if (!id) {
    console.error("Could not parse KV namespace id from wrangler output");
    process.exit(1);
  }
  updates.KV_NAMESPACE_ID = id;
  console.log(`  KV_NAMESPACE_ID=${id}`);
} else {
  console.log(`  KV already set: ${env.KV_NAMESPACE_ID}`);
}

if (!env.R2_BUCKET) {
  updates.R2_BUCKET = r2Bucket;
}
console.log(`Ensuring R2 bucket: ${r2Bucket}`);
const r2out = wrangler(["r2", "bucket", "create", r2Bucket]);
if (/already exists/i.test(r2out)) {
  console.log("  bucket already exists");
}

if (Object.keys(updates).length > 0) {
  saveEnv(updates);
}

console.log("\n✓ Setup complete. Edit .env.deploy (INGEST_HOST, domains) then run: make deploy");