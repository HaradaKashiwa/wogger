import { Link, useLoaderData, useParams, useSearchParams } from "react-router";
import { Button } from "@cloudflare/kumo/components/button";
import { Input } from "@cloudflare/kumo/components/input";
import { IssueTable } from "@/components/IssueTable";
import { CopyableId } from "@/components/CopyableId";
import { EnvironmentBadge } from "@/components/EnvironmentBadge";
import { IssueStatusBadge } from "@/components/IssueStatusBadge";
import { LevelBadge } from "@/components/LevelBadge";
import { RelativeTime } from "@/components/RelativeTime";
import { StackTrace } from "@/components/StackTrace";
import type { ErrorEvent, EventIndex, Issue } from "@wogger/types";
import { useState } from "react";

export function AppOverviewPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-kumo-strong text-xl font-semibold">应用概览</h1>
      <p className="text-kumo-subtle text-sm">近 24h 错误趋势与 Top Issues 待接入 AE 指标。</p>
    </div>
  );
}

export function IssueListPage() {
  const { orgSlug, appSlug } = useParams();
  const { issues } = useLoaderData() as { issues: Issue[] };
  const [params, setParams] = useSearchParams();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-kumo-strong text-xl font-semibold">Issues</h1>
        <div className="flex gap-2">
          <Input
            placeholder="搜索..."
            defaultValue={params.get("q") ?? ""}
            onChange={(e) => {
              const next = new URLSearchParams(params);
              if (e.target.value) next.set("q", e.target.value);
              else next.delete("q");
              setParams(next);
            }}
            className="w-48"
          />
        </div>
      </div>
      <IssueTable
        issues={issues}
        orgSlug={orgSlug}
        appSlug={appSlug}
      />
    </div>
  );
}

export function IssueDetailPage() {
  const { orgSlug, appSlug } = useParams();
  const { issue, events } = useLoaderData() as {
    issue: Issue;
    events: EventIndex[];
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-4">
        <div className="space-y-2">
          <IssueStatusBadge status={issue.status} />
          <h1 className="text-kumo-strong text-xl font-semibold">{issue.title}</h1>
          {issue.culprit ? (
            <p className="text-kumo-subtle text-sm">{issue.culprit}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <h2 className="text-kumo-strong text-base font-medium">Events</h2>
          <ul className="divide-y divide-kumo-line overflow-hidden rounded-lg border border-kumo-line">
            {events.map((event) => (
              <li key={event.id}>
                <Link
                  to={`/o/${orgSlug}/a/${appSlug}/events/${event.id}`}
                  className="flex items-center justify-between px-4 py-3 hover:bg-kumo-recessed"
                >
                  <div>
                    <p className="text-kumo-default text-sm">{event.message ?? event.id}</p>
                    <div className="mt-1 flex gap-2">
                      {event.environment ? (
                        <EnvironmentBadge environment={event.environment} />
                      ) : null}
                      {event.level ? <LevelBadge level={event.level} /> : null}
                    </div>
                  </div>
                  <RelativeTime timestamp={event.timestamp} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <aside className="space-y-4 rounded-lg border border-kumo-line bg-kumo-elevated p-4">
        <Meta label="Event 计数" value={String(issue.event_count)} />
        <Meta label="首次出现">
          <RelativeTime timestamp={issue.first_seen} />
        </Meta>
        <Meta label="最后出现">
          <RelativeTime timestamp={issue.last_seen} />
        </Meta>
        <CopyableId value={issue.id} label="Issue ID" />
      </aside>
    </div>
  );
}

function Meta({
  label,
  value,
  children,
}: {
  label: string;
  value?: string;
  children?: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-kumo-subtle text-xs uppercase tracking-wide">{label}</p>
      <div className="text-kumo-default mt-1 text-sm">{children ?? value}</div>
    </div>
  );
}

export function EventDetailPage() {
  const { index, payload } = useLoaderData() as {
    index: EventIndex;
    payload: ErrorEvent | null;
  };
  const [tab, setTab] = useState<"stack" | "request" | "raw">("stack");

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <CopyableId value={index.id} label="Event ID" />
        <div className="flex flex-wrap gap-2">
          <RelativeTime timestamp={index.timestamp} />
          {index.environment ? (
            <EnvironmentBadge environment={index.environment} />
          ) : null}
          {index.release ? (
            <span className="text-kumo-subtle text-sm">release {index.release}</span>
          ) : null}
        </div>
      </div>

      <div className="flex gap-2 border-b border-kumo-line">
        {(
          [
            ["stack", "Stack trace"],
            ["request", "Request"],
            ["raw", "Raw JSON"],
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            variant={tab === key ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setTab(key)}
          >
            {label}
          </Button>
        ))}
      </div>

      {tab === "stack" ? (
        <StackTrace stacktrace={payload?.exception?.stacktrace} />
      ) : null}
      {tab === "request" ? (
        <pre className="overflow-auto rounded-md bg-kumo-recessed p-4 font-mono text-xs">
          {JSON.stringify(payload?.request ?? {}, null, 2)}
        </pre>
      ) : null}
      {tab === "raw" ? (
        <pre className="overflow-auto rounded-md bg-kumo-recessed p-4 font-mono text-xs">
          {JSON.stringify(payload ?? index, null, 2)}
        </pre>
      ) : null}
    </div>
  );
}

export function MetricsPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-kumo-strong text-xl font-semibold">指标</h1>
      <div className="rounded-lg border border-kumo-line bg-kumo-elevated p-8 text-kumo-subtle">
        Analytics Engine 图表占位
      </div>
    </div>
  );
}

export function AppSettingsPage() {
  const { app } = useLoaderData() as { app: import("@wogger/types").Application };
  const { orgSlug, appSlug } = useParams();
  const [message, setMessage] = useState<string | null>(null);

  async function rotateDsn() {
    if (!orgSlug || !appSlug) return;
    const { api } = await import("@/api/client");
    const res = await api.rotateDsn(orgSlug, appSlug);
    setMessage(`新 Secret: ${res.dsn_secret_key}`);
  }

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-kumo-strong text-xl font-semibold">应用设置</h1>

      <section className="space-y-3 rounded-lg border border-kumo-line bg-kumo-elevated p-4">
        <h2 className="text-kumo-strong text-base font-medium">DSN</h2>
        <CopyableId
          value={`https://${app.dsn_public_key}@ingest/${orgSlug}/${appSlug}`}
        />
      </section>

      <section className="space-y-3 rounded-lg border border-kumo-line bg-kumo-elevated p-4">
        <Meta label="采样率" value={`${Math.round(app.sample_rate * 100)}%`} />
        <Meta label="保留天数" value={String(app.retention_days)} />
        <Meta label="状态" value={app.status} />
      </section>

      <section className="space-y-3 rounded-lg border border-kumo-danger p-4">
        <h2 className="text-kumo-danger text-base font-medium">危险操作</h2>
        <Button variant="destructive" onClick={rotateDsn}>
          轮换 DSN Secret
        </Button>
        {message ? <p className="font-mono text-xs text-kumo-subtle">{message}</p> : null}
      </section>
    </div>
  );
}
