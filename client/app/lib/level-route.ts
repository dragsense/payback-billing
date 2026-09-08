import type { EUserLevels } from "@payback-billing/contracts";
import { buildLevelRoute } from "~/config";
import { useSession } from "~/features/auth";

/** Resolve a bare route suffix (e.g. `APP_ROUTES.BUSINESS_DETAIL`) to the signed-in user's own role-prefixed URL. */
export function useLevelRoute(): (suffix: string) => string {
  const session = useSession();
  return (suffix: string) =>
    session ? buildLevelRoute(session.user.level as EUserLevels, suffix) : suffix;
}
