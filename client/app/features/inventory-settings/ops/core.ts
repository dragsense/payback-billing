import {
  EPermissionAction,
  EResource,
  ESubscriptionFeatures,
  EUserLevels,
  type IInventorySettings,
  type TUpdateInventorySettingsData,
} from "@payback-billing/contracts";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { inventorySettingsService } from "../api";
import { InventorySettingsForm } from "../form/inventory-settings-form";
import { inventorySettingsKeys } from "../query-keys";

export function fetchInventorySettings(): Promise<IInventorySettings> {
  return inventorySettingsService.getCurrent();
}

export const inventorySettingsOpsCore = {
  getInventorySettings: {
    kind: "query" as const,
    requiredFeature: ESubscriptionFeatures.PRODUCTS,
    fetch: fetchInventorySettings,
    queryKey: () => inventorySettingsKeys.current(),
    invalidateKey: inventorySettingsKeys.all,
    component: InventorySettingsForm,
    auto: false,
    queryOptions: { staleTime: 5 * 60_000, retry: false },
  },
  /** The business admin only — the server's `@MaxUserLevel(ADMIN)`. */
  updateInventorySettings: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.INVENTORY_SETTINGS,
      action: EPermissionAction.UPDATE,
    },
    allowedUserLevels: [
      EUserLevels.PLATFORM_OWNER,
      EUserLevels.SUPER_ADMIN,
      EUserLevels.ADMIN,
    ],
    mutate: (vars: unknown) =>
      inventorySettingsService.update(vars as TUpdateInventorySettingsData),
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "getInventorySettings");
      // `useInventorySettings()` reads this same key across the module.
      invalidateQueriesKey(inventorySettingsKeys.all);
    },
  },
} satisfies Record<string, OpConfig>;
