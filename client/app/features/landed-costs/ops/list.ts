import { createOps } from "~/ops";
import { landedCostOpsCore } from "./core";

export const landedCostsListOps = createOps({
  id: "landed-costs-list",
  scope: "page",
  ops: landedCostOpsCore,
});
