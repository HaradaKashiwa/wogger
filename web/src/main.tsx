import { LinkProvider } from "@cloudflare/kumo/utils";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, redirect, RouterProvider } from "react-router";
import { AppShell } from "@/components/AppShell";
import { api } from "@/api/client";
import { KumoRouterLink } from "@/providers/kumo-link";
import {
  AppOverviewPage,
  AppSettingsPage,
  EventDetailPage,
  IssueDetailPage,
  IssueListPage,
  MetricsPage,
} from "@/routes/app";
import { OnboardingPage } from "@/routes/onboarding";
import {
  AppsPage,
  CreateAppPage,
  OrgIssuesPage,
  OrgOverviewPage,
  OrgSettingsPage,
} from "@/routes/org";
import "@/styles/app.css";
import "@/providers/theme";

async function rootLoader() {
  const setup = await api.getSetup();
  if (!setup.ready) {
    throw redirect("/onboarding");
  }

  const { org, app } = setup;
  if (app) {
    throw redirect(`/o/${org!.slug}/a/${app.slug}/issues`);
  }

  throw redirect(`/o/${org!.slug}`);
}

const router = createBrowserRouter([
  {
    path: "/",
    loader: rootLoader,
  },
  {
    path: "/onboarding",
    loader: async () => {
      const setup = await api.getSetup();
      if (setup.ready && setup.org) {
        if (setup.app) {
          throw redirect(`/o/${setup.org.slug}/a/${setup.app.slug}/issues`);
        }
        throw redirect(`/o/${setup.org.slug}`);
      }
      return null;
    },
    element: <OnboardingPage />,
  },
  {
    path: "/o/:orgSlug",
    element: <AppShell />,
    children: [
      { index: true, element: <OrgOverviewPage /> },
      {
        path: "issues",
        loader: async ({ params }) => {
          const search = new URLSearchParams({ status: "unresolved" });
          const res = await api.listOrgIssues(params.orgSlug!, search);
          return { issues: res.data, orgSlug: params.orgSlug };
        },
        element: <OrgIssuesPage />,
      },
      {
        path: "apps",
        loader: async ({ params }) => {
          const res = await api.listApps(params.orgSlug!);
          return { apps: res.data };
        },
        element: <AppsPage />,
      },
      {
        path: "apps/new",
        loader: ({ params }) => ({ orgSlug: params.orgSlug }),
        element: <CreateAppPage />,
      },
      { path: "settings", element: <OrgSettingsPage /> },
    ],
  },
  {
    path: "/o/:orgSlug/a/:appSlug",
    element: <AppShell />,
    children: [
      { index: true, element: <AppOverviewPage /> },
      {
        path: "issues",
        loader: async ({ params, request }) => {
          const url = new URL(request.url);
          const search = new URLSearchParams(url.search);
          if (!search.has("status")) search.set("status", "unresolved");
          const res = await api.listIssues(params.orgSlug!, params.appSlug!, search);
          return { issues: res.data };
        },
        element: <IssueListPage />,
      },
      {
        path: "issues/:issueId",
        loader: async ({ params }) => {
          const res = await api.getIssue(params.orgSlug!, params.appSlug!, params.issueId!);
          return res;
        },
        element: <IssueDetailPage />,
      },
      {
        path: "events/:eventId",
        loader: async ({ params }) => {
          return api.getEvent(params.orgSlug!, params.appSlug!, params.eventId!);
        },
        element: <EventDetailPage />,
      },
      { path: "metrics", element: <MetricsPage /> },
      {
        path: "settings",
        loader: async ({ params }) => {
          const res = await api.listApps(params.orgSlug!);
          const app = res.data.find((a: import("@wogger/types").Application) => a.slug === params.appSlug);
          if (!app) throw new Response("Not found", { status: 404 });
          return { app };
        },
        element: <AppSettingsPage />,
      },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <LinkProvider component={KumoRouterLink}>
      <RouterProvider router={router} />
    </LinkProvider>
  </StrictMode>,
);
