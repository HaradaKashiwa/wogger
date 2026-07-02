import { Empty } from "@cloudflare/kumo/components/empty";
import { Link } from "@cloudflare/kumo/components/link";
import { Table } from "@cloudflare/kumo/components/table";
import { Text } from "@cloudflare/kumo/components/text";
import { SquaresFour } from "@phosphor-icons/react";
import type { AppWithTimeline } from "@/api/client";
import { DataTable, tableCellTruncateClassName } from "./DataTable";
import { ErrorTimelineChart } from "./ErrorTimelineChart";

export function AppTable({
  apps,
  orgSlug,
  showTimeline = false,
}: {
  apps: AppWithTimeline[];
  orgSlug: string;
  showTimeline?: boolean;
}) {
  if (apps.length === 0) {
    return (
      <Empty
        icon={<SquaresFour size={40} className="text-kumo-subtle" />}
        title="暂无应用"
        description="创建第一个应用以开始采集错误。"
        size="sm"
      />
    );
  }

  return (
    <DataTable>
      <Table layout="fixed">
        <Table.Header>
          <Table.Row>
            <Table.Head className={tableCellTruncateClassName()}>名称</Table.Head>
            <Table.Head className="w-40 whitespace-nowrap">Slug</Table.Head>
            <Table.Head className="w-32 whitespace-nowrap">平台</Table.Head>
            <Table.Head className="w-28 whitespace-nowrap">状态</Table.Head>
            {showTimeline ? (
              <Table.Head className="w-36 whitespace-nowrap">近24h</Table.Head>
            ) : null}
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {apps.map((app) => (
            <Table.Row key={app.id}>
              <Table.Cell className={tableCellTruncateClassName()}>
                <Link href={`/o/${orgSlug}/a/${app.slug}`} variant="plain" className="block min-w-0 overflow-hidden">
                  <Text variant="body" size="sm" bold truncate DANGEROUS_className="block min-w-0">
                    {app.name}
                  </Text>
                </Link>
              </Table.Cell>
              <Table.Cell className="whitespace-nowrap">
                <Text variant="secondary" size="xs" DANGEROUS_className="font-mono">
                  {app.slug}
                </Text>
              </Table.Cell>
              <Table.Cell className="whitespace-nowrap">
                <Text variant="body" size="sm">
                  {app.platform ?? "—"}
                </Text>
              </Table.Cell>
              <Table.Cell className="whitespace-nowrap">
                <Text variant="body" size="sm">
                  {app.status}
                </Text>
              </Table.Cell>
              {showTimeline ? (
                <Table.Cell className="w-36">
                  {app.hourly_errors ? (
                    <div className="min-w-0 space-y-1">
                      <ErrorTimelineChart buckets={app.hourly_errors} height={32} compact />
                      <Text variant="secondary" size="xs" DANGEROUS_className="tabular-nums">
                        {app.errors_24h ?? 0} 次
                      </Text>
                    </div>
                  ) : (
                    <Text variant="secondary" size="xs">
                      —
                    </Text>
                  )}
                </Table.Cell>
              ) : null}
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
    </DataTable>
  );
}
