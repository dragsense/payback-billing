import { createOps, pickOps } from "~/ops";
// Direct core import — the billings barrel builds page ops that pick client
// ops, so going through it here would couple the barrels. Only the two
// collection reads are needed, so there is no bundle to take.
import { billingsOpsCore } from "~/features/billings/ops/core";
import { staffOpsCore } from "./core";

export const staffDetailOps = createOps({
  id: "staff-detail",
  scope: "page",
  ops: [
    pickOps(staffOpsCore, ["getStaff"]),
    // What this staff member collected — owned by billings.
    pickOps(billingsOpsCore, [
      "getBillingsCollected",
      "listBillingsCollectedBy",
    ]),
  ],
});
