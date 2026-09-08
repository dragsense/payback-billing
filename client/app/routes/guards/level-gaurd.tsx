import { Navigate, Outlet, useLocation } from "react-router";
import type { EUserLevels } from "@payback-billing/contracts";
import { getLevelAccessRedirect } from "~/config";
import { useSession } from "~/features/auth";

/** Redirects a signed-in user to their own role-prefixed dashboard when the URL is `/dashboard` or another role's segment. */
export default function LevelGuard() {
  const session = useSession();
  const location = useLocation();

  if (!session) {
    return null;
  }

  const redirect = getLevelAccessRedirect(
    location.pathname,
    session.user.level as EUserLevels,
  );
  if (redirect) {
    return <Navigate to={redirect} replace />;
  }

  return <Outlet />;
}
