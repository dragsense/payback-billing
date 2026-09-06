export { staffDashboardOpsCore } from "./core";

import { createOps } from "~/ops";
import { staffDashboardOpsCore } from "./core";

export const staffDashboardPageOps = createOps({
  id: "staff-dashboard-page",
  scope: "page",
  ops: staffDashboardOpsCore,
});
