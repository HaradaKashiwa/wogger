import { loadEnv } from "./load-env.mjs";

/** Env vars passed to every wrangler subprocess. */
export function wranglerProcessEnv() {
  const env = loadEnv();
  const out = { ...process.env };

  if (env.CLOUDFLARE_ACCOUNT_ID?.trim()) {
    out.CLOUDFLARE_ACCOUNT_ID = env.CLOUDFLARE_ACCOUNT_ID.trim();
  }
  if (env.CLOUDFLARE_API_TOKEN?.trim()) {
    out.CLOUDFLARE_API_TOKEN = env.CLOUDFLARE_API_TOKEN.trim();
  }

  return out;
}

export function requireAccountId() {
  const env = loadEnv();
  if (env.CLOUDFLARE_ACCOUNT_ID?.trim()) return env.CLOUDFLARE_ACCOUNT_ID.trim();

  console.error("Missing CLOUDFLARE_ACCOUNT_ID in .env.deploy");
  console.error("");
  console.error("You have multiple Cloudflare accounts. Pick one and add to .env.deploy:");
  console.error("  CLOUDFLARE_ACCOUNT_ID=<your-account-id>");
  console.error("");
  console.error("Find it with:");
  console.error("  cd server && pnpm exec wrangler whoami");
  process.exit(1);
}

export function wranglerAccountConfig(env) {
  const id = env.CLOUDFLARE_ACCOUNT_ID?.trim();
  return id ? { account_id: id } : {};
}
