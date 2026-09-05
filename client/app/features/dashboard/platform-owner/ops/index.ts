export { platformOwnerDashboardOpsCore } from "./core";

import { createOps } from "~/ops";
import { platformOwnerDashboardOpsCore } from "./core";

export const platformOwnerDashboardPageOps = createOps({
  id: "platform-owner-dashboard-page",
  scope: "page",
  ops: platformOwnerDashboardOpsCore,
});
