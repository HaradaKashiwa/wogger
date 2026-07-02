import { LayerCard } from "@cloudflare/kumo/components/layer-card";
import { Link } from "@cloudflare/kumo/components/link";
import { Text } from "@cloudflare/kumo/components/text";
import type { MetricsBreakdownItem, MetricsTopIssue } from "@wogger/types";
import { cn } from "@/lib/cn";

function formatDelta(current: number, previous: number): string {
  if (previous === 0) {
    return current === 0 ? "—" : "+100%";
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return "0%";
  return pct > 0 ? `+${pct}%` : `${pct}%`;
}

export function MetricsStatCard({
  label,
  value,
  hint,
  className,
}: {
  label: string;
  value: string | number;
  hint?: string;
  className?: string;
}) {
  return (
    <LayerCard className={cn("p-4", className)}>
      <Text variant="secondary" size="xs" DANGEROUS_className="uppercase tracking-wide">
        {label}
      </Text>
      <Text variant="heading2" as="p" DANGEROUS_className="mt-2 tabular-nums">
        {value}
      </Text>
      {hint ? (
        <Text variant="secondary" size="xs" DANGEROUS_className="mt-1 tabular-nums">
          {hint}
        </Text>
      ) : null}
    </LayerCard>
  );
}

export function MetricsStatGrid({
  total,
  previousTotal,
  affectedUsers,
  newIssues,
  unresolvedIssues,
  hours,
}: {
  total: number;
  previousTotal: number;
  affectedUsers: number;
  newIssues: number;
  unresolvedIssues: number;
  hours: number;
}) {
  const delta = formatDelta(total, previousTotal);

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <MetricsStatCard
        label={`${hours}h 错误`}
        value={total}
        hint={`较上 ${hours}h ${delta}`}
      />
      <MetricsStatCard label="受影响用户" value={affectedUsers} />
      <MetricsStatCard label="新 Issue" value={newIssues} />
      <MetricsStatCard label="未解决 Issue" value={unresolvedIssues} />
    </div>
  );
}

export function MetricsBreakdownCard({
  title,
  items,
  total,
}: {
  title: string;
  items: MetricsBreakdownItem[];
  total: number;
}) {
  if (items.length === 0) return null;

  const max = Math.max(1, ...items.map((item) => item.count));

  return (
    <LayerCard className="space-y-3 p-4">
      <Text variant="heading3" as="h2">
        {title}
      </Text>
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.key} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <Text variant="body" size="sm" truncate title={item.key} DANGEROUS_className="min-w-0">
                {item.key}
              </Text>
              <Text variant="secondary" size="sm" DANGEROUS_className="shrink-0 tabular-nums">
                {item.count}
                <span className="text-kumo-subtle">
                  {" "}
                  ({total > 0 ? Math.round((item.count / total) * 100) : 0}%)
                </span>
              </Text>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-kumo-recessed">
              <div
                className="h-full rounded-full bg-kumo-brand/80"
                style={{ width: `${(item.count / max) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </LayerCard>
  );
}

export function MetricsTopIssuesCard({
  issues,
  orgSlug,
  appSlug,
  total,
}: {
  issues: MetricsTopIssue[];
  orgSlug: string;
  appSlug: string;
  total: number;
}) {
  if (issues.length === 0) return null;

  const max = Math.max(1, ...issues.map((issue) => issue.count));

  return (
    <LayerCard className="space-y-3 p-4">
      <Text variant="heading3" as="h2">
        Top Issues
      </Text>
      <ul className="space-y-3">
        {issues.map((issue) => (
          <li key={issue.id} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <Link
                href={`/o/${orgSlug}/a/${appSlug}/issues/${issue.id}`}
                variant="plain"
                className="min-w-0 flex-1 overflow-hidden"
              >
                <Text variant="body" size="sm" truncate title={issue.title}>
                  {issue.title}
                </Text>
              </Link>
              <Text variant="secondary" size="sm" DANGEROUS_className="shrink-0 tabular-nums">
                {issue.count}
                <span className="text-kumo-subtle">
                  {" "}
                  ({total > 0 ? Math.round((issue.count / total) * 100) : 0}%)
                </span>
              </Text>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-kumo-recessed">
              <div
                className="h-full rounded-full bg-kumo-brand/80"
                style={{ width: `${(issue.count / max) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </LayerCard>
  );
}
