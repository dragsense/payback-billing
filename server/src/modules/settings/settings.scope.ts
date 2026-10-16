import { EUserLevels } from "@payback-billing/contracts";
import { RequestContext } from "../../common/context";

/**
 * Whom business-wide settings (sales, invoice, currency) are stored against:
 * the business — every admin and staff member of it sees the same values.
 * The platform owner, outside any business, keeps their own against their
 * user id. `undefined` for anyone else outside a business.
 */
export function businessSettingsEntityId(): string | undefined {
  const businessId =
    RequestContext.get("businessId") ?? RequestContext.get("tenantId");
  if (businessId) return businessId;
  return RequestContext.get("userLevel") === EUserLevels.PLATFORM_OWNER
    ? RequestContext.get("userId")
    : undefined;
}
