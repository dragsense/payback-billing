import { createOps } from "~/ops";
import { businessOpsCore } from "./core";

export const businessesListOps = createOps({
  id: "businesses-list",
  scope: "page",
  ops: businessOpsCore,
});
