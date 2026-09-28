import {
  EPermissionAction,
  EResource,
  type TUpdateBusinessFeaturesData,
} from "@payback-billing/contracts";
import type { OpConfig } from "~/ops";
import { businessFeaturesService } from "../api";
import { businessFeatureKeys } from "../query-keys";
import { BusinessFeaturesModal } from "../form/business-features-modal";

/**
 * A business's feature overrides — read and edited on their own endpoint, so a
 * detail page can show them without the business form owning them.
 */
export const businessFeaturesOpsCore = {
  getBusinessFeatures: {
    kind: "query" as const,
    permission: {
      resource: EResource.BUSINESS,
      action: EPermissionAction.READ,
    },
    initialParams: { businessId: "" },
    queryKey: (params: Record<string, unknown>) =>
      businessFeatureKeys.detail(String(params.businessId ?? "")),
    invalidateKey: businessFeatureKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const businessId =
        typeof params.businessId === "string" ? params.businessId : "";
      if (!businessId) return Promise.resolve(null);
      return businessFeaturesService.get(businessId);
    },
    auto: false,
  },

  updateBusinessFeatures: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BUSINESS,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { businessId, ...body } = vars as {
        businessId: string;
      } & TUpdateBusinessFeaturesData;
      return businessFeaturesService.update(businessId, body);
    },
    component: BusinessFeaturesModal,
    auto: true,
  },
} satisfies Record<string, OpConfig>;
