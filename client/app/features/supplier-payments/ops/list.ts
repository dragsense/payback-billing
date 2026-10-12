import { createOps } from "~/ops";
import { outstandingPurchasesOps } from "~/features/purchases/ops/bundles";
import { supplierPickerOps } from "~/features/suppliers/ops/bundles";
import { cashAccountPickerOps } from "~/features/cash-accounts/ops/bundles";
import { supplierPaymentOpsCore } from "./core";

export const supplierPaymentsListOps = createOps({
  id: "supplier-payments-list",
  scope: "page",
  ops: [
    supplierPaymentOpsCore,
    // The form's pickers: who is paid, and which of their invoices it settles.
    supplierPickerOps(),
    outstandingPurchasesOps(),
    // Where the money came from.
    cashAccountPickerOps(),
  ],
});
