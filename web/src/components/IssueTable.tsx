import { Empty } from "@cloudflare/kumo/components/empty";
import { Link } from "@cloudflare/kumo/components/link";
import { Table } from "@cloudflare/kumo/components/table";
import { Text } from "@cloudflare/kumo/components/text";
import { WarningCircle } from "@phosphor-icons/react";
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
      <Empty
        icon={<WarningCircle size={40} className="text-kumo-subtle" />}
        title="暂无 Issue"
        description="当前筛选条件下没有错误记录。"
        size="sm"
      />
    );
  }

  return (
    <Table layout="fixed">
      <Table.Header>
        <Table.Row>
          <Table.Head className="w-8" />
          <Table.Head>Issue</Table.Head>
          {showApp ? <Table.Head className="w-28">App</Table.Head> : null}
          <Table.Head className="w-24">Level</Table.Head>
          <Table.Head className="w-28">Status</Table.Head>
          <Table.Head className="w-20">次数</Table.Head>
          <Table.Head className="w-36">最后出现</Table.Head>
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

          return (
            <Table.Row key={issue.id}>
              <Table.Cell className="w-8">
                <IssueIndicator status={issue.status} />
              </Table.Cell>
              <Table.Cell>
                <Link href={href} variant="plain" className="block min-w-0">
                  <Text
                    variant="body"
                    size="sm"
                    bold={issue.status === "unresolved"}
                    truncate
                    DANGEROUS_className={cn(
                      issue.status === "unresolved" && "text-kumo-strong",
                    )}
                  >
                    {issue.title}
                  </Text>
                  {issue.culprit ? (
                    <Text variant="secondary" size="xs" truncate>
                      {issue.culprit}
                    </Text>
                  ) : null}
                </Link>
              </Table.Cell>
              {showApp ? (
                <Table.Cell>
                  <Text variant="secondary" size="xs" DANGEROUS_className="font-mono">
                    {issue.app_slug ?? "—"}
                  </Text>
                </Table.Cell>
              ) : null}
              <Table.Cell>
                <LevelBadge level={issue.level} />
              </Table.Cell>
              <Table.Cell>
                <IssueStatusBadge status={issue.status} />
              </Table.Cell>
              <Table.Cell>
                <Text variant="secondary" size="sm">
                  {issue.event_count}
                </Text>
              </Table.Cell>
              <Table.Cell>
                <RelativeTime timestamp={issue.last_seen} />
              </Table.Cell>
            </Table.Row>
          );
        })}
      </Table.Body>
    </Table>
  );
}
