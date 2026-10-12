import { createOps } from "~/ops";
import { cashAccountOpsCore } from "./core";

export { cashAccountOpsCore } from "./core";
export { cashAccountPickerOps, CASH_ACCOUNT_OPTIONS_OP } from "./bundles";

export const cashAccountsListOps = createOps({
  id: "cash-accounts-list",
  scope: "page",
  ops: cashAccountOpsCore,
});
