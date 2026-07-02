export interface ParsedDsn {
  publicKey: string;
  host: string;
  orgSlug: string;
  appSlug: string;
}

export function parseDsn(dsn: string): ParsedDsn {
  let parsed: URL;
  try {
    parsed = new URL(dsn);
  } catch {
    throw new Error(`Invalid Wogger DSN: ${dsn}`);
  }

  const publicKey = parsed.username;
  const host = parsed.host;
  const segments = parsed.pathname.replace(/^\/+|\/+$/g, "").split("/");

  if (!publicKey || segments.length < 2) {
    throw new Error("Invalid Wogger DSN path: expected /org/app");
  }

  return {
    publicKey,
    host,
    orgSlug: segments[0]!,
    appSlug: segments[1]!,
  };
}

export function ingestUrl(dsn: ParsedDsn): string {
  return `https://${dsn.host}/api/${dsn.orgSlug}/${dsn.appSlug}/store/`;
}
