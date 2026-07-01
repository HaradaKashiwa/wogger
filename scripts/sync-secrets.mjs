#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import path from "node:path";
import { loadEnv, ROOT } from "./load-env.mjs";
import { requireAccountId, wranglerProcessEnv } from "./wrangler-env.mjs";

requireAccountId();

const env = loadEnv();
if (!env.ACCESS_TEAM_DOMAIN?.trim() || !env.ACCESS_AUD?.trim()) {
  console.log("⊘ Zero Trust not configured — skipping secrets");
  process.exit(0);
}

console.log("Syncing Zero Trust secrets…");

for (const name of ["ACCESS_TEAM_DOMAIN", "ACCESS_AUD"]) {
  const value = env[name];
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
