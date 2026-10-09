export { businessPermissionOpsCore } from "./core";

import { createOps } from "~/ops";
import { businessPermissionOpsCore } from "./core";

export const businessPermissionsPageOps = createOps({
  id: "business-permissions-page",
  scope: "page",
  ops: businessPermissionOpsCore,
});
