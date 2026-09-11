import { createOps, pickOps } from "~/ops";
import { lookupsOpsCore } from "~/features/lookups";
import { clientSubscriptionPlanOpsCore } from "./core";

export const clientSubscriptionPlansListOps = createOps({
  id: "client-subscription-plans-list",
  scope: "page",
  ops: {
    ...pickOps(clientSubscriptionPlanOpsCore, [
      "listClientSubscriptionPlans",
      "createClientSubscriptionPlan",
      "updateClientSubscriptionPlan",
      "deleteClientSubscriptionPlan",
      "restoreClientSubscriptionPlan",
    ]),
    // Invoice-tax selects in the plan form.
    ...pickOps(lookupsOpsCore, ["getTaxLookups"]),
  },
});
