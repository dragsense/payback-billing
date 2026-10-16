import type { z } from "zod";
import type {
  clientLedgerQuerySchema,
  outstandingBillingsPageQuerySchema,
  outstandingBillingsQuerySchema,
  receivablesAgingQuerySchema,
} from "./schema";

export type TOutstandingBillingsQuery = z.infer<
  typeof outstandingBillingsQuerySchema
>;
export type TOutstandingBillingsPageQuery = z.infer<
  typeof outstandingBillingsPageQuerySchema
>;
export type TClientLedgerQuery = z.infer<typeof clientLedgerQuerySchema>;
export type TReceivablesAgingQuery = z.infer<typeof receivablesAgingQuerySchema>;
