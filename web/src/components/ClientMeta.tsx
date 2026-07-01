import { LayerCard } from "@cloudflare/kumo/components/layer-card";
import { Text } from "@cloudflare/kumo/components/text";
import type { ClientMeta, ErrorEvent, EventIndex } from "@wogger/types";

function MetaRow({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <div>
      <Text variant="secondary" size="xs" DANGEROUS_className="uppercase tracking-wide">
        {label}
      </Text>
      <Text variant="body" size="sm" DANGEROUS_className="mt-1 break-all">
        {value}
      </Text>
    </div>
  );
}

function formatOs(meta: ClientMeta): string | null {
  if (!meta.os_name) return null;
  return meta.os_version ? `${meta.os_name} ${meta.os_version}` : meta.os_name;
}

function formatBrowser(meta: ClientMeta): string | null {
  if (!meta.browser_name) return null;
  return meta.browser_version
    ? `${meta.browser_name} ${meta.browser_version}`
    : meta.browser_name;
}

function formatGeo(payload?: ErrorEvent | null): string | null {
  const geo = payload?.contexts?.client?.geo;
  if (!geo) return null;
  return [geo.city, geo.region, geo.country].filter(Boolean).join(", ") || geo.country || null;
}

export function ClientMetaPanel({
  index,
  payload,
}: {
  index: EventIndex;
  payload?: ErrorEvent | null;
}) {
  const meta: ClientMeta = {
    client_id: index.client_id,
    client_ip: index.client_ip,
    runtime: index.runtime,
    os_name: index.os_name,
    os_version: index.os_version,
    browser_name: index.browser_name,
    browser_version: index.browser_version,
    device: index.device,
    locale: index.locale,
    user_agent: index.user_agent,
  };

  const hasAny =
    meta.client_id ||
    meta.client_ip ||
    meta.runtime ||
    meta.os_name ||
    meta.browser_name ||
    meta.device ||
    meta.locale ||
    formatGeo(payload);

  if (!hasAny) {
    return (
      <LayerCard className="p-4">
        <Text variant="secondary" size="sm">
          无客户端环境信息
        </Text>
      </LayerCard>
    );
  }

  return (
    <LayerCard className="grid gap-4 p-4 sm:grid-cols-2">
      <MetaRow label="Client ID" value={meta.client_id} />
      <MetaRow label="User ID" value={index.user_id} />
      <MetaRow label="IP" value={meta.client_ip} />
      <MetaRow label="Runtime" value={meta.runtime} />
      <MetaRow label="操作系统" value={formatOs(meta)} />
      <MetaRow label="浏览器" value={formatBrowser(meta)} />
      <MetaRow label="设备" value={meta.device} />
      <MetaRow label="语言" value={meta.locale} />
      <MetaRow label="Release" value={index.release} />
      <MetaRow label="Environment" value={index.environment} />
      <MetaRow label="Platform" value={index.platform} />
      <MetaRow label="Geo" value={formatGeo(payload)} />
      {meta.user_agent ? (
        <div className="sm:col-span-2">
          <MetaRow label="User-Agent" value={meta.user_agent} />
        </div>
      ) : null}
    </LayerCard>
  );
}
