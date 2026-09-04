import { Navigate, Outlet } from "react-router";
import { DEFAULT_HOME } from "~/config";
import { useSessionState } from "~/features/auth";
import { RouteLoading } from "./route-loading";

/** Guest-only routes — signed-in users redirect home. */
export default function GuestGuard() {
  const { session, isLoading } = useSessionState();

  if (isLoading) {
    return <RouteLoading />;
  }

  if (session) {
    return <Navigate to={DEFAULT_HOME} replace />;
  }

  return <Outlet />;
}
