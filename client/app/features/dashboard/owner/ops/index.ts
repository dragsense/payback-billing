export { ownerDashboardOpsCore } from "./core";

import { createOps } from "~/ops";
import { ownerDashboardOpsCore } from "./core";

export const ownerDashboardPageOps = createOps({
  id: "owner-dashboard-page",
  scope: "page",
  ops: ownerDashboardOpsCore,
});
