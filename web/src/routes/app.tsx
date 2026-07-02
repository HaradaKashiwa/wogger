import { Button, LinkButton } from "@cloudflare/kumo/components/button";
import { Input } from "@cloudflare/kumo/components/input";
import { LayerCard } from "@cloudflare/kumo/components/layer-card";
import { Tabs } from "@cloudflare/kumo/components/tabs";
import { Text } from "@cloudflare/kumo/components/text";
import { useLoaderData, useParams, useRevalidator, useSearchParams } from "react-router";
import { useCallback, useEffect, useState } from "react";
import { CopyableId } from "@/components/CopyableId";
import { ClientMetaPanel } from "@/components/ClientMeta";
import { EnvironmentBadge } from "@/components/EnvironmentBadge";
import { IssueStatusBadge } from "@/components/IssueStatusBadge";
import { IssueTable } from "@/components/IssueTable";
import { PageHeader } from "@/components/PageHeader";
import { RelativeTime } from "@/components/RelativeTime";
import { StackTrace } from "@/components/StackTrace";
import {
  MetricsBreakdownCard,
  MetricsStatGrid,
  MetricsTopIssuesCard,
} from "@/components/MetricsBreakdown";
import { Grid } from "@cloudflare/kumo/components/grid";
import { ErrorTimelineChart } from "@/components/ErrorTimelineChart";
import { EventList } from "@/components/EventList";
import type { AppMetricsSummary, IssueWithTimeline } from "@/api/client";
import type { ErrorEvent, EventIndex, Issue, IssueStatus } from "@wogger/types";
import { api } from "@/api/client";

export function AppOverviewPage() {
  const { orgSlug, appSlug } = useParams();
  const { summary, issues } = useLoaderData() as {
    summary: AppMetricsSummary;
    issues: IssueWithTimeline[];
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="应用概览"
        description="近 24 小时错误趋势与未解决 Issue 摘要。"
      />

      <MetricsTimelineCard summary={summary} />

      <div className="space-y-4">
        <PageHeader
          title="未解决 Issues"
          description={
            summary.unresolved_issues > issues.length
              ? `显示最近 ${issues.length} 个，共 ${summary.unresolved_issues} 个未解决。`
              : `共 ${summary.unresolved_issues} 个未解决，按最后出现时间排序。`
          }
          actions={
            orgSlug && appSlug ? (
              <LinkButton href={`/o/${orgSlug}/a/${appSlug}/issues`} variant="secondary">
                查看全部
              </LinkButton>
            ) : null
          }
        />
        <IssueTable
          issues={issues}
          orgSlug={orgSlug}
          appSlug={appSlug}
          showIndicator={false}
        />
      </div>
    </div>
  );
}

export function IssueListPage() {
  const { orgSlug, appSlug } = useParams();
  const { issues } = useLoaderData() as { issues: IssueWithTimeline[] };
  const [params, setParams] = useSearchParams();
  const revalidator = useRevalidator();
  const status = params.get("status") ?? "unresolved";
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkUpdating, setBulkUpdating] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);

  const statusTabs = [
    { value: "unresolved", label: "未解决" },
    { value: "resolved", label: "已解决" },
    { value: "ignored", label: "已忽略" },
    { value: "all", label: "全部" },
  ];

  const unresolvedIssues = issues.filter((issue) => issue.status === "unresolved");

  function toggleIssue(issueId: string, selected: boolean) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (selected) next.add(issueId);
      else next.delete(issueId);
      return next;
    });
  }

  function toggleAll(selected: boolean) {
    if (!selected) {
      setSelectedIds(new Set());
      return;
    }
    setSelectedIds(new Set(unresolvedIssues.map((issue) => issue.id)));
  }

  async function bulkResolve() {
    if (!orgSlug || !appSlug || selectedIds.size === 0) return;
    setBulkUpdating(true);
    setBulkError(null);
    try {
      await api.bulkUpdateIssueStatus(orgSlug, appSlug, [...selectedIds], "resolved");
      setSelectedIds(new Set());
      revalidator.revalidate();
    } catch (err) {
      setBulkError(err instanceof Error ? err.message : "批量操作失败");
    } finally {
      setBulkUpdating(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Issues"
        description="未解决与历史错误列表。已解决的 Issue 若再次上报会自动重新打开。"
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
      <Tabs
        variant="underline"
        value={status}
        onValueChange={(value) => {
          const next = new URLSearchParams(params);
          if (value === "unresolved") next.delete("status");
          else next.set("status", value);
          setParams(next);
          setSelectedIds(new Set());
        }}
        tabs={statusTabs}
      />
      {selectedIds.size > 0 ? (
        <LayerCard className="flex flex-wrap items-center gap-3 p-3">
          <Text variant="body" size="sm" DANGEROUS_className="tabular-nums">
            已选 {selectedIds.size} 项
          </Text>
          <Button
            variant="primary"
            size="sm"
            disabled={bulkUpdating}
            onClick={() => void bulkResolve()}
          >
            标记已解决
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={bulkUpdating}
            onClick={() => setSelectedIds(new Set())}
          >
            取消选择
          </Button>
          {bulkError ? (
            <Text variant="error" size="sm">
              {bulkError}
            </Text>
          ) : null}
        </LayerCard>
      ) : null}
      <IssueTable
        issues={issues}
        orgSlug={orgSlug}
        appSlug={appSlug}
        selectable
        selectedIds={selectedIds}
        onToggleIssue={toggleIssue}
        onToggleAll={toggleAll}
      />
    </div>
  );
}

export function IssueDetailPage() {
  const { orgSlug, appSlug, issueId } = useParams();
  const { issue, events, hourly_errors, errors_24h } = useLoaderData() as {
    issue: Issue;
    events: EventIndex[];
    hourly_errors: import("@wogger/types").ErrorTimelineBucket[];
    errors_24h: number;
  };
  const revalidator = useRevalidator();
  const [updating, setUpdating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const setStatus = useCallback(
    async (status: IssueStatus) => {
      if (!orgSlug || !appSlug || !issueId) return;
      setUpdating(true);
      setActionError(null);
      try {
        await api.updateIssueStatus(orgSlug, appSlug, issueId, status);
        revalidator.revalidate();
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "操作失败");
      } finally {
        setUpdating(false);
      }
    },
    [orgSlug, appSlug, issueId, revalidator],
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (event.key === "r" && issue.status === "unresolved" && !updating) {
        event.preventDefault();
        void setStatus("resolved");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [issue.status, updating, setStatus]);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-4">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <IssueStatusBadge status={issue.status} />
            {issue.status === "unresolved" ? (
              <>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={updating}
                  onClick={() => setStatus("resolved")}
                >
                  标记已解决
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={updating}
                  onClick={() => setStatus("ignored")}
                >
                  忽略
                </Button>
              </>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                disabled={updating}
                onClick={() => setStatus("unresolved")}
              >
                重新打开
              </Button>
            )}
          </div>
          {actionError ? (
            <Text variant="error" size="sm">
              {actionError}
            </Text>
          ) : null}
          {issue.status === "unresolved" ? (
            <Text variant="secondary" size="xs">
              快捷键 <kbd className="rounded bg-kumo-recessed px-1 font-mono">r</kbd> 标记已解决
            </Text>
          ) : issue.status === "resolved" ? (
            <Text variant="secondary" size="xs">
              若相同错误再次上报，Issue 会自动重新打开。
            </Text>
          ) : null}
          <Text variant="heading2" as="h1">
            {issue.title}
          </Text>
          {issue.culprit ? (
            <Text variant="secondary" size="sm">
              {issue.culprit}
            </Text>
          ) : null}
        </div>

        <LayerCard className="space-y-3 p-4">
          <div className="flex items-baseline justify-between gap-2">
            <Text variant="heading3" as="h2">
              近 24 小时
            </Text>
            <Text variant="secondary" size="sm" DANGEROUS_className="tabular-nums">
              {errors_24h} 次
            </Text>
          </div>
          <ErrorTimelineChart buckets={hourly_errors} />
        </LayerCard>

        <div className="space-y-2">
          <Text variant="heading3" as="h2">
            Events
          </Text>
          {orgSlug && appSlug ? (
            <EventList events={events} orgSlug={orgSlug} appSlug={appSlug} />
          ) : null}
        </div>
      </div>

      <LayerCard className="h-fit space-y-4 self-start p-4 lg:sticky lg:top-6">
        <Meta label="唯一用户" value={String(issue.user_count ?? 0)} />
        <Meta label="累计报告" value={String(issue.event_count)} />
        <Meta label="近24h 报告" value={String(errors_24h)} />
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
  const { orgSlug, appSlug } = useParams();
  const { summary } = useLoaderData() as { summary: AppMetricsSummary };
  const [params, setParams] = useSearchParams();
  const hours = Number(params.get("hours") ?? summary.hours);

  const rangeTabs = [
    { value: "24", label: "24 小时" },
    { value: "72", label: "3 天" },
    { value: "168", label: "7 天" },
  ];

  if (!orgSlug || !appSlug) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="指标"
        description="错误趋势与维度分布（基于 D1 事件索引）。"
      />
      <Tabs
        variant="underline"
        value={String(hours)}
        onValueChange={(value) => {
          const next = new URLSearchParams(params);
          if (value === "24") next.delete("hours");
          else next.set("hours", value);
          setParams(next);
        }}
        tabs={rangeTabs}
      />
      <MetricsStatGrid
        total={summary.total}
        previousTotal={summary.previous_total}
        affectedUsers={summary.affected_users}
        newIssues={summary.new_issues}
        unresolvedIssues={summary.unresolved_issues}
        hours={summary.hours}
      />
      <MetricsTimelineCard summary={summary} />
      <MetricsTopIssuesCard
        issues={summary.top_issues}
        orgSlug={orgSlug}
        appSlug={appSlug}
        total={summary.total}
      />
      <Grid variant="2up" gap="base">
        <MetricsBreakdownCard title="Level" items={summary.by_level} total={summary.total} />
        <MetricsBreakdownCard title="Environment" items={summary.by_environment} total={summary.total} />
        <MetricsBreakdownCard title="Release" items={summary.by_release} total={summary.total} />
        <MetricsBreakdownCard title="Platform" items={summary.by_platform} total={summary.total} />
        <MetricsBreakdownCard title="Runtime" items={summary.by_runtime} total={summary.total} />
        <MetricsBreakdownCard title="OS" items={summary.by_os} total={summary.total} />
        <MetricsBreakdownCard title="Browser" items={summary.by_browser} total={summary.total} />
        <MetricsBreakdownCard title="Device" items={summary.by_device} total={summary.total} />
      </Grid>
      <MetricsBreakdownCard title="Top URL" items={summary.by_url} total={summary.total} />
    </div>
  );
}

function MetricsTimelineCard({ summary }: { summary: AppMetricsSummary }) {
  return (
    <LayerCard className="space-y-4 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Text variant="heading3" as="h2">
          错误趋势（按小时）
        </Text>
        <Text variant="secondary" size="sm" DANGEROUS_className="tabular-nums">
          近 {summary.hours}h 共 {summary.total} 次
        </Text>
      </div>
      <ErrorTimelineChart buckets={summary.buckets} height={120} />
    </LayerCard>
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
