#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import path from "node:path";
import { loadEnv, ROOT } from "./load-env.mjs";
import { requireAccountId, wranglerProcessEnv } from "./wrangler-env.mjs";

requireAccountId();

const env = loadEnv();
const secrets = [];

if (env.ACCESS_TEAM_DOMAIN?.trim() && env.ACCESS_AUD?.trim()) {
  secrets.push(
    { name: "ACCESS_TEAM_DOMAIN", value: env.ACCESS_TEAM_DOMAIN.trim() },
    { name: "ACCESS_AUD", value: env.ACCESS_AUD.trim() },
  );
}

if (secrets.length === 0) {
  console.log("No Worker secrets to sync (set ACCESS_TEAM_DOMAIN + ACCESS_AUD for Zero Trust)");
  process.exit(0);
}

console.log("Syncing Worker secrets…");

for (const { name, value } of secrets) {
  const r = spawnSync(
    "pnpm",
    ["exec", "wrangler", "secret", "put", name, "-c", ".deploy/wrangler.jsonc"],
    {
      cwd: path.join(ROOT, "server"),
      input: value,
      encoding: "utf8",
      stdio: ["pipe", "inherit", "inherit"],
      env: wranglerProcessEnv(),
    },
  );
  if (r.status !== 0) process.exit(r.status ?? 1);
}

console.log("✓ secrets synced");
