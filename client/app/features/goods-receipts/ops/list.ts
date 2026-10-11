import { createOps, pickOps } from "~/ops";
import { productPickerOps } from "~/features/products/ops/bundles";
import { pendingOrderItemsOps } from "~/features/purchase-orders/ops/bundles";
import { supplierPickerOps } from "~/features/suppliers/ops/bundles";
import { warehousePickerOps } from "~/features/warehouses/ops/bundles";
import { goodsReceiptOpsCore } from "./core";

export const goodsReceiptsListOps = createOps({
  id: "goods-receipts-list",
  scope: "page",
  ops: [
    pickOps(goodsReceiptOpsCore, [
      "listGoodsReceipts",
      "getGoodsReceipt",
      "createGoodsReceipt",
      "updateGoodsReceipt",
      "postGoodsReceipt",
      "cancelGoodsReceipt",
      "deleteGoodsReceipt",
    ]),
    // The form's pickers: who delivered, where it goes, what each line is.
    supplierPickerOps(),
    warehousePickerOps(),
    productPickerOps(),
    // The supplier's open order lines a receipt can be raised against.
    pendingOrderItemsOps(),
  ],
});
