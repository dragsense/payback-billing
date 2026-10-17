import { EUserLevels } from "@payback-billing/contracts";
import { RequestContext } from "../../../common/context";

/**
 * The user a per-user billing figure may be asked for. A client or business
 * owner only ever gets their own; everyone else the one they named.
 */
export function reachableUserId(userId: string): string {
  const level = RequestContext.get("userLevel");
  return level === EUserLevels.SUPER_ADMIN || level === EUserLevels.CLIENT
    ? String(RequestContext.get("userId"))
    : userId;
}

/** The request's tenant, for raw queries the entity scope does not reach. */
export function requestTenantId(): string {
  return String(RequestContext.get("tenantId"));
}
