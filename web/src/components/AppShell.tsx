import { Sidebar } from "@cloudflare/kumo/components/sidebar";
import { Text } from "@cloudflare/kumo/components/text";
import {
  ChartLine,
  Gear,
  House,
  SquaresFour,
  WarningCircle,
} from "@phosphor-icons/react";
import { Outlet, useLocation, useParams } from "react-router";
import { AppBreadcrumbs } from "@/components/AppBreadcrumbs";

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
  pathname,
}: {
  orgSlug: string;
  appSlug?: string;
  pathname: string;
}) {
  const base = appSlug ? `/o/${orgSlug}/a/${appSlug}` : `/o/${orgSlug}`;

  return (
    <Sidebar>
      <Sidebar.Header>
        <Text variant="heading3" as="span" DANGEROUS_className="truncate">
          Wogger
        </Text>
        <Text variant="secondary" size="xs" truncate DANGEROUS_className="truncate">
          {appSlug ? `${orgSlug} / ${appSlug}` : orgSlug}
        </Text>
      </Sidebar.Header>

      <Sidebar.Content>
        {appSlug ? (
          <>
            <NavGroup label="Monitor" base={base} items={appMonitorNav} pathname={pathname} />
            <Sidebar.Separator />
            <NavGroup label="Manage" base={base} items={appManageNav} pathname={pathname} />
            <Sidebar.Separator />
            <Sidebar.Group>
              <Sidebar.GroupLabel>组织</Sidebar.GroupLabel>
              <Sidebar.Menu>
                <Sidebar.MenuSub>
                  <Sidebar.MenuSubButton href={`/o/${orgSlug}`} active={false}>
                    组织概览
                  </Sidebar.MenuSubButton>
                  <Sidebar.MenuSubButton href={`/o/${orgSlug}/apps`} active={false}>
                    所有应用
                  </Sidebar.MenuSubButton>
                </Sidebar.MenuSub>
              </Sidebar.Menu>
            </Sidebar.Group>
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

  if (!orgSlug) {
    return (
      <main className="min-h-svh bg-kumo-base px-6 py-6">
        <Outlet />
      </main>
    );
  }

  return (
    <Sidebar.Provider defaultOpen collapsible="icon">
      <div className="flex min-h-svh w-full bg-kumo-base">
          <AppSidebar orgSlug={orgSlug} appSlug={appSlug} pathname={pathname} />

          <div className="flex min-w-0 flex-1 flex-col">
            <header className="flex h-14 shrink-0 items-center gap-3 border-b border-kumo-line bg-kumo-elevated px-4 md:px-6">
              <Sidebar.Trigger className="md:hidden" />
              <div className="min-w-0 flex-1" />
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
