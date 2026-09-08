import { createOps } from "~/ops";
import { billingDetailOpsCore } from "./detail-core";

export const billingDetailOps = createOps({
  id: "billing-detail",
  scope: "page",
  ops: billingDetailOpsCore,
});
