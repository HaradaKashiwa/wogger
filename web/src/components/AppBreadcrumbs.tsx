import { Breadcrumbs } from "@cloudflare/kumo/components/breadcrumbs";
import { useLocation, useParams } from "react-router";

export function AppBreadcrumbs() {
  const { orgSlug, appSlug, issueId, eventId } = useParams();
  const { pathname } = useLocation();

  if (!orgSlug) return null;

  const orgHref = `/o/${orgSlug}`;
  const appHref = appSlug ? `/o/${orgSlug}/a/${appSlug}` : null;

  return (
    <Breadcrumbs size="sm" className="mb-4">
      <Breadcrumbs.Link href="/">Wogger</Breadcrumbs.Link>
      <Breadcrumbs.Separator />
      <Breadcrumbs.Link href={orgHref}>{orgSlug}</Breadcrumbs.Link>
      {appHref ? (
        <>
          <Breadcrumbs.Separator />
          <Breadcrumbs.Link href={appHref}>{appSlug}</Breadcrumbs.Link>
        </>
      ) : null}
      {issueId && appHref ? (
        <>
          <Breadcrumbs.Separator />
          <Breadcrumbs.Link href={`${appHref}/issues`}>Issues</Breadcrumbs.Link>
          <Breadcrumbs.Separator />
          <Breadcrumbs.Current>{issueId.slice(0, 8)}…</Breadcrumbs.Current>
        </>
      ) : null}
      {eventId && appHref ? (
        <>
          <Breadcrumbs.Separator />
          <Breadcrumbs.Link href={`${appHref}/issues`}>Issues</Breadcrumbs.Link>
          <Breadcrumbs.Separator />
          <Breadcrumbs.Current>{eventId.slice(0, 8)}…</Breadcrumbs.Current>
        </>
      ) : null}
      {!issueId && !eventId ? (
        <>
          <Breadcrumbs.Separator />
          <Breadcrumbs.Current>
            {pageLabel(pathname, orgHref, appHref ?? undefined)}
          </Breadcrumbs.Current>
        </>
      ) : null}
    </Breadcrumbs>
  );
}

function pageLabel(pathname: string, orgHref: string, appHref?: string) {
  const base = appHref ?? orgHref;
  if (pathname === base || pathname === `${base}/`) return "概览";
  if (pathname.includes("/issues")) return "Issues";
  if (pathname.includes("/metrics")) return "指标";
  if (pathname.includes("/apps/new")) return "创建应用";
  if (pathname.includes("/apps")) return "应用";
  if (pathname.includes("/settings")) return "设置";
  return "概览";
}
