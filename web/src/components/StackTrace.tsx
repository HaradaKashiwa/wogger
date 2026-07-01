import type { StackTrace as StackTraceType } from "@wogger/types";
import { cn } from "@/lib/cn";

export function StackTrace({ stacktrace }: { stacktrace?: StackTraceType }) {
  const frames = stacktrace?.frames ?? [];
  if (frames.length === 0) {
    return (
      <div className="rounded-md bg-kumo-recessed p-4 text-kumo-subtle text-sm">
        无 stack trace
      </div>
    );
  }

  return (
    <ol className="overflow-auto rounded-md bg-kumo-recessed p-4 font-mono text-sm">
      {[...frames].reverse().map((frame, index) => (
        <li
          key={`${frame.filename}-${frame.lineno}-${index}`}
          className={cn(
            "border-b border-kumo-line py-2 last:border-b-0",
            frame.in_app === false && "text-kumo-inactive",
          )}
        >
          <span className="text-kumo-strong">{frame.function ?? "<anonymous>"}</span>
          <span className="text-kumo-subtle">
            {" "}
            at {frame.filename ?? "?"}:{frame.lineno ?? 0}
          </span>
        </li>
      ))}
    </ol>
  );
}
