import type { z } from "zod";
import type {
  clientLedgerQuerySchema,
  outstandingBillingsQuerySchema,
  receivablesAgingQuerySchema,
} from "./schema";

export type TOutstandingBillingsQuery = z.infer<
  typeof outstandingBillingsQuerySchema
>;
export type TClientLedgerQuery = z.infer<typeof clientLedgerQuerySchema>;
export type TReceivablesAgingQuery = z.infer<typeof receivablesAgingQuerySchema>;
