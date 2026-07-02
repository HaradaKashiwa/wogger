import { Button } from "@cloudflare/kumo/components/button";
import { Dialog } from "@cloudflare/kumo/components/dialog";
import { Field } from "@cloudflare/kumo/components/field";
import { Input } from "@cloudflare/kumo/components/input";
import { Text } from "@cloudflare/kumo/components/text";
import { X } from "@phosphor-icons/react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { api } from "@/api/client";

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function CreateAppModal({ orgSlug }: { orgSlug: string }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function resetForm() {
    setName("");
    setSlug("");
    setSlugTouched(false);
    setError(null);
    setLoading(false);
  }

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) resetForm();
  }

  function onNameChange(value: string) {
    setName(value);
    if (!slugTouched) setSlug(slugify(value));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await api.createApp(orgSlug, { slug, name, platform: "workers" });
      setOpen(false);
      resetForm();
      navigate(`/o/${orgSlug}/a/${slug}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "创建失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger render={(props) => (
        <Button {...props} variant="primary">
          创建应用
        </Button>
      )} />
      <Dialog className="p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <Dialog.Title className="text-lg font-semibold">创建应用</Dialog.Title>
          <Dialog.Close
            aria-label="关闭"
            render={(props) => (
              <Button
                {...props}
                variant="secondary"
                shape="square"
                icon={<X />}
                aria-label="关闭"
              />
            )}
          />
        </div>
        <Dialog.Description className="text-kumo-subtle mb-4 text-sm">
          为新的服务添加错误采集。
        </Dialog.Description>

        <form onSubmit={submit} className="space-y-4">
          <Field label="应用名称" required>
            <Input
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              placeholder="API Gateway"
              required
              autoFocus
            />
          </Field>
          <Field label="应用 Slug" required>
            <Input
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(slugify(e.target.value));
              }}
              placeholder="api-gateway"
              required
            />
          </Field>

          {error ? (
            <Text variant="error" size="sm">
              {error}
            </Text>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Dialog.Close
              render={(props) => (
                <Button {...props} variant="secondary" type="button">
                  取消
                </Button>
              )}
            />
            <Button
              type="submit"
              variant="primary"
              disabled={loading || !name || !slug}
            >
              {loading ? "创建中…" : "创建"}
            </Button>
          </div>
        </form>
      </Dialog>
    </Dialog.Root>
  );
}
