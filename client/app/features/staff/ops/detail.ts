import { createOps, pickOps } from "~/ops";
import { billingsOpsCore } from "~/features/billings/ops/core";
import { clientReceiptOpsCore } from "~/features/client-receipts/ops/core";
import { permissionOpsCore } from "~/features/permissions";
import { roleOpsCore } from "~/features/roles";
import { userEditOps } from "~/features/user/ops/bundles";
import { userOpsCore } from "~/features/user/ops/core";
import { staffOpsCore } from "./core";

export const staffDetailOps = createOps({
  id: "staff-detail",
  scope: "page",
  ops: [
    pickOps(staffOpsCore, [
      "getStaff",
      "updateStaff",
      "updateStaffPortal",
      // Pay: record and correct payments, and the monthly slip.
      "addStaffPayment",
      "updateStaffPayment",
      "getStaffSlip",
    ]),
    // Roles / permissions dropdowns in the staff form, as on the list page.
    pickOps(roleOpsCore, ["listRoleOptions"]),
    pickOps(permissionOpsCore, ["listPermissionOptions"]),
    // The login behind this staff member: shown, opened and edited the same
    // way the client and business detail pages do it.
    pickOps(userOpsCore, ["getUser"]),
    userEditOps(),
    // Collected totals and the receipts attributed to this staff member.
    pickOps(billingsOpsCore, [
      "getBillingsCollected",
    ]),
    pickOps(clientReceiptOpsCore, ["listClientReceiptsCollectedBy"]),
  ],
});
