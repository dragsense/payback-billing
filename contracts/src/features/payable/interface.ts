import type { z } from "zod";
import type {
  outstandingPurchaseSchema,
  payablesAgingRowSchema,
  payablesAgingSchema,
  supplierLedgerEntrySchema,
  supplierLedgerSchema,
} from "./schema";

export interface IOutstandingPurchase
  extends z.infer<typeof outstandingPurchaseSchema> {}
export interface ISupplierLedgerEntry
  extends z.infer<typeof supplierLedgerEntrySchema> {}
export interface ISupplierLedger extends z.infer<typeof supplierLedgerSchema> {}
export interface IPayablesAgingRow
  extends z.infer<typeof payablesAgingRowSchema> {}
export interface IPayablesAging extends z.infer<typeof payablesAgingSchema> {}
