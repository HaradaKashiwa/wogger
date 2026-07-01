import { Button, LinkButton } from "@cloudflare/kumo/components/button";
import { Field } from "@cloudflare/kumo/components/field";
import { Grid } from "@cloudflare/kumo/components/grid";
import { Input } from "@cloudflare/kumo/components/input";
import { LayerCard } from "@cloudflare/kumo/components/layer-card";
import { Link } from "@cloudflare/kumo/components/link";
import { Table } from "@cloudflare/kumo/components/table";
import { Text } from "@cloudflare/kumo/components/text";
import { useLoaderData } from "react-router";
import { useState } from "react";
import { IssueTable } from "@/components/IssueTable";
import { PageHeader } from "@/components/PageHeader";

export function OrgOverviewPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="组织概览"
        description="跨应用错误汇总与组织级指标。"
      />
      <Grid variant="3up" gap="base">
        {["24h 错误", "活跃 App", "未解决 Issue"].map((label) => (
          <LayerCard key={label} className="p-4">
            <Text variant="secondary" size="xs" DANGEROUS_className="uppercase tracking-wide">
              {label}
            </Text>
            <Text variant="heading2" as="p" DANGEROUS_className="mt-2">
              —
            </Text>
          </LayerCard>
        ))}
      </Grid>
      <Text variant="secondary" size="sm">
        指标数据将来自 Analytics Engine SQL API（待接入 Query Worker 代理）。
      </Text>
    </div>
  );
}

export function OrgIssuesPage() {
  const { issues, orgSlug } = useLoaderData() as {
    issues: import("@wogger/types").Issue[];
    orgSlug: string;
  };

  return (
    <div className="space-y-4">
      <PageHeader title="组织 Issues" description="聚合所有应用的未解决错误。" />
      <IssueTable issues={issues} orgSlug={orgSlug} showApp />
    </div>
  );
}

export function AppsPage() {
  const { apps } = useLoaderData() as {
    apps: import("@wogger/types").Application[];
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
      <Table layout="fixed">
        <Table.Header>
          <Table.Row>
            <Table.Head>名称</Table.Head>
            <Table.Head className="w-40">Slug</Table.Head>
            <Table.Head className="w-32">平台</Table.Head>
            <Table.Head className="w-28">状态</Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {apps.map((app) => (
            <Table.Row key={app.id}>
              <Table.Cell>
                <Link href={`../a/${app.slug}`} variant="plain">
                  <Text variant="body" size="sm" bold>
                    {app.name}
                  </Text>
                </Link>
              </Table.Cell>
              <Table.Cell>
                <Text variant="secondary" size="xs" DANGEROUS_className="font-mono">
                  {app.slug}
                </Text>
              </Table.Cell>
              <Table.Cell>
                <Text variant="body" size="sm">
                  {app.platform ?? "—"}
                </Text>
              </Table.Cell>
              <Table.Cell>
                <Text variant="body" size="sm">
                  {app.status}
                </Text>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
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
