export { clientDashboardOpsCore } from "./core";

import { createOps } from "~/ops";
// Direct bundle import, as the client detail page does.
import { clientSubscriptionSectionOps } from "~/features/client-subscription/ops/bundles";
import { clientDashboardOpsCore } from "./core";

export const clientDashboardPageOps = createOps({
  id: "client-dashboard-page",
  scope: "page",
  ops: {
    ...clientDashboardOpsCore,
    // The "all plans" panel is client-subscription's own card; it brings its
    // list, history, suspend and cancel ops. Every op is permission gated: a
    // client holds read and update on their own plans, so they can view,
    // suspend and cancel — but not assign, which needs create.
    ...clientSubscriptionSectionOps(),
  },
});
