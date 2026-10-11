import type { z } from "zod";
import type {
  outstandingPurchasesQuerySchema,
  payablesAgingQuerySchema,
  supplierLedgerQuerySchema,
} from "./schema";

export type TOutstandingPurchasesQuery = z.infer<
  typeof outstandingPurchasesQuerySchema
>;
export type TSupplierLedgerQuery = z.infer<typeof supplierLedgerQuerySchema>;
export type TPayablesAgingQuery = z.infer<typeof payablesAgingQuerySchema>;
