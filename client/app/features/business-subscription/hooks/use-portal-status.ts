import type { IPortalAccessStatus } from "@payback-billing/contracts";
import { useApiQueryKeyed } from "~/hooks";
import { businessSubscriptionsService } from "../api";
import { businessSubscriptionKeys } from "../query-keys";

/**
 * Whether the signed-in business user's portal is open. `enabled: false` for
 * levels that aren't gated (platform owner, business owner).
 */
export function usePortalStatus(enabled: boolean) {
  const query = useApiQueryKeyed(
    businessSubscriptionKeys.portalStatus(),
    () => businessSubscriptionsService.getMyPortalStatus(),
    { enabled, retry: false, staleTime: 60_000 },
  );
  return {
    status: query.data as IPortalAccessStatus | undefined,
    isLoading: enabled && query.isPending,
    refetch: query.refetch,
  };
}
