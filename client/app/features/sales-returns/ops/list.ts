import { createOps } from "~/ops";
import {
  clientPickerOps,
  outstandingBillingsOps,
} from "~/features/sales-documents/ops/bundles";
import { cashAccountPickerOps } from "~/features/cash-accounts";
import { salesReturnOpsCore } from "./core";

export const salesReturnsListOps = createOps({
  id: "sales-returns-list",
  scope: "page",
  ops: [
    salesReturnOpsCore,
    // Who returned, and the unpaid invoices a credit can be set against.
    clientPickerOps(),
    outstandingBillingsOps(),
    // The account a refunded credit is paid out of.
    cashAccountPickerOps(),
  ],
});
