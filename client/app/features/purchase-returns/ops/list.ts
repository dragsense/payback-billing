import { createOps, pickOps } from "~/ops";
import { productPickerOps } from "~/features/products/ops/bundles";
import { outstandingPurchasesOps } from "~/features/purchases/ops/bundles";
import { supplierPickerOps } from "~/features/suppliers/ops/bundles";
import { warehousePickerOps } from "~/features/warehouses/ops/bundles";
import { purchaseReturnOpsCore } from "./core";

export const purchaseReturnsListOps = createOps({
  id: "purchase-returns-list",
  scope: "page",
  ops: [
    pickOps(purchaseReturnOpsCore, [
      "listPurchaseReturns",
      "getPurchaseReturn",
      "createPurchaseReturn",
      "updatePurchaseReturn",
      "postPurchaseReturn",
      "applyPurchaseReturnCredit",
      "cancelPurchaseReturn",
      "deletePurchaseReturn",
    ]),
    // The form's pickers: who it goes back to, where from, what each line is —
    // and the supplier's unpaid invoices the credit can come off.
    supplierPickerOps(),
    warehousePickerOps(),
    productPickerOps(),
    outstandingPurchasesOps(),
  ],
});
