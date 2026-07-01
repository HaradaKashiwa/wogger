import { cn } from "@/lib/cn";
import type { IssueStatus } from "@wogger/types";

export function IssueIndicator({
  status,
  className,
}: {
  status: IssueStatus;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block w-0.5 self-stretch rounded-full bg-transparent",
        status === "unresolved" && "bg-kumo-danger",
        className,
      )}
    />
  );
}
