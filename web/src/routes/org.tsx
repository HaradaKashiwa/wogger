import { Link, useLoaderData } from "react-router";
import { Button } from "@cloudflare/kumo/components/button";
import { Input } from "@cloudflare/kumo/components/input";
import { useState } from "react";
import { IssueTable } from "@/components/IssueTable";

export function OrgOverviewPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-kumo-strong text-xl font-semibold">组织概览</h1>
      <div className="grid gap-4 md:grid-cols-3">
        {["24h 错误", "活跃 App", "未解决 Issue"].map((label) => (
          <div
            key={label}
            className="rounded-lg border border-kumo-line bg-kumo-elevated p-4"
          >
            <p className="text-kumo-subtle text-xs uppercase tracking-wide">
              {label}
            </p>
            <p className="text-kumo-strong mt-2 text-2xl font-semibold">—</p>
          </div>
        ))}
      </div>
      <p className="text-kumo-subtle text-sm">
        指标数据将来自 Analytics Engine SQL API（待接入 Query Worker 代理）。
      </p>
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
      <h1 className="text-kumo-strong text-xl font-semibold">组织 Issues</h1>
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
      <div className="flex items-center justify-between">
        <h1 className="text-kumo-strong text-xl font-semibold">应用</h1>
        <Link to="new">
          <Button variant="primary">创建应用</Button>
        </Link>
      </div>
      <div className="overflow-hidden rounded-lg border border-kumo-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-kumo-elevated text-kumo-subtle">
            <tr>
              <th className="px-4 py-2.5 font-medium">名称</th>
              <th className="px-4 py-2.5 font-medium">Slug</th>
              <th className="px-4 py-2.5 font-medium">平台</th>
              <th className="px-4 py-2.5 font-medium">状态</th>
            </tr>
          </thead>
          <tbody>
            {apps.map((app) => (
              <tr key={app.id} className="border-t border-kumo-line hover:bg-kumo-recessed">
                <td className="px-4 py-2.5">
                  <Link
                    className="text-kumo-strong hover:underline"
                    to={`../a/${app.slug}`}
                  >
                    {app.name}
                  </Link>
                </td>
                <td className="px-4 py-2.5 font-mono text-xs text-kumo-subtle">
                  {app.slug}
                </td>
                <td className="px-4 py-2.5">{app.platform ?? "—"}</td>
                <td className="px-4 py-2.5">{app.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
      <h1 className="text-kumo-strong text-xl font-semibold">创建应用</h1>
      <form
        onSubmit={submit}
        className="space-y-4 rounded-lg border border-kumo-line bg-kumo-elevated p-6"
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="应用名称" />
        <Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="app-slug" />
        <Button type="submit" variant="primary">
          创建
        </Button>
      </form>
      {result ? (
        <pre className="overflow-auto rounded-md bg-kumo-recessed p-4 font-mono text-xs">
          {result}
        </pre>
      ) : null}
    </div>
  );
}

export function OrgSettingsPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-kumo-strong text-xl font-semibold">组织设置</h1>
      <p className="text-kumo-subtle text-sm">成员管理与 Org 配置待实现。</p>
    </div>
  );
}