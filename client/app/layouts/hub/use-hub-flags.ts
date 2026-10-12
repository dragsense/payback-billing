import { useMemo } from "react";
import type { HubFlags } from "~/config/hubs.config";
import { useInventorySettingsState } from "~/features/inventory-settings";
import { useSalesSettingsState } from "~/features/sales-settings";

/**
 * The business's switches, as the hubs read them. `isLoading` is for the one
 * place that must wait for the answer: the hub's own address, which sends the
 * user on to a section.
 */
export function useHubFlags(): { flags: HubFlags; isLoading: boolean } {
  const inventory = useInventorySettingsState();
  const sales = useSalesSettingsState();
  const flags = useMemo(
    () => ({ inventory: inventory.settings, sales: sales.settings }),
    [inventory.settings, sales.settings],
  );
  return { flags, isLoading: inventory.isLoading || sales.isLoading };
}
