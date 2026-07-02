import type { ErrorTimelineBucket } from "@wogger/types";
import { Text } from "@cloudflare/kumo/components/text";
import { useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

function formatHourLabel(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

type HoveredBucket = {
  hour: string;
  count: number;
};

function ChartTooltip({
  bucket,
  tooltipRef,
}: {
  bucket: HoveredBucket;
  tooltipRef: RefObject<HTMLDivElement | null>;
}) {
  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={tooltipRef}
      className="pointer-events-none fixed z-50 rounded-md border border-kumo-line bg-kumo-elevated px-2 py-1.5 shadow-lg"
      style={{ left: 0, top: 0, transform: "translate(-50%, calc(-100% - 8px))" }}
    >
      <Text variant="secondary" size="xs" DANGEROUS_className="block tabular-nums">
        {formatHourLabel(bucket.hour)}
      </Text>
      <Text variant="body" size="xs" bold DANGEROUS_className="mt-0.5 block tabular-nums">
        {bucket.count} 次
      </Text>
    </div>,
    document.body,
  );
}

function setTooltipPosition(
  tooltipEl: HTMLDivElement | null,
  clientX: number,
  clientY: number,
) {
  if (!tooltipEl) return;
  tooltipEl.style.left = `${clientX}px`;
  tooltipEl.style.top = `${clientY}px`;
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
  const [hovered, setHovered] = useState<HoveredBucket | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const max = Math.max(1, ...buckets.map((b) => b.count));

  if (buckets.length === 0) {
    return (
      <Text variant="secondary" size="xs">
        暂无数据
      </Text>
    );
  }

  function showTooltip(event: React.MouseEvent<HTMLElement>, bucket: ErrorTimelineBucket) {
    setHovered({ hour: bucket.hour, count: bucket.count });
    requestAnimationFrame(() => {
      setTooltipPosition(tooltipRef.current, event.clientX, event.clientY);
    });
  }

  function moveTooltip(event: React.MouseEvent<HTMLElement>) {
    setTooltipPosition(tooltipRef.current, event.clientX, event.clientY);
  }

  return (
    <>
      <div className={compact ? "space-y-1" : "space-y-2"}>
        <div
          className="flex items-end gap-px rounded-md bg-kumo-recessed p-1"
          style={{ height }}
          role="img"
          aria-label="近24小时错误趋势"
          onMouseLeave={() => setHovered(null)}
        >
          {buckets.map((bucket) => {
            const active = hovered?.hour === bucket.hour;

            return (
              <div
                key={bucket.hour}
                className="flex h-full min-w-0 flex-1 flex-col justify-end"
                onMouseEnter={(event) => showTooltip(event, bucket)}
                onMouseMove={moveTooltip}
              >
                <div
                  className={cn(
                    "rounded-sm transition-colors",
                    active ? "bg-kumo-brand" : "bg-kumo-brand/80",
                  )}
                  style={{
                    height: `${Math.max((bucket.count / max) * 100, bucket.count > 0 ? 8 : 0)}%`,
                  }}
                />
              </div>
            );
          })}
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
      {hovered ? <ChartTooltip bucket={hovered} tooltipRef={tooltipRef} /> : null}
    </>
  );
}

export function errorsInTimeline(buckets: ErrorTimelineBucket[]): number {
  return buckets.reduce((sum, bucket) => sum + bucket.count, 0);
}
