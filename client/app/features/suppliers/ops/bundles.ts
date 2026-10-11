import { pickOps, type OpConfig } from "~/ops";
import { supplierOpsCore } from "./core";

/** The op a form reads its supplier choices from. */
export const SUPPLIER_OPTIONS_OP = "listSupplierOptions";

/**
 * The supplier choices for another module's form — the supplier of a goods
 * receipt or a purchase invoice. Any page whose form picks a supplier lists
 * this bundle.
 */
export const supplierPickerOps = (): Record<string, OpConfig> =>
  pickOps(supplierOpsCore, [SUPPLIER_OPTIONS_OP]);
