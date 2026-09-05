import { createOps } from "~/ops";
import { businessDetailOpsCore } from "./detail-core";

export const businessDetailOps = createOps({
  id: "business-detail",
  scope: "page",
  ops: businessDetailOpsCore,
});
