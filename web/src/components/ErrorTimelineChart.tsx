import type { ErrorTimelineBucket } from "@wogger/types";
import { Text } from "@cloudflare/kumo/components/text";

function formatHourLabel(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ErrorTimelineChart({
  buckets,
  height = 56,
  compact = false,
}: {
  buckets: ErrorTimelineBucket[];
  height?: number;
  compact?: boolean;
}) {
  const max = Math.max(1, ...buckets.map((b) => b.count));

  if (buckets.length === 0) {
    return (
      <Text variant="secondary" size="xs">
        暂无数据
      </Text>
    );
  }

  return (
    <div className={compact ? "space-y-1" : "space-y-2"}>
      <div
        className="flex items-end gap-px rounded-md bg-kumo-recessed p-1"
        style={{ height }}
        role="img"
        aria-label="近24小时错误趋势"
      >
        {buckets.map((bucket) => (
          <div
            key={bucket.hour}
            className="min-w-0 flex-1 rounded-sm bg-kumo-brand/80"
            style={{
              height: `${Math.max((bucket.count / max) * 100, bucket.count > 0 ? 8 : 0)}%`,
            }}
            title={`${formatHourLabel(bucket.hour)}: ${bucket.count}`}
          />
        ))}
      </div>
      {!compact ? (
        <div className="flex justify-between">
          <Text variant="secondary" size="xs">
            {formatHourLabel(buckets[0]?.hour ?? "")}
          </Text>
          <Text variant="secondary" size="xs">
            {formatHourLabel(buckets.at(-1)?.hour ?? "")}
          </Text>
        </div>
      ) : null}
    </div>
  );
}

export function errorsInTimeline(buckets: ErrorTimelineBucket[]): number {
  return buckets.reduce((sum, bucket) => sum + bucket.count, 0);
}
