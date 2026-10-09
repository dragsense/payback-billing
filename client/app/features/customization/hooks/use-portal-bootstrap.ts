import type { IBusinessTheme } from "@payback-billing/contracts";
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
 * The host business's theme row, as the server stores it. Null when the host
 * is not a business or it has no theme (the server then sends a message).
 */
export function usePortalBootstrap(): IBusinessTheme | null {
  return usePortalBootstrapQuery().data || null;
}
