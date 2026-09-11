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
    ...pickOps(companyInformationOpsCore, [
      "getCompanyInformationForUser",
      "getCompanyProfilesForUser",
    ]),
    ...pickOps(billingsOpsCore, ["getOutstandingBillings"]),
    // Plan cards in the assign-subscription modal.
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
