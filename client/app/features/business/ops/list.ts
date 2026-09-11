import { createOps, pickOps } from "~/ops";
import { authOpsCore } from "~/features/auth";
import { businessOpsCore } from "./core";

export const businessesListOps = createOps({
  id: "businesses-list",
  scope: "page",
  ops: {
    ...pickOps(businessOpsCore, ["listBusinesses", "createBusiness", "deleteBusiness", "restoreBusiness"]),
    ...pickOps(authOpsCore, ["impersonateBusiness"]),
  },
});
