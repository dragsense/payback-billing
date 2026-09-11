import { createOps, pickOps } from "~/ops";
import { clientOpsCore } from "~/features/client";
import { filesOpsCore } from "~/features/files";
import { lookupsOpsCore } from "~/features/lookups";
import { billingsOpsCore } from "./core";

/**
 * Billings list page. Row quick actions (pay, email, send to tax authority)
 * reuse the same ops and modals as the detail page; recipients, tax-select
 * values and company-profile options come from the modules that own them.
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
      "payBilling",
      "sendBillingEmail",
      "getBillingIntegrations",
      "sendBillingIntegration",
      "restoreBilling",
    ]),
    // Create form: recipient picker + tax selects.
    ...pickOps(clientOpsCore, ["listClients", "listClientCompanyProfileOptions"]),
    ...pickOps(lookupsOpsCore, ["getTaxLookups"]),
    // Pay modal: payment proof images.
    ...pickOps(filesOpsCore, ["uploadFile"]),
  },
});
