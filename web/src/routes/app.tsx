import { Button } from "@cloudflare/kumo/components/button";
import { Input } from "@cloudflare/kumo/components/input";
import { LayerCard } from "@cloudflare/kumo/components/layer-card";
import { Link } from "@cloudflare/kumo/components/link";
import { Tabs } from "@cloudflare/kumo/components/tabs";
import { Text } from "@cloudflare/kumo/components/text";
import { useLoaderData, useParams, useSearchParams } from "react-router";
import { useState } from "react";
import { CopyableId } from "@/components/CopyableId";
import { ClientMetaPanel } from "@/components/ClientMeta";
import { EnvironmentBadge } from "@/components/EnvironmentBadge";
import { IssueStatusBadge } from "@/components/IssueStatusBadge";
import { IssueTable } from "@/components/IssueTable";
import { LevelBadge } from "@/components/LevelBadge";
import { PageHeader } from "@/components/PageHeader";
import { RelativeTime } from "@/components/RelativeTime";
import { StackTrace } from "@/components/StackTrace";
import type { ErrorEvent, EventIndex, Issue } from "@wogger/types";

export function AppOverviewPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="应用概览"
        description="近 24h 错误趋势与 Top Issues 待接入 AE 指标。"
      />
      <LayerCard className="p-8">
        <Text variant="secondary" size="sm">
          Analytics Engine 图表占位
        </Text>
      </LayerCard>
    </div>
  );
}

export function IssueListPage() {
  const { orgSlug, appSlug } = useParams();
  const { issues } = useLoaderData() as { issues: Issue[] };
  const [params, setParams] = useSearchParams();

  return (
    <div className="space-y-4">
      <PageHeader
        title="Issues"
        description="未解决与历史错误列表。"
        actions={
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
        }
      />
      <IssueTable issues={issues} orgSlug={orgSlug} appSlug={appSlug} />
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
          <Text variant="heading2" as="h1">
            {issue.title}
          </Text>
          {issue.culprit ? (
            <Text variant="secondary" size="sm">
              {issue.culprit}
            </Text>
          ) : null}
        </div>

        <div className="space-y-2">
          <Text variant="heading3" as="h2">
            Events
          </Text>
          <LayerCard className="overflow-hidden">
            <ul className="divide-y divide-kumo-line">
              {events.map((event) => (
                <li key={event.id}>
                  <Link
                    href={`/o/${orgSlug}/a/${appSlug}/events/${event.id}`}
                    variant="plain"
                    className="flex items-center justify-between px-4 py-3 hover:bg-kumo-recessed"
                  >
                    <div>
                      <Text variant="body" size="sm">
                        {event.message ?? event.id}
                      </Text>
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
          </LayerCard>
        </div>
      </div>

      <LayerCard className="space-y-4 p-4">
        <Meta label="Event 计数" value={String(issue.event_count)} />
        <Meta label="首次出现">
          <RelativeTime timestamp={issue.first_seen} />
        </Meta>
        <Meta label="最后出现">
          <RelativeTime timestamp={issue.last_seen} />
        </Meta>
        <CopyableId value={issue.id} label="Issue ID" />
      </LayerCard>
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
      <Text variant="secondary" size="xs" DANGEROUS_className="uppercase tracking-wide">
        {label}
      </Text>
      <div className="mt-1">
        {children ?? (
          <Text variant="body" size="sm">
            {value}
          </Text>
        )}
      </div>
    </div>
  );
}

export function EventDetailPage() {
  const { index, payload } = useLoaderData() as {
    index: EventIndex;
    payload: ErrorEvent | null;
  };
  const [tab, setTab] = useState<"client" | "stack" | "request" | "raw">("client");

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
            <Text variant="secondary" size="sm">
              release {index.release}
            </Text>
          ) : null}
        </div>
      </div>

      <Tabs
        variant="underline"
        value={tab}
        onValueChange={(v) => setTab(v as typeof tab)}
        tabs={[
          { value: "client", label: "Client" },
          { value: "stack", label: "Stack trace" },
          { value: "request", label: "Request" },
          { value: "raw", label: "Raw JSON" },
        ]}
      />

      {tab === "client" ? <ClientMetaPanel index={index} payload={payload} /> : null}
      {tab === "stack" ? (
        <StackTrace stacktrace={payload?.exception?.stacktrace} />
      ) : null}
      {tab === "request" ? (
        <LayerCard className="p-4">
          <pre className="overflow-auto font-mono text-xs text-kumo-subtle">
            {JSON.stringify(payload?.request ?? {}, null, 2)}
          </pre>
        </LayerCard>
      ) : null}
      {tab === "raw" ? (
        <LayerCard className="p-4">
          <pre className="overflow-auto font-mono text-xs text-kumo-subtle">
            {JSON.stringify(payload ?? index, null, 2)}
          </pre>
        </LayerCard>
      ) : null}
    </div>
  );
}

export function MetricsPage() {
  return (
    <div className="space-y-4">
      <PageHeader title="指标" description="Analytics Engine 错误趋势与分布。" />
      <LayerCard className="p-8">
        <Text variant="secondary" size="sm">
          Analytics Engine 图表占位
        </Text>
      </LayerCard>
    </div>
  );
}

export function AppSettingsPage() {
  const { app } = useLoaderData() as {
    app: import("@wogger/types").Application & { dsn: string };
  };
  const { orgSlug, appSlug } = useParams();
  const [dsn, setDsn] = useState(app.dsn);
  const [message, setMessage] = useState<string | null>(null);

  async function rotateDsn() {
    if (!orgSlug || !appSlug) return;
    const { api } = await import("@/api/client");
    const res = await api.rotateDsn(orgSlug, appSlug);
    setDsn(res.dsn);
    setMessage(`新 Secret: ${res.dsn_secret_key}`);
  }

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="应用设置" description="DSN、采样率与危险操作。" />

      <LayerCard className="space-y-3 p-4">
        <Text variant="heading3" as="h2">
          DSN
        </Text>
        <CopyableId value={dsn} />
      </LayerCard>

      <LayerCard className="space-y-3 p-4">
        <Meta label="采样率" value={`${Math.round(app.sample_rate * 100)}%`} />
        <Meta label="保留天数" value={String(app.retention_days)} />
        <Meta label="状态" value={app.status} />
      </LayerCard>

      <LayerCard className="space-y-3 border-kumo-danger p-4">
        <Text variant="error" as="h2" size="base" bold>
          危险操作
        </Text>
        <Button variant="destructive" onClick={rotateDsn}>
          轮换 DSN Secret
        </Button>
        {message ? (
          <Text variant="secondary" size="xs" DANGEROUS_className="font-mono">
            {message}
          </Text>
        ) : null}
      </LayerCard>
    </div>
  );
}
