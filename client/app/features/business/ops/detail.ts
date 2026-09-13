import { createOps, invalidateQueriesKey, pickOps, refetchOp, type OpsBag } from "~/ops";
import { apiKeyOpsCore } from "~/features/api-key";
import { authOpsCore } from "~/features/auth";
import { billingsOpsCore } from "~/features/billings";
import { businessIntegrationOpsCore } from "~/features/business-integration";
import {
  businessSubscriptionKeys,
  businessSubscriptionOpsCore,
} from "~/features/business-subscription";
import { clientOpsCore } from "~/features/client";
import { companyInformationOpsCore } from "~/features/company-information";
import { customizationOpsCore } from "~/features/customization";
import { filesOpsCore } from "~/features/files";
import { lookupsOpsCore } from "~/features/lookups";
import { subscriptionOpsCore } from "~/features/subscription";
import { userOpsCore } from "~/features/user";
import { businessOpsCore } from "./core";

/**
 * Where the business detail page's ops are composed.
 *
 * Business's own ops are picked from `core`; everything else (integrations,
 * API keys, subscription, plans, billing, company information) is picked from
 * the module that owns it, so no core imports another.
 */
const refreshDetail = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "getBusiness");
  refetchOp(ops, "getOutstandingBillings");
  refetchOp(ops, "getBusinessSubscription");
  refetchOp(ops, "listBusinessSubscriptionHistory");
  refetchOp(ops, "getCompanyInformationForUser");
  // Integrations follow the plan — the server syncs them on every change.
  refetchOp(ops, "listBusinessIntegrationsForBusiness");
  invalidateQueriesKey(businessSubscriptionKeys.all);
};

export const businessDetailOps = createOps({
  id: "business-detail",
  scope: "page",
  ops: {
    ...pickOps(businessOpsCore, ["getBusiness"]),
    ...pickOps(businessOpsCore, {
      updateBusiness: { onSuccess: refreshDetail },
      deactivateBusiness: { onSuccess: refreshDetail },
      activateBusiness: { onSuccess: refreshDetail },
    }),
    // Platform-owner-only: set a new login password for this business's owner.
    ...pickOps(authOpsCore, ["resetBusinessPassword"]),
    // Integrations are created/enabled/disabled by the subscription plan, so
    // only listing and editing the company profile are offered here.
    ...pickOps(businessIntegrationOpsCore, [
      "listBusinessIntegrationsForBusiness",
      "updateBusinessIntegration",
    ]),
    ...pickOps(apiKeyOpsCore, [
      "listApiKeys",
      "createApiKey",
      "revokeApiKey",
    ]),
    ...pickOps(companyInformationOpsCore, ["getCompanyInformationForUser"]),
    // Owner panel: the person behind the business, read by user's own op.
    ...pickOps(userOpsCore, ["getUser"]),
    // Billing section: totals plus the billings module's own list, scoped to
    // this business owner as recipient. Row actions and the create form are
    // the same ops the billings page uses.
    ...pickOps(billingsOpsCore, [
      "getOutstandingBillings",
      "listBillings",
      "createBilling",
      "importBillingsExcel",
      // Backups panel, scoped to this business owner.
      "listBillingBackups",
      "createBillingBackup",
      "deleteBillingBackup",
      "payBilling",
      "sendBillingEmail",
      "getBillingIntegrations",
      "sendBillingIntegration",
      "restoreBilling",
    ]),
    // Billing create form: tax selects and the filing authorities.
    ...pickOps(lookupsOpsCore, ["getTaxLookups"]),
    ...pickOps(clientOpsCore, ["listClientCompanyProfileOptions"]),
    // Plan picker in the activate-subscription modal — the op carries its own
    // card UI, so the modal just mounts it.
    ...pickOps(subscriptionOpsCore, ["listSubscriptionPlans"]),
    // Customization modal: the business's portal branding form.
    ...pickOps(customizationOpsCore, ["getBranding", "updateBranding"]),
    // Integration modal: company logo upload (also branding logos).
    ...pickOps(filesOpsCore, ["uploadFile"]),
    ...pickOps(businessSubscriptionOpsCore, {
      getBusinessSubscription: {},
      listBusinessSubscriptionHistory: {},
      activateBusinessSubscription: { onSuccess: refreshDetail },
      suspendBusinessSubscription: { onSuccess: refreshDetail },
      cancelBusinessSubscription: { onSuccess: refreshDetail },
    }),
  },
});
