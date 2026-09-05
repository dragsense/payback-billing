export { schedulesOpsCore } from "./core";

import { createOps } from "~/ops";
import { schedulesOpsCore } from "./core";

export const schedulesPageOps = createOps({
  id: "schedules-page",
  scope: "page",
  ops: schedulesOpsCore,
});
