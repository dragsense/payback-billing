import {
  resolveSalesSettings,
  type ISalesSettings,
} from "@payback-billing/contracts";
import type { BaseSettingsService } from "../../common/base";
import { RequestContext } from "../../common/context";

/** Sales settings live under `sales.*` in the settings table. */
export const SALES_SETTINGS_PREFIX = "sales";

/**
 * Whose settings these are: the business, not the user — every admin and staff
 * member of a business sees the same switches. `undefined` outside a business
 * (the platform owner), where there is nothing to switch on.
 */
export function salesSettingsEntityId(): string | undefined {
  return RequestContext.get("businessId") ?? RequestContext.get("tenantId");
}

/**
 * The current business's sales settings, with defaults for whatever was never
 * set — so a business that has not touched them reads as "all off".
 *
 * A plain function rather than a service method so that modules the settings
 * module itself would depend on can read the switches too.
 */
export async function readSalesSettings(
  settings: BaseSettingsService,
): Promise<ISalesSettings> {
  const entityId = salesSettingsEntityId();
  if (!entityId) return resolveSalesSettings(null);
  return resolveSalesSettings(
    await settings.getSettings(entityId, SALES_SETTINGS_PREFIX),
  );
}
