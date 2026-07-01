import type { ErrorEvent } from "@wogger/types";

function topFrames(event: ErrorEvent, limit = 3): string {
  const frames = event.exception?.stacktrace?.frames ?? [];
  return frames
    .slice(-limit)
    .map((f) => `${f.filename ?? "?"}:${f.lineno ?? 0}:${f.function ?? "?"}`)
    .join("|");
}

export async function computeFingerprint(
  appId: string,
  event: ErrorEvent,
): Promise<string> {
  const type = event.exception?.type ?? "Error";
  const message = event.message ?? event.exception?.value ?? "";
  const frames = topFrames(event);
  const input = `${appId}|${type}|${frames}|${message}`;

  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function deriveIssueTitle(event: ErrorEvent): string {
  if (event.exception?.type && event.exception?.value) {
    return `${event.exception.type}: ${event.exception.value}`;
  }
  return event.message ?? "Unknown error";
}

export function deriveCulprit(event: ErrorEvent): string | null {
  const frames = event.exception?.stacktrace?.frames ?? [];
  const frame = [...frames].reverse().find((f) => f.in_app !== false) ?? frames.at(-1);
  if (!frame) return null;
  if (frame.filename && frame.function) {
    return `${frame.filename} in ${frame.function}`;
  }
  return frame.filename ?? frame.function ?? null;
}
