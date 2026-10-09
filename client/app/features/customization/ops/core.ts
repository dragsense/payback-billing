import {
  EPermissionAction,
  EResource,
  ESubscriptionFeatures,
  type TUpdateBusinessThemeData,
} from "@payback-billing/contracts";
import { invalidateQueriesKey, refetchOp, type OpConfig, type OpsBag } from "~/ops";
import { opT } from "~/locales";
import { businessThemesService } from "../api";
import { BrandingForm } from "../form/branding-form";
import { customizationKeys } from "../query-keys";

/**
 * A business's portal theme. Both ops need the customization plan feature:
 * for someone inside a business that is their own plan (checked here); for
 * the platform or business owner the server checks the business being themed.
 */
export const customizationOpsCore = {
  getBranding: {
    kind: "query" as const,
    requiredFeature: ESubscriptionFeatures.CUSTOMIZATION,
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
      return businessThemesService.getOne(businessId);
    },
    component: BrandingForm,
    auto: false,
  },
  updateBranding: {
    kind: "mutation" as const,
    requiredFeature: ESubscriptionFeatures.CUSTOMIZATION,
    permission: {
      resource: EResource.CUSTOMIZATION,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) => {
      const { businessId, ...body } = vars as {
        businessId: string;
      } & TUpdateBusinessThemeData;
      return businessThemesService.update(businessId, body);
    },
    auto: false,
    // Re-apply the portal theme straight away.
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "getBranding");
      invalidateQueriesKey(customizationKeys.all);
    },
  },
  resetBranding: {
    kind: "mutation" as const,
    requiredFeature: ESubscriptionFeatures.CUSTOMIZATION,
    permission: {
      resource: EResource.CUSTOMIZATION,
      action: EPermissionAction.UPDATE,
    },
    mutate: (vars: unknown) =>
      businessThemesService.reset((vars as { businessId: string }).businessId),
    confirm: {
      tone: "destructive" as const,
      title: () => opT("branding.reset.confirmTitle"),
      description: () => opT("branding.reset.confirmDescription"),
      confirmLabel: () => opT("branding.reset.action"),
    },
    auto: false,
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "getBranding");
      invalidateQueriesKey(customizationKeys.all);
    },
  },
} satisfies Record<string, OpConfig>;
