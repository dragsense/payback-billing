import { createOps, pickOps } from "~/ops";
import { productPickerOps } from "~/features/products/ops/bundles";
import { warehousePickerOps } from "~/features/warehouses/ops/bundles";
import { inventoryMovementOpsCore } from "./core";

// Both pages filter by product and warehouse, so both carry the two pickers.

export const stockLedgerPageOps = createOps({
  id: "stock-ledger-page",
  scope: "page",
  ops: [
    pickOps(inventoryMovementOpsCore, ["listStockLedger"]),
    productPickerOps(),
    warehousePickerOps(),
  ],
});

export const stockInHandPageOps = createOps({
  id: "stock-in-hand-page",
  scope: "page",
  ops: [
    pickOps(inventoryMovementOpsCore, ["listStockBalances"]),
    productPickerOps(),
    warehousePickerOps(),
  ],
});
