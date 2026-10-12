import { pickOps, type OpConfig } from "~/ops";
import { cashAccountOpsCore } from "./core";

/** The op a form reads its account choices from. */
export const CASH_ACCOUNT_OPTIONS_OP = "listCashAccountOptions";

/**
 * The cash and bank accounts for another module's form — where a receipt went
 * or a payment came from. Any page whose form names an account lists this.
 */
export const cashAccountPickerOps = (): Record<string, OpConfig> =>
  pickOps(cashAccountOpsCore, [CASH_ACCOUNT_OPTIONS_OP]);
