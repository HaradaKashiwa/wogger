import { Badge } from "@cloudflare/kumo/components/badge";
import type { IssueStatus } from "@wogger/types";

const labels: Record<IssueStatus, string> = {
  unresolved: "未解决",
  resolved: "已解决",
  ignored: "已忽略",
};

const variants: Record<IssueStatus, "error" | "success" | "neutral"> = {
  unresolved: "error",
  resolved: "success",
  ignored: "neutral",
};

export function IssueStatusBadge({ status }: { status: IssueStatus }) {
  return <Badge variant={variants[status]}>{labels[status]}</Badge>;
}
