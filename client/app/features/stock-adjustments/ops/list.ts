import { createOps, pickOps } from "~/ops";
import { productPickerOps } from "~/features/products/ops/bundles";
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
      "cancelStockAdjustment",
      "deleteStockAdjustment",
    ]),
    // The form's picker: what each line is.
    productPickerOps(),
  ],
});
