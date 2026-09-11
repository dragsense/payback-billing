import { createOps, pickOps } from "~/ops";
import { permissionOpsCore } from "~/features/permissions";
import { roleOpsCore } from "~/features/roles";
import { staffOpsCore } from "./core";

export const staffListOps = createOps({
  id: "staff-list",
  scope: "page",
  ops: {
    ...pickOps(staffOpsCore, [
      "listStaff",
      "createStaff",
      "updateStaff",
      "deleteStaff",
      "restoreStaff",
    ]),
    // Roles / permissions dropdowns in the staff form.
    ...pickOps(roleOpsCore, ["listRoleOptions"]),
    ...pickOps(permissionOpsCore, ["listPermissionOptions"]),
  },
});
