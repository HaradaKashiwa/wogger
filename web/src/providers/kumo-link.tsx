import type { LinkComponentProps } from "@cloudflare/kumo/utils";
import { forwardRef } from "react";
import { Link as RouterLink } from "react-router";

/** React Router adapter for Kumo LinkProvider (Sidebar, Breadcrumbs, Link). */
export const KumoRouterLink = forwardRef<HTMLAnchorElement, LinkComponentProps>(
  function KumoRouterLink({ to, href, ...props }, ref) {
    const destination = to ?? href ?? "/";
    return <RouterLink ref={ref} to={destination} {...props} />;
  },
);
