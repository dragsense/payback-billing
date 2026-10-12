import { createOps } from "~/ops";
import { receivableOpsCore } from "./core";

export const receivablesPageOps = createOps({
  id: "receivables-page",
  scope: "page",
  ops: receivableOpsCore,
});
