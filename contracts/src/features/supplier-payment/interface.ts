import type { z } from "zod";
import type {
  supplierPaymentAllocationSchema,
  supplierPaymentSchema,
} from "./schema";

export interface ISupplierPayment extends z.infer<typeof supplierPaymentSchema> {}
export interface ISupplierPaymentAllocation
  extends z.infer<typeof supplierPaymentAllocationSchema> {}
