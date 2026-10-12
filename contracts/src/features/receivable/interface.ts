import type { z } from "zod";
import type {
  clientLedgerEntrySchema,
  clientLedgerSchema,
  outstandingBillingSchema,
  receivablesAgingRowSchema,
  receivablesAgingSchema,
} from "./schema";

export interface IOutstandingBilling
  extends z.infer<typeof outstandingBillingSchema> {}
export interface IClientLedgerEntry
  extends z.infer<typeof clientLedgerEntrySchema> {}
export interface IClientLedger extends z.infer<typeof clientLedgerSchema> {}
export interface IReceivablesAgingRow
  extends z.infer<typeof receivablesAgingRowSchema> {}
export interface IReceivablesAging
  extends z.infer<typeof receivablesAgingSchema> {}
