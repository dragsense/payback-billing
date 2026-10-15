import { createOps, pickOps } from "~/ops";
import { filesOpsCore } from "~/features/files/ops/core";
import {
  clientPickerOps,
  outstandingBillingsOps,
} from "~/features/sales-documents/ops/bundles";
import { cashAccountPickerOps } from "~/features/cash-accounts/ops/bundles";
import { clientReceiptOpsCore } from "./core";

export const clientReceiptsListOps = createOps({
  id: "client-receipts-list",
  scope: "page",
  ops: [
    clientReceiptOpsCore,
    pickOps(filesOpsCore, ["uploadFile"]),
    // The form's pickers: who paid, and which of their invoices it settles.
    clientPickerOps(),
    outstandingBillingsOps(),
    // Where the money went.
    cashAccountPickerOps(),
  ],
});
