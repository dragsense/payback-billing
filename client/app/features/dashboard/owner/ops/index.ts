export { ownerDashboardOpsCore } from "./core";

// Direct core import — the business barrel pulls in its whole detail page.
import { businessOpsCore } from "~/features/business/ops/core";
import { createOps, pickOps } from "~/ops";
import { ownerDashboardOpsCore } from "./core";

export const ownerDashboardPageOps = createOps({
  id: "owner-dashboard-page",
  scope: "page",
  ops: [
    ownerDashboardOpsCore,
    // "Open" on each of the owner's businesses — owned by business.
    pickOps(businessOpsCore, ["impersonateBusiness"]),
  ],
});
