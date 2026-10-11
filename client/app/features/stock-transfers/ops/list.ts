import { createOps, pickOps } from "~/ops";
import { productPickerOps } from "~/features/products/ops/bundles";
import { warehousePickerOps } from "~/features/warehouses/ops/bundles";
import { stockTransferOpsCore } from "./core";

export const stockTransfersListOps = createOps({
  id: "stock-transfers-list",
  scope: "page",
  ops: [
    pickOps(stockTransferOpsCore, [
      "listStockTransfers",
      "getStockTransfer",
      "createStockTransfer",
      "updateStockTransfer",
      "completeStockTransfer",
      "dispatchStockTransfer",
      "receiveStockTransfer",
      "cancelStockTransfer",
      "deleteStockTransfer",
    ]),
    // The form's pickers: the two warehouses and what each line is.
    warehousePickerOps(),
    productPickerOps(),
  ],
});
