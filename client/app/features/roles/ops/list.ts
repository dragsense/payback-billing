import { createOps, pickOps } from "~/ops";
import { permissionOpsCore } from "~/features/permissions";
import { roleOpsCore } from "./core";

export const rolesListOps = createOps({
  id: "roles-list",
  scope: "page",
  ops: {
    ...pickOps(roleOpsCore, ["listRoles", "createRole", "updateRole", "deleteRole"]),
    // Permissions dropdown in the role form.
    ...pickOps(permissionOpsCore, ["listPermissionOptions"]),
  },
});
