import { Button, LinkButton } from "@cloudflare/kumo/components/button";
import { api } from "@/api/client";
import { Field } from "@cloudflare/kumo/components/field";
import { Grid } from "@cloudflare/kumo/components/grid";
import { Input } from "@cloudflare/kumo/components/input";
import { LayerCard } from "@cloudflare/kumo/components/layer-card";
import { Text } from "@cloudflare/kumo/components/text";
import { useLoaderData } from "react-router";
import { useEffect, useState } from "react";
import type { AppWithTimeline, IssueWithTimeline, OrgOverviewSummary } from "@/api/client";
import { AppTable } from "@/components/AppTable";
import { ErrorTimelineChart } from "@/components/ErrorTimelineChart";
import { IssueTable } from "@/components/IssueTable";
import { PageHeader } from "@/components/PageHeader";

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <LayerCard className="p-4">
      <Text variant="secondary" size="xs" DANGEROUS_className="uppercase tracking-wide">
        {label}
      </Text>
      <Text variant="heading2" as="p" DANGEROUS_className="mt-2 tabular-nums">
        {value}
      </Text>
    </LayerCard>
  );
}

export function OrgOverviewPage() {
  const { apps, summary, orgSlug } = useLoaderData() as {
    apps: AppWithTimeline[];
    summary: OrgOverviewSummary | undefined;
    orgSlug: string;
  };

  if (!summary) {
    return null;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="组织概览"
        description="跨应用错误汇总与近 24 小时趋势。"
      />

      <Grid variant="3up" gap="base">
        <StatCard label="24h 错误" value={summary.errors_24h} />
        <StatCard label="活跃 App" value={summary.active_apps} />
        <StatCard label="未解决 Issue" value={summary.unresolved_issues} />
      </Grid>

      <LayerCard className="space-y-4 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <Text variant="heading3" as="h2">
            组织错误趋势（按小时）
          </Text>
          <Text variant="secondary" size="sm" DANGEROUS_className="tabular-nums">
            近 24h 共 {summary.errors_24h} 次
          </Text>
        </div>
        <ErrorTimelineChart buckets={summary.timeline} height={120} />
      </LayerCard>

      <div className="space-y-4">
        <PageHeader
          title="应用"
          description="各应用近 24 小时错误趋势。"
          actions={
            <LinkButton href={`/o/${orgSlug}/apps`} variant="secondary">
              查看全部
            </LinkButton>
          }
        />
        <AppTable apps={apps} orgSlug={orgSlug} showTimeline />
      </div>
    </div>
  );
}

export function OrgIssuesPage() {
  const {
    issues: initialIssues,
    hasMore: initialHasMore,
    nextCursor: initialNextCursor,
    orgSlug,
  } = useLoaderData() as {
    issues: (IssueWithTimeline & { app_slug?: string })[];
    hasMore: boolean;
    nextCursor?: string;
    orgSlug: string;
  };
  const [issues, setIssues] = useState(initialIssues);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [nextCursor, setNextCursor] = useState(initialNextCursor);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    setIssues(initialIssues);
    setHasMore(initialHasMore);
    setNextCursor(initialNextCursor);
  }, [initialIssues, initialHasMore, initialNextCursor]);

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const search = new URLSearchParams({ status: "unresolved", cursor: nextCursor });
      const res = await api.listOrgIssues(orgSlug, search);
      setIssues((prev) => [...prev, ...res.data]);
      setHasMore(res.has_more);
      setNextCursor(res.cursor);
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="组织 Issues" description="聚合所有应用的未解决错误。" />
      <IssueTable issues={issues} orgSlug={orgSlug} showApp showIndicator={false} />
      {hasMore ? (
        <div className="flex justify-center">
          <Button variant="secondary" disabled={loadingMore} onClick={() => void loadMore()}>
            {loadingMore ? "加载中…" : "加载更多"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function AppsPage() {
  const { apps, orgSlug } = useLoaderData() as {
    apps: AppWithTimeline[];
    orgSlug: string;
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="应用"
        description="管理组织下的错误采集应用。"
        actions={
          <LinkButton href="new" variant="primary">
            创建应用
          </LinkButton>
        }
      />
      <AppTable apps={apps} orgSlug={orgSlug} showTimeline />
    </div>
  );
}

export function CreateAppPage() {
  const { orgSlug } = useLoaderData() as { orgSlug: string };
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [result, setResult] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const { api } = await import("@/api/client");
    const res = await api.createApp(orgSlug, { slug, name, platform: "workers" });
    setResult(`DSN: ${res.dsn}\nSecret: ${res.dsn_secret_key}`);
  }

  return (
    <div className="max-w-lg space-y-4">
      <PageHeader title="创建应用" description="为新的服务添加错误采集。" />
      <LayerCard className="p-6">
        <form onSubmit={submit} className="space-y-4">
          <Field label="应用名称" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="API Gateway" />
          </Field>
          <Field label="应用 Slug" required>
            <Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="api-gateway" />
          </Field>
          <Button type="submit" variant="primary">
            创建
          </Button>
        </form>
      </LayerCard>
      {result ? (
        <LayerCard className="p-4">
          <pre className="overflow-auto font-mono text-xs text-kumo-subtle">{result}</pre>
        </LayerCard>
      ) : null}
    </div>
  );
}

export function OrgSettingsPage() {
  return (
    <div className="space-y-4">
      <PageHeader
        title="组织设置"
        description="成员管理与 Org 配置。"
      />
      <LayerCard className="p-6">
        <Text variant="secondary" size="sm">
          成员管理与 Org 配置待实现。
        </Text>
      </LayerCard>
    </div>
  );
}
