import {
  EPermissionAction,
  EResource,
  type TUpdateCustomizationData,
} from "@payback-billing/contracts";
import { invalidateQueriesKey, refetchOp, type OpConfig, type OpsBag } from "~/ops";
import { customizationService } from "../api";
import { BrandingForm } from "../form/branding-form";
import { customizationKeys } from "../query-keys";

/** Business customization — currently the portal branding (theme) section. */
export const customizationOpsCore = {
  getBranding: {
    kind: "query" as const,
    permission: {
      resource: EResource.CUSTOMIZATION,
      action: EPermissionAction.READ,
    },
    initialParams: { businessId: "" },
    queryKey: (params: Record<string, unknown>) =>
      customizationKeys.detail(String(params.businessId ?? "")),
    invalidateKey: customizationKeys.all,
    fetch: (params: Record<string, unknown>) => {
      const businessId = typeof params.businessId === "string" ? params.businessId : "";
      if (!businessId) return Promise.resolve(null);
      return customizationService.getOne(businessId);
    },
    component: BrandingForm,
    auto: false,
  },
  updateBranding: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.CUSTOMIZATION,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { businessId, ...body } = vars as {
        businessId: string;
      } & TUpdateCustomizationData;
      return customizationService.update(businessId, body);
    },
    auto: false,
    // Re-apply the portal theme straight away.
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "getBranding");
      invalidateQueriesKey(customizationKeys.all);
    },
  },
} satisfies Record<string, OpConfig>;
