export { activityLogsOpsCore } from "./core";

import { createOps } from "~/ops";
import { activityLogsOpsCore } from "./core";

export const activityLogsPageOps = createOps({
  id: "activity-logs-page",
  scope: "page",
  ops: activityLogsOpsCore,
});
