import { createOps, pickOps } from "~/ops";
import { productPickerOps } from "~/features/products/ops/bundles";
import { supplierPickerOps } from "~/features/suppliers/ops/bundles";
import { purchaseOpsCore } from "./core";

/** The input tax register page: its list, the marking op and a supplier filter. */
export const inputTaxRegisterOps = createOps({
  id: "input-tax-register",
  scope: "page",
  ops: [
    pickOps(purchaseOpsCore, ["listInputTaxRecords", "updateInputTaxRecord"]),
    supplierPickerOps(),
  ],
});

export const purchasesListOps = createOps({
  id: "purchases-list",
  scope: "page",
  ops: [
    pickOps(purchaseOpsCore, [
      "listPurchases",
      "getPurchase",
      "createPurchase",
      "updatePurchase",
      "postPurchase",
      "cancelPurchase",
      "deletePurchase",
    ]),
    // The form's pickers: who billed, what each line is.
    supplierPickerOps(),
    productPickerOps(),
  ],
});
