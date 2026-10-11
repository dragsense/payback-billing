import { pickOps, type OpConfig } from "~/ops";
import { productOpsCore } from "./core";

/** The op a form reads its product choices from. */
export const PRODUCT_OPTIONS_OP = "listProductOptions";

/**
 * The product choices for another module's form — the lines of a stock
 * document, the products a supplier sells. Any page whose form picks a
 * product lists this bundle.
 */
export const productPickerOps = (): Record<string, OpConfig> =>
  pickOps(productOpsCore, [PRODUCT_OPTIONS_OP]);
