import type { IUserPreferences } from "@payback-billing/contracts";
import { useSession } from "~/features/auth";
import { useApiQueryKeyed } from "~/hooks";
import { fetchPreferences } from "../ops";
import { resolvePreferences } from "../lib/preferences";
import { settingsKeys } from "../query-keys";

/**
 * One source of truth: React Query cache at settingsKeys.me().
 * Enabled only after session (same pattern as useSession — no root OpsProvider).
 */
export function useSettingsState() {
  const session = useSession();
  const query = useApiQueryKeyed(settingsKeys.me(), fetchPreferences, {
    enabled: !!session,
    retry: false,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });

  return {
    preferences: resolvePreferences(query.data),
    data: query.data as IUserPreferences | undefined,
    isLoading: !!session && query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  };
}

export function useSettings(): IUserPreferences {
  return useSettingsState().preferences;
}

export { fetchPreferences };
