import type { IBusinessPortalBrand } from "@payback-billing/contracts";
import { useApiQueryKeyed } from "~/hooks";
import { businessThemesService } from "../api";
import { customizationKeys } from "../query-keys";

/** The portal theme query itself — for callers that need to know it settled. */
export function usePortalBootstrapQuery() {
  return useApiQueryKeyed(
    customizationKeys.bootstrap(),
    () => businessThemesService.portal(),
    { retry: false, staleTime: 5 * 60 * 1000, refetchOnWindowFocus: false },
  );
}

/**
 * The host business's public branding, including its business name if no
 * theme has been configured. Null when the host is not a business.
 */
export function usePortalBootstrap(): IBusinessPortalBrand | null {
  return usePortalBootstrapQuery().data || null;
}
