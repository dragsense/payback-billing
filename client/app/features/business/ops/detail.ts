import { createOps, invalidateQueriesKey, pickOps, refetchOp, type OpsBag } from "~/ops";
import { apiKeyOpsCore } from "~/features/api-key";
import { billingsOpsCore } from "~/features/billings";
import { businessIntegrationOpsCore } from "~/features/business-integration";
import {
  businessSubscriptionKeys,
  businessSubscriptionOpsCore,
} from "~/features/business-subscription";
import { companyInformationOpsCore } from "~/features/company-information";
import { filesOpsCore } from "~/features/files";
import { subscriptionOpsCore } from "~/features/subscription";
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
  invalidateQueriesKey(businessSubscriptionKeys.all);
};

export const businessDetailOps = createOps({
  id: "business-detail",
  scope: "page",
  ops: {
    ...pickOps(businessOpsCore, ["getBusiness"]),
    ...pickOps(businessOpsCore, {
      updateBusiness: { onSuccess: refreshDetail },
    }),
    ...pickOps(businessIntegrationOpsCore, [
      "listBusinessIntegrationsForBusiness",
      "createBusinessIntegration",
      "updateBusinessIntegration",
      "deleteBusinessIntegration",
      "restoreBusinessIntegration",
    ]),
    ...pickOps(apiKeyOpsCore, [
      "listApiKeys",
      "createApiKey",
      "revokeApiKey",
    ]),
    ...pickOps(companyInformationOpsCore, ["getCompanyInformationForUser"]),
    ...pickOps(billingsOpsCore, ["getOutstandingBillings"]),
    // Plan cards in the activate-subscription modal.
    ...pickOps(subscriptionOpsCore, ["listSubscriptionPlans"]),
    // Integration modal: company logo upload.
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
