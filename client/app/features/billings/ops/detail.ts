import { createOps, pickOps } from "~/ops";
import { clientOpsCore } from "~/features/client";
import { filesOpsCore } from "~/features/files";
import { lookupsOpsCore } from "~/features/lookups";
import { billingsOpsCore } from "./core";

export const billingDetailOps = createOps({
  id: "billing-detail",
  scope: "page",
  ops: {
    ...pickOps(billingsOpsCore, [
      "getBilling",
      "getBillingHistory",
      "updateBilling",
      "updateBillingNotes",
      "payBilling",
      "cancelBilling",
      "refundBilling",
      "markBillingFailed",
      "restoreBilling",
      "duplicateBilling",
      "sendBillingEmail",
      "getBillingIntegrations",
      "sendBillingIntegration",
      "deleteBilling",
    ]),
    // The shared billing form reads these (only the create path fetches them).
    ...pickOps(clientOpsCore, ["listClients", "listClientCompanyProfileOptions"]),
    ...pickOps(lookupsOpsCore, ["getTaxLookups"]),
    // Pay modal: payment proof images.
    ...pickOps(filesOpsCore, ["uploadFile"]),
  },
});
