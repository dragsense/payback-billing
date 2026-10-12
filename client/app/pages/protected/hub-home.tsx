import { Navigate, useLocation } from "react-router";
import type { EUserLevels } from "@payback-billing/contracts";
import { APP_ROUTES, buildLevelRoute, getRouteKeyForPath } from "~/config";
import { getHubByHome, getHubLanding } from "~/config/hubs.config";
import { useSession } from "~/features/auth";
import { useHubFlags } from "~/layouts/hub/use-hub-flags";

export function meta() {
  return [{ title: "Payback" }];
}

/**
 * A hub's own address (`/sales`, `/purchasing`, `/stock`). Never a page: it
 * sends the user on to the section the hub opens with. Which one that is
 * depends on the business's switches, so it waits for them.
 */
export default function HubHomeRoute() {
  const session = useSession();
  const location = useLocation();
  const { flags, isLoading } = useHubFlags();

  if (!session || isLoading) return null;

  const hub = getHubByHome(getRouteKeyForPath(location.pathname));
  const landing = hub ? getHubLanding(hub, session.user, flags) : undefined;

  return (
    <Navigate
      to={
        landing ??
        buildLevelRoute(session.user.level as EUserLevels, APP_ROUTES.DASHBOARD)
      }
      replace
    />
  );
}
