import { createOps } from "~/ops";
import { productPickerOps } from "~/features/products/ops/bundles";
import { warehousePickerOps } from "~/features/warehouses/ops/bundles";
import { openingStockOpsCore } from "./core";

export const openingStocksListOps = createOps({
  id: "opening-stocks-list",
  scope: "page",
  ops: [
    openingStockOpsCore,
    // The form's pickers: the warehouse of the document, the product of a line.
    warehousePickerOps(),
    productPickerOps(),
  ],
});
