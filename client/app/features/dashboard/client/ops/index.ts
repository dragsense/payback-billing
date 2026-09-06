export { clientDashboardOpsCore } from "./core";

import { createOps } from "~/ops";
import { clientDashboardOpsCore } from "./core";

export const clientDashboardPageOps = createOps({
  id: "client-dashboard-page",
  scope: "page",
  ops: clientDashboardOpsCore,
});
