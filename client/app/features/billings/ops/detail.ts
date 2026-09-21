import { createOps } from "~/ops";
import { billingDetailSectionOps } from "./bundles";

export const billingDetailOps = createOps({
  id: "billing-detail",
  scope: "page",
  ops: billingDetailSectionOps(),
});
