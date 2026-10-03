import { createOps, pickOps } from "~/ops";
import { businessOpsCore } from "./core";
import { businessCreateOps } from "./bundles";

export const businessesListOps = createOps({
  id: "businesses-list",
  scope: "page",
  ops: [
    pickOps(businessOpsCore, [
      "listBusinesses",
      "deleteBusiness",
      "restoreBusiness",
      "impersonateBusiness",
    ]),
    // The create form, with the owner block and address pickers it mounts.
    businessCreateOps(),
  ],
});
