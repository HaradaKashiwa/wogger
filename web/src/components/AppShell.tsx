import { LinkButton } from "@cloudflare/kumo/components/button";
import { Select } from "@cloudflare/kumo/components/select";
import { Sidebar } from "@cloudflare/kumo/components/sidebar";
import { Text } from "@cloudflare/kumo/components/text";
import type { Application } from "@wogger/types";
import {
  ArrowLeft,
  ChartLine,
  Gear,
  House,
  SquaresFour,
  WarningCircle,
} from "@phosphor-icons/react";
import { Outlet, useLocation, useNavigate, useParams, useRouteLoaderData } from "react-router";
import { AppBreadcrumbs } from "@/components/AppBreadcrumbs";
import { ColorModeToggle } from "@/components/ColorModeToggle";

type AppLayoutData = { apps: Application[] };

function switchAppPath(pathname: string, orgSlug: string, fromApp: string, toApp: string) {
  const prefix = `/o/${orgSlug}/a/${fromApp}`;
  const base = `/o/${orgSlug}/a/${toApp}`;
  if (!pathname.startsWith(prefix)) return base;

  const section = pathname.slice(prefix.length).split("/").filter(Boolean)[0];
  if (!section) return base;
  if (section === "metrics" || section === "settings") return `${base}/${section}`;
  if (section === "issues" || section === "events") return `${base}/issues`;
  return base;
}

function AppSidebarHeader({
  orgSlug,
  appSlug,
  apps,
  pathname,
}: {
  orgSlug: string;
  appSlug: string;
  apps: Application[];
  pathname: string;
}) {
  const navigate = useNavigate();
  const currentApp = apps.find((app) => app.slug === appSlug);
  const appItems =
    apps.length > 0
      ? apps.map((app) => ({ value: app.slug, label: app.name }))
      : [{ value: appSlug, label: currentApp?.name ?? appSlug }];

  return (
    <div className="flex w-full min-w-0 items-center gap-1.5">
      <LinkButton
        href={`/o/${orgSlug}`}
        shape="square"
        size="sm"
        variant="secondary"
        icon={ArrowLeft}
        aria-label="返回组织"
        className="shrink-0"
      />
      <Select
        size="sm"
        aria-label="切换应用"
        value={appSlug}
        placeholder={currentApp?.name ?? appSlug}
        onValueChange={(slug) => {
          if (typeof slug !== "string" || slug === appSlug) return;
          navigate(switchAppPath(pathname, orgSlug, appSlug, slug));
        }}
        items={appItems}
        className="min-w-0 flex-1"
      />
    </div>
  );
}

type NavItem = {
  segment: string;
  label: string;
  icon: typeof House;
  end?: boolean;
};

const orgMonitorNav: NavItem[] = [
  { segment: "", label: "概览", icon: House, end: true },
  { segment: "issues", label: "Issues", icon: WarningCircle },
];

const orgManageNav: NavItem[] = [
  { segment: "apps", label: "应用", icon: SquaresFour },
  { segment: "settings", label: "设置", icon: Gear },
];

const appMonitorNav: NavItem[] = [
  { segment: "", label: "概览", icon: House, end: true },
  { segment: "issues", label: "Issues", icon: WarningCircle },
  { segment: "metrics", label: "指标", icon: ChartLine },
];

const appManageNav: NavItem[] = [{ segment: "settings", label: "设置", icon: Gear }];

function navHref(base: string, segment: string) {
  if (!segment) return base;
  return `${base}/${segment}`;
}

function isActive(pathname: string, href: string, end?: boolean) {
  const normalized = pathname.replace(/\/$/, "") || "/";
  const target = href.replace(/\/$/, "") || "/";
  if (end) return normalized === target;
  return normalized === target || normalized.startsWith(`${target}/`);
}

function NavGroup({
  label,
  base,
  items,
  pathname,
}: {
  label: string;
  base: string;
  items: NavItem[];
  pathname: string;
}) {
  return (
    <Sidebar.Group>
      <Sidebar.GroupLabel>{label}</Sidebar.GroupLabel>
      <Sidebar.Menu>
        {items.map((item) => {
          const href = navHref(base, item.segment);
          return (
            <Sidebar.MenuButton
              key={item.segment || "overview"}
              icon={item.icon}
              href={href}
              active={isActive(pathname, href, item.end)}
            >
              {item.label}
            </Sidebar.MenuButton>
          );
        })}
      </Sidebar.Menu>
    </Sidebar.Group>
  );
}

function AppSidebar({
  orgSlug,
  appSlug,
  apps,
  pathname,
}: {
  orgSlug: string;
  appSlug?: string;
  apps?: Application[];
  pathname: string;
}) {
  const base = appSlug ? `/o/${orgSlug}/a/${appSlug}` : `/o/${orgSlug}`;

  return (
    <Sidebar>
      <Sidebar.Header className="wogger-shell-header border-b border-kumo-line px-4">
        {appSlug ? (
          <AppSidebarHeader
            orgSlug={orgSlug}
            appSlug={appSlug}
            apps={apps ?? []}
            pathname={pathname}
          />
        ) : (
          <div className="flex min-w-0 flex-col justify-center gap-0 leading-tight">
            <Text variant="heading3" as="span" truncate DANGEROUS_className="text-sm leading-tight">
              Wogger
            </Text>
            <Text variant="secondary" size="xs" truncate DANGEROUS_className="leading-tight">
              {orgSlug}
            </Text>
          </div>
        )}
      </Sidebar.Header>

      <Sidebar.Content>
        {appSlug ? (
          <>
            <NavGroup label="Monitor" base={base} items={appMonitorNav} pathname={pathname} />
            <Sidebar.Separator />
            <NavGroup label="Manage" base={base} items={appManageNav} pathname={pathname} />
          </>
        ) : (
          <>
            <NavGroup label="Monitor" base={base} items={orgMonitorNav} pathname={pathname} />
            <Sidebar.Separator />
            <NavGroup label="Manage" base={base} items={orgManageNav} pathname={pathname} />
          </>
        )}
      </Sidebar.Content>

      <Sidebar.Footer>
        <Sidebar.Trigger />
      </Sidebar.Footer>
      <Sidebar.Rail />
    </Sidebar>
  );
}

export function AppShell() {
  const { orgSlug, appSlug } = useParams();
  const { pathname } = useLocation();
  const appLayout = useRouteLoaderData("app-layout") as AppLayoutData | undefined;

  if (!orgSlug) {
    return (
      <main className="relative min-h-svh bg-kumo-base px-6 py-6">
        <div className="absolute right-4 top-4">
          <ColorModeToggle />
        </div>
        <Outlet />
      </main>
    );
  }

  return (
    <Sidebar.Provider defaultOpen collapsible="icon">
      <div className="flex min-h-svh w-full bg-kumo-base">
          <AppSidebar
            orgSlug={orgSlug}
            appSlug={appSlug}
            apps={appLayout?.apps}
            pathname={pathname}
          />

          <div className="flex min-w-0 flex-1 flex-col">
            <header className="wogger-shell-header gap-3 border-b border-kumo-line bg-kumo-elevated px-4 md:px-6">
              <Sidebar.Trigger className="md:hidden" />
              <div className="min-w-0 flex-1" />
              <ColorModeToggle />
              <Text variant="secondary" size="xs" DANGEROUS_className="hidden sm:block">
                Developer Tool
              </Text>
            </header>

            <main className="flex-1 overflow-auto">
              <div className="mx-auto max-w-7xl px-4 py-6 md:px-6">
                <AppBreadcrumbs />
                <Outlet />
              </div>
            </main>
        </div>
      </div>
    </Sidebar.Provider>
  );
}
