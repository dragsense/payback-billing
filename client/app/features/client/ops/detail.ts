import { createOps } from "~/ops";
import { clientDetailOpsCore } from "./detail-core";

export const clientDetailOps = createOps({
  id: "client-detail",
  scope: "page",
  ops: clientDetailOpsCore,
});
