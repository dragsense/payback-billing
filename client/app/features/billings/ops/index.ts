export { billingsOpsCore } from "./core";
export { billingDetailOpsCore } from "./detail-core";
export { billingDetailOps } from "./detail";

import { createOps, pickOps } from "~/ops";
import { billingsOpsCore } from "./core";
import { billingDetailOpsCore } from "./detail-core";
import { clientOpsCore } from "~/features/client";

/**
 * List page store — the list's "Pay" quick action reuses the same
 * `payBilling` mutation (and modal) as the detail page, composed in via
 * `pickOps` rather than duplicated.
 */
export const billingsPageOps = createOps({
  id: "billings-page",
  scope: "page",
  ops: {
    ...pickOps(billingsOpsCore, [
      "listBillings",
      "createBilling",
      "importBillingsExcel",
      "listBillingBackups",
      "createBillingBackup",
      "deleteBillingBackup",
    ]),
    ...pickOps(billingDetailOpsCore, ["payBilling"]),
    // The import modal asks which client company profile the sheet matches.
    ...pickOps(clientOpsCore, ["listClientCompanyProfileOptions"]),
  },
});
