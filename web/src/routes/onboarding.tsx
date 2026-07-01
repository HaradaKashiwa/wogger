import { Button } from "@cloudflare/kumo/components/button";
import { Input } from "@cloudflare/kumo/components/input";
import { useState } from "react";
import { useNavigate } from "react-router";
import { api, setOrgSlug as persistOrgSlug } from "@/api/client";
import { CopyableId } from "@/components/CopyableId";

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function OnboardingPage() {
  const navigate = useNavigate();
  const [orgName, setOrgName] = useState("");
  const [orgSlug, setOrgSlug] = useState("");
  const [orgSlugTouched, setOrgSlugTouched] = useState(false);
  const [appName, setAppName] = useState("");
  const [appSlug, setAppSlug] = useState("");
  const [appSlugTouched, setAppSlugTouched] = useState(false);
  const [platform, setPlatform] = useState("workers");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Awaited<ReturnType<typeof api.setup>> | null>(
    null,
  );

  function onOrgNameChange(value: string) {
    setOrgName(value);
    if (!orgSlugTouched) setOrgSlug(slugify(value));
  }

  function onAppNameChange(value: string) {
    setAppName(value);
    if (!appSlugTouched) setAppSlug(slugify(value));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await api.setup({
        org: { slug: orgSlug, name: orgName },
        app: { slug: appSlug, name: appName, platform },
      });
      persistOrgSlug(res.org.slug);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "创建失败");
    } finally {
      setLoading(false);
    }
  }

  if (result) {
    return (
      <div className="mx-auto max-w-xl space-y-6 py-16">
        <div className="space-y-2 text-center">
          <h1 className="text-kumo-strong text-2xl font-semibold">设置完成</h1>
          <p className="text-kumo-subtle text-sm">
            组织与应用已创建。请保存 DSN Secret，之后无法再次查看。
          </p>
        </div>

        <div className="space-y-4 rounded-lg border border-kumo-line bg-kumo-elevated p-6">
          <CopyableId value={result.dsn} label="DSN" />
          <CopyableId value={result.dsn_secret_key} label="DSN Secret" />
        </div>

        <Button
          variant="primary"
          className="w-full"
          onClick={() =>
            navigate(`/o/${result.org.slug}/a/${result.app.slug}/issues`)
          }
        >
          进入 Dashboard
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-6 py-16">
      <div className="space-y-2 text-center">
        <h1 className="text-kumo-strong text-2xl font-semibold">欢迎使用 Wogger</h1>
        <p className="text-kumo-subtle text-sm">
          创建你的第一个组织与应用，开始采集错误。
        </p>
      </div>

      <form
        onSubmit={submit}
        className="space-y-6 rounded-lg border border-kumo-line bg-kumo-elevated p-6"
      >
        <section className="space-y-4">
          <h2 className="text-kumo-strong text-base font-medium">组织</h2>
          <label className="block space-y-2">
            <span className="text-kumo-subtle text-xs uppercase tracking-wide">
              组织名称
            </span>
            <Input
              value={orgName}
              onChange={(e) => onOrgNameChange(e.target.value)}
              placeholder="Acme Corp"
              required
            />
          </label>
          <label className="block space-y-2">
            <span className="text-kumo-subtle text-xs uppercase tracking-wide">
              组织 Slug
            </span>
            <Input
              value={orgSlug}
              onChange={(e) => {
                setOrgSlugTouched(true);
                setOrgSlug(slugify(e.target.value));
              }}
              placeholder="acme-corp"
              required
            />
          </label>
        </section>

        <section className="space-y-4">
          <h2 className="text-kumo-strong text-base font-medium">首个应用</h2>
          <label className="block space-y-2">
            <span className="text-kumo-subtle text-xs uppercase tracking-wide">
              应用名称
            </span>
            <Input
              value={appName}
              onChange={(e) => onAppNameChange(e.target.value)}
              placeholder="API Gateway"
              required
            />
          </label>
          <label className="block space-y-2">
            <span className="text-kumo-subtle text-xs uppercase tracking-wide">
              应用 Slug
            </span>
            <Input
              value={appSlug}
              onChange={(e) => {
                setAppSlugTouched(true);
                setAppSlug(slugify(e.target.value));
              }}
              placeholder="api-gateway"
              required
            />
          </label>
          <label className="block space-y-2">
            <span className="text-kumo-subtle text-xs uppercase tracking-wide">
              平台
            </span>
            <Input
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              placeholder="workers"
            />
          </label>
        </section>

        {error ? <p className="text-kumo-danger text-sm">{error}</p> : null}

        <Button
          type="submit"
          variant="primary"
          className="w-full"
          disabled={loading || !orgSlug || !appSlug || !orgName || !appName}
        >
          {loading ? "创建中…" : "创建并开始使用"}
        </Button>
      </form>
    </div>
  );
}
