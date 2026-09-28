import { createOps, pickOps } from "~/ops";
import { subscriptionOpsCore } from "./core";
import { subscriptionFormOps } from "./bundles";

export const subscriptionsListOps = createOps({
  id: "subscriptions-list",
  scope: "page",
  ops: [
    pickOps(subscriptionOpsCore, [
      "listSubscriptions",
      "getSubscription",
      "deleteSubscription",
      "restoreSubscription",
    ]),
    // The plan form, with the invoice-tax pickers it mounts.
    subscriptionFormOps(),
  ],
});
