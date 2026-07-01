#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import path from "node:path";
import { loadEnv, saveEnv, ROOT } from "./load-env.mjs";
import { requireAccountId, wranglerProcessEnv } from "./wrangler-env.mjs";

requireAccountId();

function run(label, fn) {
  console.log(`\n==> ${label}`);
  fn();
}

function nodeScript(script) {
  const r = spawnSync(process.execPath, [path.join(ROOT, "scripts", script)], {
    cwd: ROOT,
    stdio: "inherit",
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

function pnpm(args, opts = {}) {
  const r = spawnSync("pnpm", args, {
    cwd: ROOT,
    stdio: "inherit",
    env: wranglerProcessEnv(),
    ...opts,
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

function deployWorker() {
  const r = spawnSync(
    "pnpm",
    ["exec", "wrangler", "deploy", "-c", ".deploy/wrangler.jsonc"],
    { cwd: path.join(ROOT, "server"), encoding: "utf8", env: wranglerProcessEnv() },
  );
  const out = (r.stdout || "") + (r.stderr || "");
  if (r.status !== 0) {
    console.error(out);
    process.exit(r.status ?? 1);
  }
  process.stdout.write(out);
  return out.match(/https:\/\/[^\s]+/)?.[0]?.replace(/\/$/, "") ?? null;
}

run("check .env.deploy", () => nodeScript("check-env.mjs"));

run("build dashboard", () => {
  pnpm(["build"], { cwd: path.join(ROOT, "web") });
});

run("render wrangler config", () => nodeScript("render-wrangler.mjs"));
run("sync secrets", () => nodeScript("sync-secrets.mjs"));

run("D1 migrations (remote)", () => {
  const env = loadEnv();
  pnpm(
    [
      "exec",
      "wrangler",
      "d1",
      "migrations",
      "apply",
      env.D1_NAME || "wogger",
      "--remote",
      "-c",
      ".deploy/wrangler.jsonc",
    ],
    { cwd: path.join(ROOT, "server") },
  );
});

run("deploy worker + assets", () => {
  const url = deployWorker();
  if (url) saveEnv({ WORKER_URL: url });
});

const env = loadEnv();
console.log("\n✅ Deploy complete");
console.log(`   Worker: ${env.WORKER_URL ?? "(see output above)"}`);
console.log(`   Ingest: https://${env.INGEST_HOST}/api/{org}/{app}/store/`);
