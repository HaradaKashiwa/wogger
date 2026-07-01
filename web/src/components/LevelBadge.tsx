import { Badge } from "@cloudflare/kumo/components/badge";

const variants = {
  fatal: "error",
  error: "error",
  warning: "warning",
  info: "info",
} as const;

export function LevelBadge({ level }: { level: string }) {
  const variant = variants[level as keyof typeof variants] ?? "neutral";
  return <Badge variant={variant}>{level}</Badge>;
}
