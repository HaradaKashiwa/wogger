import { Checkbox } from "@cloudflare/kumo/components/checkbox";
import { Empty } from "@cloudflare/kumo/components/empty";
import { Link } from "@cloudflare/kumo/components/link";
import { Table } from "@cloudflare/kumo/components/table";
import { Text } from "@cloudflare/kumo/components/text";
import { WarningCircle } from "@phosphor-icons/react";
import type { IssueWithTimeline } from "@/api/client";
import { DataTable, tableCellTruncateClassName } from "./DataTable";
import { ErrorTimelineChart } from "./ErrorTimelineChart";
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
  showIndicator = true,
  selectable = false,
  selectedIds,
  onToggleIssue,
  onToggleAll,
}: {
  issues: (IssueWithTimeline & { app_slug?: string })[];
  orgSlug?: string;
  appSlug?: string;
  showApp?: boolean;
  showIndicator?: boolean;
  selectable?: boolean;
  selectedIds?: Set<string>;
  onToggleIssue?: (issueId: string, selected: boolean) => void;
  onToggleAll?: (selected: boolean) => void;
}) {
  if (issues.length === 0) {
    return (
      <Empty
        icon={<WarningCircle size={40} className="text-kumo-subtle" />}
        title="暂无 Issue"
        description="当前筛选条件下没有错误记录。"
        size="sm"
      />
    );
  }

  const selectableIssues = selectable
    ? issues.filter((issue) => issue.status === "unresolved")
    : [];
  const allSelectableSelected =
    selectableIssues.length > 0 &&
    selectableIssues.every((issue) => selectedIds?.has(issue.id));
  const someSelectableSelected =
    selectableIssues.some((issue) => selectedIds?.has(issue.id)) && !allSelectableSelected;
  const showLeadingColumn = selectable || showIndicator;

  return (
    <DataTable>
      <Table layout="fixed">
        <Table.Header>
          <Table.Row>
            {showLeadingColumn ? (
              selectable ? (
                <Table.Head className="w-10">
                  <Checkbox
                    aria-label="全选未解决 Issue"
                    checked={allSelectableSelected}
                    indeterminate={someSelectableSelected}
                    disabled={selectableIssues.length === 0}
                    onCheckedChange={(checked) => onToggleAll?.(checked === true)}
                  />
                </Table.Head>
              ) : (
                <Table.Head className="w-10" />
              )
            ) : null}
            <Table.Head className={tableCellTruncateClassName()}>Issue</Table.Head>
            {showApp ? <Table.Head className="w-28 whitespace-nowrap">App</Table.Head> : null}
            <Table.Head className="w-24 whitespace-nowrap">Level</Table.Head>
            <Table.Head className="w-28 whitespace-nowrap">Status</Table.Head>
            <Table.Head className="w-28 whitespace-nowrap">报告 / 用户</Table.Head>
            <Table.Head className="w-36 whitespace-nowrap">近24h</Table.Head>
            <Table.Head className="w-32 whitespace-nowrap">最后出现</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {issues.map((issue) => {
            const href =
              orgSlug && appSlug
                ? `/o/${orgSlug}/a/${appSlug}/issues/${issue.id}`
                : showApp && issue.app_slug && orgSlug
                  ? `/o/${orgSlug}/a/${issue.app_slug}/issues/${issue.id}`
                  : "#";
            const canSelect = selectable && issue.status === "unresolved";

            return (
              <Table.Row key={issue.id}>
                {showLeadingColumn ? (
                  <Table.Cell className="w-10">
                    {canSelect ? (
                      <Checkbox
                        aria-label={`选择 ${issue.title}`}
                        checked={selectedIds?.has(issue.id) ?? false}
                        onCheckedChange={(checked) =>
                          onToggleIssue?.(issue.id, checked === true)
                        }
                      />
                    ) : (
                      <IssueIndicator status={issue.status} />
                    )}
                  </Table.Cell>
                ) : null}
                <Table.Cell className={tableCellTruncateClassName()}>
                  <Link href={href} variant="plain" className="block min-w-0 overflow-hidden">
                    <Text
                      variant="body"
                      size="sm"
                      bold={issue.status === "unresolved"}
                      truncate
                      title={issue.title}
                      DANGEROUS_className={cn(
                        "block min-w-0",
                        issue.status === "unresolved" && "text-kumo-strong",
                      )}
                    >
                      {issue.title}
                    </Text>
                    {issue.culprit ? (
                      <Text
                        variant="secondary"
                        size="xs"
                        truncate
                        title={issue.culprit}
                        DANGEROUS_className="mt-0.5 block min-w-0"
                      >
                        {issue.culprit}
                      </Text>
                    ) : null}
                  </Link>
                </Table.Cell>
                {showApp ? (
                  <Table.Cell className="whitespace-nowrap">
                    <Text variant="secondary" size="xs" DANGEROUS_className="font-mono">
                      {issue.app_slug ?? "—"}
                    </Text>
                  </Table.Cell>
                ) : null}
                <Table.Cell className="whitespace-nowrap">
                  <LevelBadge level={issue.level} />
                </Table.Cell>
                <Table.Cell className="whitespace-nowrap">
                  <IssueStatusBadge status={issue.status} />
                </Table.Cell>
                <Table.Cell className="whitespace-nowrap">
                  <Text variant="secondary" size="sm" DANGEROUS_className="tabular-nums">
                    {issue.event_count}
                    <span className="text-kumo-subtle"> / </span>
                    {issue.user_count ?? 0}
                  </Text>
                </Table.Cell>
                <Table.Cell className="w-36">
                  {issue.hourly_errors ? (
                    <div className="min-w-0 space-y-1">
                      <ErrorTimelineChart buckets={issue.hourly_errors} height={32} compact />
                      <Text variant="secondary" size="xs" DANGEROUS_className="tabular-nums">
                        {issue.errors_24h ?? 0} 次
                      </Text>
                    </div>
                  ) : (
                    <Text variant="secondary" size="xs">
                      —
                    </Text>
                  )}
                </Table.Cell>
                <Table.Cell className="whitespace-nowrap">
                  <RelativeTime timestamp={issue.last_seen} />
                </Table.Cell>
              </Table.Row>
            );
          })}
        </Table.Body>
      </Table>
    </DataTable>
  );
}
