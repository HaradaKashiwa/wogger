import { Link, NavLink, Outlet, useParams } from "react-router";
import {
  ChartLine,
  Gear,
  House,
  ListBullets,
  SquaresFour,
  WarningCircle,
} from "@phosphor-icons/react";
import { cn } from "@/lib/cn";

const navItems = [
  { to: "overview", label: "概览", icon: House, app: true, org: true },
  { to: "issues", label: "Issues", icon: WarningCircle, app: true, org: true },
  { to: "metrics", label: "指标", icon: ChartLine, app: true, org: false },
  { to: "apps", label: "应用", icon: SquaresFour, app: false, org: true },
  { to: "settings", label: "设置", icon: Gear, app: true, org: true },
] as const;

function SidebarLink({
  to,
  label,
  icon: Icon,
}: {
  to: string;
  label: string;
  icon: typeof House;
}) {
  return (
    <NavLink
      to={to}
      end
      className={({ isActive }) =>
        cn(
          "flex items-center gap-2 rounded-md px-3 py-2 text-sm text-kumo-default transition-colors",
          isActive
            ? "bg-kumo-recessed text-kumo-strong"
            : "hover:bg-kumo-recessed/60",
        )
      }
    >
      <Icon size={20} />
      {label}
    </NavLink>
  );
}

export function AppShell() {
  const { orgSlug, appSlug } = useParams();

  const base = appSlug
    ? `/o/${orgSlug}/a/${appSlug}`
    : orgSlug
      ? `/o/${orgSlug}`
      : "/";

  const visibleItems = navItems.filter((item) =>
    appSlug ? item.app : item.org,
  );

  return (
    <div className="flex min-h-screen flex-col bg-kumo-base">
      <header className="flex h-14 items-center justify-between border-b border-kumo-line bg-kumo-elevated px-6">
        <div className="flex items-center gap-4">
          <Link to="/" className="text-kumo-strong text-lg font-semibold">
            Wogger
          </Link>
          {orgSlug ? (
            <span className="text-kumo-subtle text-sm">/ {orgSlug}</span>
          ) : null}
          {appSlug ? (
            <span className="text-kumo-subtle text-sm">/ {appSlug}</span>
          ) : null}
        </div>
        <div className="text-kumo-subtle text-xs">Developer Tool</div>
      </header>

      <div className="flex flex-1">
        {orgSlug ? (
          <aside className="hidden w-56 shrink-0 border-r border-kumo-line bg-kumo-elevated p-4 md:block">
            <nav className="space-y-1">
              {visibleItems.map((item) => (
                <SidebarLink
                  key={item.to}
                  to={`${base}/${item.to}`.replace(/\/+/g, "/").replace(/\/$/, "") || base}
                  label={item.label}
                  icon={item.icon}
                />
              ))}
              {!appSlug ? (
                <SidebarLink
                  to={`/o/${orgSlug}/issues`}
                  label="组织 Issues"
                  icon={ListBullets}
                />
              ) : null}
            </nav>
          </aside>
        ) : null}

        <main className="flex-1 overflow-auto px-4 py-6 md:px-6">
          <div className="mx-auto max-w-7xl space-y-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
