import { useEffect } from "react";
import { Outlet } from "react-router";
import { EUserLevels } from "@payback-billing/contracts";
import { useSession } from "~/features/auth";
import {
  BusinessInactiveScreen,
  usePortalStatus,
} from "~/features/business-subscription";
import { PORTAL_INACTIVE_EVENT } from "~/lib/api";
import { RouteLoading } from "./route-loading";

/** Levels that work inside a business portal (below the business owner). */
const PORTAL_LEVELS: number[] = [
  EUserLevels.ADMIN,
  EUserLevels.STAFF,
  EUserLevels.CLIENT,
];

/**
 * Payback parity (`BusinessGuard` + business-check redirect): admin, staff and
 * client users only get the app while their business portal is open —
 * otherwise the "business not active" screen. Runs after AccessGuard.
 */
export default function PortalGuard() {
  const session = useSession();
  const gated = session ? PORTAL_LEVELS.includes(session.user.level) : false;
  const { status, isLoading, refetch } = usePortalStatus(gated);

  // A request rejected mid-session (subscription lapsed) → re-check now.
  useEffect(() => {
    if (!gated) return;
    const onInactive = () => void refetch();
    window.addEventListener(PORTAL_INACTIVE_EVENT, onInactive);
    return () => window.removeEventListener(PORTAL_INACTIVE_EVENT, onInactive);
  }, [gated, refetch]);

  if (!gated) return <Outlet />;
  if (isLoading) return <RouteLoading />;
  if (!status?.hasAccess) return <BusinessInactiveScreen status={status} />;
  return <Outlet />;
}
