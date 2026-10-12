import { createOps, pickOps } from "~/ops";
import { productPickerOps } from "~/features/products/ops/bundles";
import { inventoryMovementOpsCore } from "./core";

// Both pages filter by product, so both carry the picker.

export const stockLedgerPageOps = createOps({
  id: "stock-ledger-page",
  scope: "page",
  ops: [
    pickOps(inventoryMovementOpsCore, ["listStockLedger"]),
    productPickerOps(),
  ],
});

export const stockInHandPageOps = createOps({
  id: "stock-in-hand-page",
  scope: "page",
  ops: [
    pickOps(inventoryMovementOpsCore, ["listStockBalances"]),
    productPickerOps(),
  ],
});
