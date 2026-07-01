import { Link } from "react-router";
import type { Issue } from "@wogger/types";
import { IssueIndicator } from "./IssueIndicator";
import { IssueStatusBadge } from "./IssueStatusBadge";
import { LevelBadge } from "./LevelBadge";
import { RelativeTime } from "./RelativeTime";
import { cn } from "@/lib/cn";

export function IssueTable({
  issues,
  orgSlug,
  appSlug,
  showApp,
}: {
  issues: (Issue & { app_slug?: string })[];
  orgSlug?: string;
  appSlug?: string;
  showApp?: boolean;
}) {
  if (issues.length === 0) {
    return (
      <div className="rounded-lg border border-kumo-line bg-kumo-elevated p-8 text-center text-kumo-subtle">
        暂无 Issue
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-kumo-line">
      <table className="w-full text-left text-sm">
        <thead className="bg-kumo-elevated text-kumo-subtle">
          <tr>
            <th className="w-1 px-2 py-2.5" />
            <th className="px-4 py-2.5 font-medium">Issue</th>
            {showApp ? <th className="px-4 py-2.5 font-medium">App</th> : null}
            <th className="px-4 py-2.5 font-medium">Level</th>
            <th className="px-4 py-2.5 font-medium">Status</th>
            <th className="px-4 py-2.5 font-medium">次数</th>
            <th className="px-4 py-2.5 font-medium">最后出现</th>
          </tr>
        </thead>
        <tbody>
          {issues.map((issue) => {
            const href =
              orgSlug && appSlug
                ? `/o/${orgSlug}/a/${appSlug}/issues/${issue.id}`
                : showApp && issue.app_slug && orgSlug
                  ? `/o/${orgSlug}/a/${issue.app_slug}/issues/${issue.id}`
                  : "#";

            return (
              <tr
                key={issue.id}
                className="border-t border-kumo-line hover:bg-kumo-recessed"
              >
                <td className="px-2 py-2.5">
                  <IssueIndicator status={issue.status} />
                </td>
                <td className="px-4 py-2.5">
                  <Link to={href} className="block min-w-0">
                    <span
                      className={cn(
                        "block truncate text-kumo-default",
                        issue.status === "unresolved" && "font-medium text-kumo-strong",
                      )}
                    >
                      {issue.title}
                    </span>
                    {issue.culprit ? (
                      <span className="block truncate text-kumo-subtle text-xs">
                        {issue.culprit}
                      </span>
                    ) : null}
                  </Link>
                </td>
                {showApp ? (
                  <td className="px-4 py-2.5 font-mono text-xs text-kumo-subtle">
                    {issue.app_slug ?? "—"}
                  </td>
                ) : null}
                <td className="px-4 py-2.5">
                  <LevelBadge level={issue.level} />
                </td>
                <td className="px-4 py-2.5">
                  <IssueStatusBadge status={issue.status} />
                </td>
                <td className="px-4 py-2.5 text-kumo-subtle">{issue.event_count}</td>
                <td className="px-4 py-2.5">
                  <RelativeTime timestamp={issue.last_seen} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
