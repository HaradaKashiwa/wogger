import { cn } from "@/lib/cn";

export function DataTable({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn("wogger-table-wrap", className)}>{children}</div>;
}

export function tableCellTruncateClassName(extra?: string) {
  return cn("max-w-0 overflow-hidden", extra);
}
