import { Breadcrumbs } from "@cloudflare/kumo/components/breadcrumbs";
import { useLocation, useParams } from "react-router";

export function AppBreadcrumbs() {
  const { orgSlug, appSlug, issueId, eventId } = useParams();
  const { pathname } = useLocation();

  if (!orgSlug) return null;

  const orgHref = `/o/${orgSlug}`;
  const appHref = appSlug ? `/o/${orgSlug}/a/${appSlug}` : null;

  if (issueId && appHref) {
    return (
      <Breadcrumbs size="sm" className="mb-4">
        <Breadcrumbs.Link href={orgHref}>{orgSlug}</Breadcrumbs.Link>
        <Breadcrumbs.Separator />
        <Breadcrumbs.Link href={appHref}>{appSlug}</Breadcrumbs.Link>
        <Breadcrumbs.Separator />
        <Breadcrumbs.Link href={`${appHref}/issues`}>Issues</Breadcrumbs.Link>
        <Breadcrumbs.Separator />
        <Breadcrumbs.Current>{issueId.slice(0, 8)}…</Breadcrumbs.Current>
      </Breadcrumbs>
    );
  }

  if (eventId && appHref) {
    return (
      <Breadcrumbs size="sm" className="mb-4">
        <Breadcrumbs.Link href={orgHref}>{orgSlug}</Breadcrumbs.Link>
        <Breadcrumbs.Separator />
        <Breadcrumbs.Link href={appHref}>{appSlug}</Breadcrumbs.Link>
        <Breadcrumbs.Separator />
        <Breadcrumbs.Link href={`${appHref}/issues`}>Issues</Breadcrumbs.Link>
        <Breadcrumbs.Separator />
        <Breadcrumbs.Current>{eventId.slice(0, 8)}…</Breadcrumbs.Current>
      </Breadcrumbs>
    );
  }

  if (appHref) {
    const onAppHome = pathname === appHref || pathname === `${appHref}/`;
    const label = pageLabel(pathname, orgHref, appHref);

    return (
      <Breadcrumbs size="sm" className="mb-4">
        <Breadcrumbs.Link href={orgHref}>{orgSlug}</Breadcrumbs.Link>
        <Breadcrumbs.Separator />
        {onAppHome ? (
          <Breadcrumbs.Current>{appSlug}</Breadcrumbs.Current>
        ) : (
          <>
            <Breadcrumbs.Link href={appHref}>{appSlug}</Breadcrumbs.Link>
            <Breadcrumbs.Separator />
            <Breadcrumbs.Current>{label}</Breadcrumbs.Current>
          </>
        )}
      </Breadcrumbs>
    );
  }

  const onOrgHome = pathname === orgHref || pathname === `${orgHref}/`;
  const label = pageLabel(pathname, orgHref);

  return (
    <Breadcrumbs size="sm" className="mb-4">
      {onOrgHome ? (
        <Breadcrumbs.Current>{orgSlug}</Breadcrumbs.Current>
      ) : (
        <>
          <Breadcrumbs.Link href={orgHref}>{orgSlug}</Breadcrumbs.Link>
          <Breadcrumbs.Separator />
          <Breadcrumbs.Current>{label}</Breadcrumbs.Current>
        </>
      )}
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
