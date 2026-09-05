import { createOps } from "~/ops";
import { lookupsOpsCore } from "./core";

export const lookupsPageOps = createOps({
  id: "lookups-page",
  scope: "page",
  ops: lookupsOpsCore,
});
