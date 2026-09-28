import { createOps, pickOps } from "~/ops";
import { clientSubscriptionPlanFormOps } from "./bundles";
import { clientSubscriptionPlanOpsCore } from "./core";

export const clientSubscriptionPlansListOps = createOps({
  id: "client-subscription-plans-list",
  scope: "page",
  ops: [
    pickOps(clientSubscriptionPlanOpsCore, [
      "listClientSubscriptionPlans",
      "createClientSubscriptionPlan",
      "updateClientSubscriptionPlan",
      "deleteClientSubscriptionPlan",
      "restoreClientSubscriptionPlan",
    ]),
    // Invoice-tax selects in the plan form.
    clientSubscriptionPlanFormOps(),
  ],
});
