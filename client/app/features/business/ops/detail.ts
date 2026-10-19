import {
  EPermissionAction,
  EResource,
  type ICompany,
} from "@payback-billing/contracts";
import { apiRequest, buildApiUrl } from "~/lib/api";
import {
  createOps,
  pickOps,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
// Direct core/bundle imports — the billings barrel composes client ops, so
// going through it here would make the two barrels import each other.
import { apiKeyOpsCore } from "~/features/api-key";
import { businessIntegrationOpsCore } from "~/features/business-integration";
import { businessSubscriptionSectionOps } from "~/features/business-subscription/ops/bundles";
import { customizationOpsCore } from "~/features/customization";
import { filesOpsCore } from "~/features/files";
import { profileOpsCore } from "~/features/profile";
import { userOpsCore } from "~/features/user";
import { businessOpsCore } from "./core";
import { businessFormDeps } from "./bundles";
import { businessFeaturesSectionOps } from "~/features/business-features/ops/bundles";
import { companyEditOps } from "~/features/company/ops/bundles";
import { CompanyFormModal } from "~/features/company/form/company-form-modal";
import { userEditOps } from "~/features/user/ops/bundles";
import { businessIntegrationSectionOps } from "~/features/business-integration/ops/bundles";

/**
 * Where the business detail page's ops are composed.
 *
 * Business's own ops are picked from `core`; every other block is taken as a
 * bundle from the module that owns it. A module's own dependencies (the plan
 * picker inside the activate-subscription modal, the tax selects inside the
 * billing form) travel with that bundle, so this page never picks an op it
 * does not itself use.
 */
const refreshDetail = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "getBusiness");
  refetchOp(ops, "getOutstandingBillings");
  refetchOp(ops, "getBusinessCompany");
  // Integrations follow the plan — the server syncs them on every change.
  refetchOp(ops, "listBusinessIntegrationsForBusiness");
};

/**
 * This page's own company query, declared here rather than picked from a
 * shared catalog.
 *
 * An NTN is not unique across owners — two businesses may legitimately carry
 * the same one — so a company is never looked up by NTN or by user. It is
 * looked up by the record that owns it: `?businessId=` returns only this
 * business's companies and can never surface another owner's row.
 *
 * The row without an `integrationId` is the business's own company; the
 * per-integration profiles belong to the integrations section.
 */
const getBusinessCompany: OpConfig = {
  kind: "query",
  permission: {
    resource: EResource.COMPANY,
    action: EPermissionAction.READ,
  },
  initialParams: { businessId: "" },
  queryKey: (params: Record<string, unknown>) =>
    ["companies", "business", String(params.businessId ?? "")] as const,
  invalidateKey: ["companies"] as const,
  fetch: async (params: Record<string, unknown>) => {
    const businessId =
      typeof params.businessId === "string" ? params.businessId : "";
    if (!businessId) return null;
    // Dedicated endpoint: the business's own company via `business_company` —
    // never an integration's seller profile or another owner's row.
    // A `null` from Nest arrives as an empty body — normalise it.
    const company = await apiRequest<ICompany | null>(
      buildApiUrl(`/businesses/${businessId}/company`),
      "GET",
    );
    return company || null;
  },
  // Always fresh: the company is edited from several places (business form,
  // company form), so a cached copy is easily stale.
  queryOptions: { staleTime: 0, refetchOnMount: "always" },
  auto: false,
};

/**
 * Create the company of a business that has none (`POST
 * /businesses/:id/company`) — the same company form as editing, in create mode.
 */
const createBusinessCompany: OpConfig = {
  kind: "mutation",
  permission: {
    resource: EResource.BUSINESS,
    action: EPermissionAction.UPDATE,
  },
  mutate: (vars: unknown) => {
    const { businessId, ...body } = vars as { businessId: string } & Record<
      string,
      unknown
    >;
    return apiRequest<ICompany>(
      buildApiUrl(`/businesses/${businessId}/company`),
      "POST",
      body,
    );
  },
  component: CompanyFormModal,
  auto: true,
  onSuccess: refreshDetail,
};

export const businessDetailOps = createOps({
  id: "business-detail",
  scope: "page",
  ops: [
    pickOps(businessOpsCore, ["getBusiness", "impersonateBusiness"]),
    // Admin tab: the business's ADMIN login — profile, password, two-step.
    pickOps(businessOpsCore, [
      "getBusinessAdmin",
      "updateBusinessAdmin",
      "resetBusinessAdminPassword",
      "setBusinessAdminTwoFactor",
    ]),
    pickOps(businessOpsCore, {
      updateBusiness: { onSuccess: refreshDetail },
      deactivateBusiness: { onSuccess: refreshDetail },
      activateBusiness: { onSuccess: refreshDetail },
    }),
    // The integrations panel: its rows and the integrate form's own pickers.
    // The plan still decides which types may be added — the modal reads the
    // active subscription for that — but adding one is done from here.
    businessIntegrationSectionOps([
      "listBusinessIntegrationsForBusiness",
      "createBusinessIntegration",
      "updateBusinessIntegration",
      "setBusinessIntegrationToken",
      "enableBusinessIntegration",
      "disableBusinessIntegration",
    ]),
    { getBusinessCompany, createBusinessCompany },
    // Owner panel: the person behind the business, read by user's own op,
    // with the profile block owned by profile — details plus set-password.
    pickOps(userOpsCore, ["getUser"]),
    pickOps(profileOpsCore, ["getUserProfile", "updateUserProfile"]),
    // Admin tab: the business's API keys (platform owner and the business's owner).
    pickOps(apiKeyOpsCore, [
      "listApiKeys",
      "getApiKeyAvailability",
      "createApiKey",
      "revokeApiKey",
    ]),
    // Subscription block: the card, the history modal and the activate flow —
    // the plan picker comes with it.
    businessSubscriptionSectionOps(refreshDetail),
    // Customization modal: the business's portal branding form.
    pickOps(customizationOpsCore, ["getBranding", "updateBranding", "resetBranding"]),
    // Integration modal: company logo upload (also branding logos).
    pickOps(filesOpsCore, ["uploadFile"]),
    // What the edit-business form mounts (no owner block on edit).
    businessFormDeps(),
    // The company, the owner and the feature overrides each have their own
    // endpoint, so each brings its own ops.
    companyEditOps(),
    userEditOps(),
    businessFeaturesSectionOps(),
  ],
});
