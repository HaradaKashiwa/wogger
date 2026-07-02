import { Empty } from "@cloudflare/kumo/components/empty";
import { Link } from "@cloudflare/kumo/components/link";
import { Table } from "@cloudflare/kumo/components/table";
import { Text } from "@cloudflare/kumo/components/text";
import { ClockCounterClockwise } from "@phosphor-icons/react";
import type { EventIndex } from "@wogger/types";
import { DataTable, tableCellTruncateClassName } from "./DataTable";
import { EnvironmentBadge } from "./EnvironmentBadge";
import { LevelBadge } from "./LevelBadge";
import { RelativeTime } from "./RelativeTime";

export function EventList({
  events,
  orgSlug,
  appSlug,
}: {
  events: EventIndex[];
  orgSlug: string;
  appSlug: string;
}) {
  if (events.length === 0) {
    return (
      <Empty
        icon={<ClockCounterClockwise size={40} className="text-kumo-subtle" />}
        title="暂无 Event"
        description="该 Issue 还没有关联的事件记录。"
        size="sm"
      />
    );
  }

  return (
    <DataTable>
      <Table layout="fixed">
        <Table.Header>
          <Table.Row>
            <Table.Head className={tableCellTruncateClassName()}>Message</Table.Head>
            <Table.Head className="w-36 whitespace-nowrap">环境 / Level</Table.Head>
            <Table.Head className="w-32 whitespace-nowrap">时间</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {events.map((event) => (
            <Table.Row key={event.id}>
              <Table.Cell className={tableCellTruncateClassName()}>
                <Link
                  href={`/o/${orgSlug}/a/${appSlug}/events/${event.id}`}
                  variant="plain"
                  className="block min-w-0 overflow-hidden hover:underline"
                >
                  <Text
                    variant="body"
                    size="sm"
                    truncate
                    title={event.message ?? event.id}
                    DANGEROUS_className="block min-w-0"
                  >
                    {event.message ?? event.id}
                  </Text>
                </Link>
              </Table.Cell>
              <Table.Cell className="whitespace-nowrap">
                <div className="flex flex-wrap items-center gap-1.5">
                  {event.environment ? (
                    <EnvironmentBadge environment={event.environment} />
                  ) : null}
                  {event.level ? <LevelBadge level={event.level} /> : null}
                  {!event.environment && !event.level ? (
                    <Text variant="secondary" size="xs">
                      —
                    </Text>
                  ) : null}
                </div>
              </Table.Cell>
              <Table.Cell className="whitespace-nowrap">
                <RelativeTime timestamp={event.timestamp} />
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
    </DataTable>
  );
}
