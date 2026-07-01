import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");

export function envPath(name = ".env.deploy") {
  return path.join(ROOT, name);
}

export function loadEnv(name = ".env.deploy") {
  const file = envPath(name);
  const merged = {};

  if (fs.existsSync(envPath(".env.deploy.example"))) {
    Object.assign(merged, parseEnvFile(envPath(".env.deploy.example")));
  }
  if (fs.existsSync(file)) {
    Object.assign(merged, parseEnvFile(file));
  }

  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && value !== "") merged[key] = value;
  }

  return merged;
}

export function parseEnvFile(file) {
  const env = {};
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    let value = trimmed.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    env[key] = value;
  }
  return env;
}

export function saveEnv(updates, name = ".env.deploy") {
  const file = envPath(name);
  const current = fs.existsSync(file) ? parseEnvFile(file) : {};
  const next = { ...current, ...updates };

  const lines = [];
  if (fs.existsSync(envPath(".env.deploy.example"))) {
    for (const line of fs.readFileSync(envPath(".env.deploy.example"), "utf8").split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) {
        lines.push(line);
        continue;
      }
      const idx = trimmed.indexOf("=");
      if (idx === -1) {
        lines.push(line);
        continue;
      }
      const key = trimmed.slice(0, idx).trim();
      if (key in next) {
        lines.push(`${key}=${next[key]}`);
        delete next[key];
      } else {
        lines.push(line);
      }
    }
  }

  const remaining = Object.entries(next);
  if (remaining.length > 0) {
    if (lines.length > 0 && lines.at(-1) !== "") lines.push("");
    lines.push("# --- auto-generated ---");
    for (const [key, value] of remaining) {
      lines.push(`${key}=${value}`);
    }
  }

  fs.writeFileSync(file, lines.join("\n") + "\n");
}

export { ROOT };
