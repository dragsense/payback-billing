import {
  resolveInventorySettings,
  type IInventorySettings,
} from "@payback-billing/contracts";
import type { BaseSettingsService } from "../../../common/base";
import { RequestContext } from "../../../common/context";

/** Inventory settings live under `inventory.*` in the settings table. */
export const INVENTORY_SETTINGS_PREFIX = "inventory";

/**
 * Whose settings these are: the business, not the user — every admin and staff
 * member of a business sees the same switches. `undefined` outside a business
 * (the platform owner), where there is no inventory to configure.
 */
export function inventorySettingsEntityId(): string | undefined {
  return RequestContext.get("businessId") ?? RequestContext.get("tenantId");
}

/**
 * The current business's inventory settings, with defaults for whatever was
 * never set — so a business that has not touched them reads as "all off".
 *
 * A plain function rather than a service method so that modules the settings
 * module itself depends on (warehouses) can read the switches too.
 */
export async function readInventorySettings(
  settings: BaseSettingsService,
): Promise<IInventorySettings> {
  const entityId = inventorySettingsEntityId();
  if (!entityId) return resolveInventorySettings(null);
  return resolveInventorySettings(
    await settings.getSettings(entityId, INVENTORY_SETTINGS_PREFIX),
  );
}
