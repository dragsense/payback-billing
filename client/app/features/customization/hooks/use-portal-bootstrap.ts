import type { IBusinessTheme } from "@payback-billing/contracts";
import { useApiQueryKeyed } from "~/hooks";
import { businessThemesService } from "../api";
import { customizationKeys } from "../query-keys";

/**
 * The host business's theme row, as the server stores it. Null when the host
 * is not a business or it has no theme (the server then sends a message).
 */
export function usePortalBootstrap(): IBusinessTheme | null {
  const query = useApiQueryKeyed(
    customizationKeys.bootstrap(),
    () => businessThemesService.portal(),
    { retry: false, staleTime: 5 * 60 * 1000, refetchOnWindowFocus: false },
  );
  return query.data || null;
}
