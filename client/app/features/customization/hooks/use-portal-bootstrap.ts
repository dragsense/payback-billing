import type { IPortalBootstrap } from "@payback-billing/contracts";
import { useApiQueryKeyed } from "~/hooks";
import { portalBootstrapService } from "../api";
import { customizationKeys } from "../query-keys";

/** The host business's public presentation (colours, logos, titles). */
export function usePortalBootstrap(): IPortalBootstrap | undefined {
  const query = useApiQueryKeyed(
    customizationKeys.bootstrap(),
    () => portalBootstrapService.fetch(),
    { retry: false, staleTime: 5 * 60 * 1000, refetchOnWindowFocus: false },
  );
  return query.data;
}
