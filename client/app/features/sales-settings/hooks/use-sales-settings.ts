import {
  EUserLevels,
  resolveSalesSettings,
  type ISalesSettings,
} from "@payback-billing/contracts";
import { useMemo } from "react";
import { useSession } from "~/features/auth";
import { useApiQueryKeyed } from "~/hooks";
import { fetchSalesSettings } from "../ops/core";
import { salesSettingsKeys } from "../query-keys";

/**
 * The business's sales switches, for any screen that shows or hides something
 * by them. One source of truth: the React Query cache at
 * `salesSettingsKeys.current()`, the same key the settings page writes.
 *
 * Everything reads as "off" until the answer arrives, and for anyone outside a
 * business — who is never asked.
 */
export function useSalesSettings(): ISalesSettings {
  return useSalesSettingsState().settings;
}

/**
 * The same switches, with whether the answer is still on its way — for the
 * few places that must not act on "off" before it is known (a redirect).
 */
export function useSalesSettingsState(): {
  settings: ISalesSettings;
  isLoading: boolean;
} {
  const session = useSession();
  const user = session?.user;
  const inBusiness =
    !!user &&
    (user.level === EUserLevels.PLATFORM_OWNER ||
      user.level === EUserLevels.ADMIN ||
      user.level === EUserLevels.STAFF);

  const query = useApiQueryKeyed(
    salesSettingsKeys.current(),
    fetchSalesSettings,
    {
      enabled: inBusiness,
      retry: false,
      staleTime: 5 * 60_000,
      refetchOnWindowFocus: false,
    },
  );

  const settings = useMemo(
    () =>
      resolveSalesSettings(
        query.data as Record<string, unknown> | undefined,
      ),
    [query.data],
  );

  return {
    settings,
    isLoading: inBusiness && query.isPending,
  };
}
