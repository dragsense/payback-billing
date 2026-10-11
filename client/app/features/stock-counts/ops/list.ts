import { createOps, pickOps } from "~/ops";
import { productPickerOps } from "~/features/products/ops/bundles";
import { warehousePickerOps } from "~/features/warehouses/ops/bundles";
import { stockCountOpsCore } from "./core";

export const stockCountsListOps = createOps({
  id: "stock-counts-list",
  scope: "page",
  ops: [
    pickOps(stockCountOpsCore, [
      "listStockCounts",
      "getStockCount",
      "createStockCount",
      "updateStockCount",
      "addStockCountItem",
      "postStockCount",
      "cancelStockCount",
      "deleteStockCount",
    ]),
    // Which warehouse to count, and products found that were not on the sheet.
    warehousePickerOps(),
    productPickerOps(),
  ],
});
