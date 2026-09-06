export { businessDashboardOpsCore } from "./core";

import { createOps } from "~/ops";
import { businessDashboardOpsCore } from "./core";

export const businessDashboardPageOps = createOps({
  id: "business-dashboard-page",
  scope: "page",
  ops: businessDashboardOpsCore,
});
