import { createOps } from "~/ops";
import { payableOpsCore } from "./core";

export const payablesPageOps = createOps({
  id: "payables-page",
  scope: "page",
  ops: payableOpsCore,
});
