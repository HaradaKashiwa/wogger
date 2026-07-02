import { Button, LinkButton } from "@cloudflare/kumo/components/button";
import { Field } from "@cloudflare/kumo/components/field";
import { Input } from "@cloudflare/kumo/components/input";
import { LayerCard } from "@cloudflare/kumo/components/layer-card";
import { Text } from "@cloudflare/kumo/components/text";
import { useState } from "react";
import { api, setOrgSlug as persistOrgSlug } from "@/api/client";
import { CopyableId } from "@/components/CopyableId";
import { ColorModeToggle } from "@/components/ColorModeToggle";

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function OnboardingPage() {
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
      <div className="relative flex min-h-svh items-center justify-center bg-kumo-base px-4 py-16">
        <div className="absolute right-4 top-4">
          <ColorModeToggle />
        </div>
        <div className="w-full max-w-xl space-y-6">
          <div className="space-y-2 text-center">
            <Text variant="heading2" as="h1">
              设置完成
            </Text>
            <Text variant="secondary" size="sm">
              组织与应用已创建。请保存 DSN Secret，之后无法再次查看。
            </Text>
          </div>

          <LayerCard className="space-y-4 p-6">
            <CopyableId value={result.dsn} label="DSN" />
            <CopyableId value={result.dsn_secret_key} label="DSN Secret" />
          </LayerCard>

          <LinkButton
            href={`/o/${result.org.slug}`}
            variant="primary"
            className="w-full justify-center"
          >
            进入 Dashboard
          </LinkButton>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-svh items-center justify-center bg-kumo-base px-4 py-16">
      <div className="absolute right-4 top-4">
        <ColorModeToggle />
      </div>
      <div className="w-full max-w-xl space-y-6">
        <div className="space-y-2 text-center">
          <Text variant="heading2" as="h1">
            欢迎使用 Wogger
          </Text>
          <Text variant="secondary" size="sm">
            创建你的第一个组织与应用，开始采集错误。
          </Text>
        </div>

        <LayerCard className="p-6">
          <form onSubmit={submit} className="space-y-6">
            <section className="space-y-4">
              <Text variant="heading3" as="h2">
                组织
              </Text>
              <Field label="组织名称" required>
                <Input
                  value={orgName}
                  onChange={(e) => onOrgNameChange(e.target.value)}
                  placeholder="Acme Corp"
                  required
                />
              </Field>
              <Field label="组织 Slug" required>
                <Input
                  value={orgSlug}
                  onChange={(e) => {
                    setOrgSlugTouched(true);
                    setOrgSlug(slugify(e.target.value));
                  }}
                  placeholder="acme-corp"
                  required
                />
              </Field>
            </section>

            <section className="space-y-4">
              <Text variant="heading3" as="h2">
                首个应用
              </Text>
              <Field label="应用名称" required>
                <Input
                  value={appName}
                  onChange={(e) => onAppNameChange(e.target.value)}
                  placeholder="API Gateway"
                  required
                />
              </Field>
              <Field label="应用 Slug" required>
                <Input
                  value={appSlug}
                  onChange={(e) => {
                    setAppSlugTouched(true);
                    setAppSlug(slugify(e.target.value));
                  }}
                  placeholder="api-gateway"
                  required
                />
              </Field>
              <Field label="平台">
                <Input
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                  placeholder="workers"
                />
              </Field>
            </section>

            {error ? (
              <Text variant="error" size="sm">
                {error}
              </Text>
            ) : null}

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              disabled={loading || !orgSlug || !appSlug || !orgName || !appName}
            >
              {loading ? "创建中…" : "创建并开始使用"}
            </Button>
          </form>
        </LayerCard>
      </div>
    </div>
  );
}
