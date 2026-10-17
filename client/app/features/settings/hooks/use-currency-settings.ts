import { resolveCurrencySettings, type ICurrencySettings } from "@payback-billing/contracts";
import { useSession } from "~/features/auth";
import { useApiQueryKeyed } from "~/hooks";
import { fetchCurrencySettings } from "../ops";
import { settingsKeys } from "../query-keys";

/** The business's currency — its own endpoint and cache key, not part of user preferences. */
export function useCurrencySettingsState() {
  const session = useSession();
  const query = useApiQueryKeyed(settingsKeys.currency(), fetchCurrencySettings, {
    enabled: !!session,
    retry: false,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });

  return {
    currency: query.data ?? resolveCurrencySettings(null),
    data: query.data,
    isLoading: !!session && query.isPending,
  };
}

export function useCurrencySettings(): ICurrencySettings {
  return useCurrencySettingsState().currency;
}
