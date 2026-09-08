import { createOps } from "~/ops";
import { staffDetailOpsCore } from "./detail-core";

export const staffDetailOps = createOps({
  id: "staff-detail",
  scope: "page",
  ops: staffDetailOpsCore,
});
