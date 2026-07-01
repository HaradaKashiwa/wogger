export function RelativeTime({ timestamp }: { timestamp: number }) {
  const date = new Date(timestamp);
  const absolute = date.toLocaleString("zh-CN");

  const rtf = new Intl.RelativeTimeFormat("zh-CN", { numeric: "auto" });
  const diffMs = timestamp - Date.now();
  const diffSec = Math.round(diffMs / 1000);
  const absSec = Math.abs(diffSec);

  let relative = absolute;
  if (absSec < 60) relative = rtf.format(diffSec, "second");
  else if (absSec < 3600) relative = rtf.format(Math.round(diffSec / 60), "minute");
  else if (absSec < 86400) relative = rtf.format(Math.round(diffSec / 3600), "hour");
  else relative = rtf.format(Math.round(diffSec / 86400), "day");

  return (
    <time className="text-kumo-subtle text-sm" dateTime={date.toISOString()} title={absolute}>
      {relative}
    </time>
  );
}
