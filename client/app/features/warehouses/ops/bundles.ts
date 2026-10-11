import { pickOps, type OpConfig } from "~/ops";
import { warehouseOpsCore } from "./core";

/** The op a form reads its warehouse (and rack) choices from. */
export const WAREHOUSE_OPTIONS_OP = "listWarehouseOptions";

/**
 * The warehouse choices for another module's form — a product's default
 * warehouse, the warehouse of a stock document. Any page whose form picks a
 * warehouse lists this bundle.
 */
export const warehousePickerOps = (): Record<string, OpConfig> =>
  pickOps(warehouseOpsCore, [WAREHOUSE_OPTIONS_OP]);
