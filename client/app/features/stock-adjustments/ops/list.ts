import { createOps, pickOps } from "~/ops";
import { productPickerOps } from "~/features/products/ops/bundles";
import { warehousePickerOps } from "~/features/warehouses/ops/bundles";
import { stockAdjustmentOpsCore } from "./core";

export const stockAdjustmentsListOps = createOps({
  id: "stock-adjustments-list",
  scope: "page",
  ops: [
    pickOps(stockAdjustmentOpsCore, [
      "listStockAdjustments",
      "getStockAdjustment",
      "createStockAdjustment",
      "updateStockAdjustment",
      "postStockAdjustment",
      "approveStockAdjustment",
      "cancelStockAdjustment",
      "deleteStockAdjustment",
    ]),
    // The form's pickers: which warehouse, and what each line is.
    warehousePickerOps(),
    productPickerOps(),
  ],
});
