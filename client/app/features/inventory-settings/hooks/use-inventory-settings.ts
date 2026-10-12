import {
  ESubscriptionFeatures,
  EUserLevels,
  resolveInventorySettings,
  type IInventorySettings,
} from "@payback-billing/contracts";
import { useSession } from "~/features/auth";
import { useApiQueryKeyed } from "~/hooks";
import { fetchInventorySettings } from "../ops/core";
import { inventorySettingsKeys } from "../query-keys";

/**
 * The business's inventory switches, for any screen that shows or hides
 * something by them. One source of truth: the React Query cache at
 * `inventorySettingsKeys.current()`, the same key the settings page writes.
 *
 * Everything reads as "off" until the answer arrives, and for anyone outside a
 * business with the products feature — who is never asked.
 */
export function useInventorySettings(): IInventorySettings {
  return useInventorySettingsState().settings;
}

/**
 * The same switches, with whether the answer is still on its way — for the
 * few places that must not act on "off" before it is known (a redirect).
 */
export function useInventorySettingsState(): {
  settings: IInventorySettings;
  isLoading: boolean;
} {
  const session = useSession();
  const user = session?.user;
  const inBusiness =
    !!user &&
    (user.level === EUserLevels.ADMIN || user.level === EUserLevels.STAFF) &&
    (user.subscriptionFeatures ?? []).includes(ESubscriptionFeatures.PRODUCTS);

  const query = useApiQueryKeyed(
    inventorySettingsKeys.current(),
    fetchInventorySettings,
    {
      enabled: inBusiness,
      retry: false,
      staleTime: 5 * 60_000,
      refetchOnWindowFocus: false,
    },
  );

  return {
    settings: resolveInventorySettings(
      query.data as Record<string, unknown> | undefined,
    ),
    isLoading: inBusiness && query.isPending,
  };
}
