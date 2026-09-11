import { createOps, pickOps } from "~/ops";
import { lookupsOpsCore } from "~/features/lookups";
import { subscriptionOpsCore } from "./core";

export const subscriptionsListOps = createOps({
  id: "subscriptions-list",
  scope: "page",
  ops: {
    ...pickOps(subscriptionOpsCore, [
      "listSubscriptions",
      "createSubscription",
      "updateSubscription",
      "deleteSubscription",
      "restoreSubscription",
    ]),
    // Invoice-tax selects in the plan form.
    ...pickOps(lookupsOpsCore, ["getTaxLookups"]),
  },
});
