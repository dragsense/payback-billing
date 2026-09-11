export { ownerDashboardOpsCore } from "./core";

import { authOpsCore } from "~/features/auth";
import { createOps, pickOps } from "~/ops";
import { ownerDashboardOpsCore } from "./core";

export const ownerDashboardPageOps = createOps({
  id: "owner-dashboard-page",
  scope: "page",
  ops: {
    ...ownerDashboardOpsCore,
    // "Open my business" — owned by auth.
    ...pickOps(authOpsCore, ["impersonateMyBusiness"]),
  },
});
