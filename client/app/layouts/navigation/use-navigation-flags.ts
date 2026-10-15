import { useMemo } from "react";
import type { NavFlags } from "~/config/nav.config";
import { useInventorySettingsState } from "~/features/inventory-settings";
import { useSalesSettingsState } from "~/features/sales-settings";

export function useNavigationFlags(): NavFlags {
  const inventory = useInventorySettingsState();
  const sales = useSalesSettingsState();
  return useMemo(
    () => ({ inventory: inventory.settings, sales: sales.settings }),
    [inventory.settings, sales.settings],
  );
}
