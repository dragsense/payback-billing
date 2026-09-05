import { createOps } from "~/ops";
import { subscriptionOpsCore } from "./core";

export const subscriptionsListOps = createOps({
  id: "subscriptions-list",
  scope: "page",
  ops: subscriptionOpsCore,
});
