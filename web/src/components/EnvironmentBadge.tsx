import { Badge } from "@cloudflare/kumo/components/badge";

const variants: Record<string, "error" | "warning" | "neutral"> = {
  production: "error",
  staging: "warning",
  development: "neutral",
};

export function EnvironmentBadge({ environment }: { environment: string }) {
  const variant = variants[environment.toLowerCase()] ?? "neutral";
  return <Badge variant={variant}>{environment}</Badge>;
}
