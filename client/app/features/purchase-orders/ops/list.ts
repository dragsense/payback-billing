import { createOps, pickOps } from "~/ops";
import { productPickerOps } from "~/features/products/ops/bundles";
import { supplierPickerOps } from "~/features/suppliers/ops/bundles";
import { warehousePickerOps } from "~/features/warehouses/ops/bundles";
import { purchaseOrderOpsCore } from "./core";

export const purchaseOrdersListOps = createOps({
  id: "purchase-orders-list",
  scope: "page",
  ops: [
    pickOps(purchaseOrderOpsCore, [
      "listPurchaseOrders",
      "getPurchaseOrder",
      "createPurchaseOrder",
      "updatePurchaseOrder",
      "approvePurchaseOrder",
      "closePurchaseOrder",
      "cancelPurchaseOrder",
      "deletePurchaseOrder",
    ]),
    // The form's pickers: who it is ordered from, where it goes, what each line is.
    supplierPickerOps(),
    warehousePickerOps(),
    productPickerOps(),
  ],
});
