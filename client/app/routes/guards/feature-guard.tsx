import { Navigate, Outlet, useLocation } from "react-router";
import type { EUserLevels } from "@payback-billing/contracts";
import { getFeatureAccessRedirect } from "~/config";
import { useSession } from "~/features/auth";

/** Business-plan feature gate — mounted only on routes that need it (e.g. admin). */
export default function FeatureGuard() {
  const session = useSession();
  const location = useLocation();

  if (!session) {
    return null;
  }

  const redirect = getFeatureAccessRedirect(location.pathname, {
    level: session.user.level as EUserLevels,
    subscriptionFeatures: session.user.subscriptionFeatures,
  });
  if (redirect) {
    return <Navigate to={redirect} replace />;
  }

  return <Outlet />;
}
