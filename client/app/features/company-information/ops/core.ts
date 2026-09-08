import { EPermissionAction, EResource } from "@payback-billing/contracts";
import type { OpConfig } from "~/ops";
import { companyInformationService } from "../api";
import { companyInformationKeys } from "../query-keys";

/**
 * Reusable across any feature whose detail page needs the company
 * information for a user (business owner, client, …) — mirrors how
 * `businessSubscriptionOpsCore`/`clientSubscriptionOpsCore` are shared via
 * `pickOps` instead of each feature re-declaring the same query.
 */
export const companyInformationOpsCore = {
  getCompanyInformationForUser: {
    kind: "query" as const,
    permission: {
      resource: EResource.COMPANY_INFORMATION,
      action: EPermissionAction.READ,
    },
    initialParams: { userId: "" },
    queryKey: (params: Record<string, unknown>) =>
      companyInformationKeys.byUser(String(params.userId ?? "")),
    invalidateKey: companyInformationKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const userId = typeof params.userId === "string" ? params.userId : "";
      if (!userId) return Promise.resolve(null);
      return companyInformationService.getForUser(userId);
    },
    auto: false,
  },
  /**
   * All of a user's profiles — the default plus one per integration. Used by
   * the client detail page and the client edit form, which show every tab;
   * `getCompanyInformationForUser` above stays for callers that only ever
   * want the default one.
   */
  getCompanyProfilesForUser: {
    kind: "query" as const,
    permission: {
      resource: EResource.COMPANY_INFORMATION,
      action: EPermissionAction.READ,
    },
    initialParams: { userId: "" },
    queryKey: (params: Record<string, unknown>) =>
      companyInformationKeys.profilesByUser(String(params.userId ?? "")),
    invalidateKey: companyInformationKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const userId = typeof params.userId === "string" ? params.userId : "";
      if (!userId) return Promise.resolve([]);
      return companyInformationService.getProfilesForUser(userId);
    },
    auto: false,
  },
} satisfies Record<string, OpConfig>;
