import { createOps } from "~/ops";
import { staffOpsCore } from "./core";

export const staffListOps = createOps({
  id: "staff-list",
  scope: "page",
  ops: staffOpsCore,
});
