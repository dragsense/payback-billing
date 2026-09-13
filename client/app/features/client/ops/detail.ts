import {
  createOps,
  invalidateQueriesKey,
  pickOps,
  refetchOp,
  type OpsBag,
} from "~/ops";
// Direct core import — the billings barrel composes client ops, so going
// through it here would make the two barrels import each other.
import { billingsOpsCore } from "~/features/billings/ops/core";
import {
  clientSubscriptionKeys,
  clientSubscriptionOpsCore,
} from "~/features/client-subscription";
import { clientSubscriptionPlanOpsCore } from "~/features/client-subscription-plan";
import { filesOpsCore } from "~/features/files";
import { lookupsOpsCore } from "~/features/lookups";
import { companyInformationOpsCore } from "~/features/company-information";
import { clientOpsCore } from "./core";

/**
 * Where the client detail page's ops are composed.
 *
 * Client's own ops are picked from `core`; subscription and billing ops are
 * taken from the modules that own them, so neither core imports the other.
 * The billing summary is billings' `getOutstandingBillings` with the client's
 * portal user as recipient.
 */
const refreshDetail = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "getClient");
  refetchOp(ops, "getOutstandingBillings");
  refetchOp(ops, "listClientSubscriptionsForClient");
  refetchOp(ops, "listClientSubscriptionHistory");
  invalidateQueriesKey(clientSubscriptionKeys.all);
};

export const clientDetailOps = createOps({
  id: "client-detail",
  scope: "page",
  ops: {
    ...pickOps(clientOpsCore, [
      "getClient",
      "updateClientCompany",
      "listClientCompanyProfileOptions",
    ]),
    ...pickOps(clientOpsCore, {
      deactivateClient: { onSuccess: refreshDetail },
      activateClient: { onSuccess: refreshDetail },
    }),
    ...pickOps(companyInformationOpsCore, [
      "getCompanyInformationForUser",
      "getCompanyProfilesForUser",
    ]),
    // Billing section: totals plus the billings module's own list, scoped to
    // this client's portal user as recipient. Row actions and the create form
    // are the same ops the billings page uses.
    ...pickOps(billingsOpsCore, [
      "getOutstandingBillings",
      "listBillings",
      "createBilling",
      "importBillingsExcel",
      // Backups panel, scoped to this client's portal user.
      "listBillingBackups",
      "createBillingBackup",
      "deleteBillingBackup",
      "payBilling",
      "sendBillingEmail",
      "getBillingIntegrations",
      "sendBillingIntegration",
      "restoreBilling",
    ]),
    // Billing create form: tax selects (company profile options are picked
    // from client's core above) and pay-modal payment proofs.
    ...pickOps(lookupsOpsCore, ["getTaxLookups"]),
    ...pickOps(filesOpsCore, ["uploadFile"]),
    // Plan picker in the assign-subscription modal — the op carries its own
    // card UI, so the modal just mounts it.
    ...pickOps(clientSubscriptionPlanOpsCore, [
      "listClientSubscriptionPlanOptions",
    ]),
    ...pickOps(clientSubscriptionOpsCore, {
      listClientSubscriptionsForClient: {},
      listClientSubscriptionHistory: {},
      activateClientSubscription: { onSuccess: refreshDetail },
      suspendClientSubscription: { onSuccess: refreshDetail },
      cancelClientSubscription: { onSuccess: refreshDetail },
    }),
  },
});
