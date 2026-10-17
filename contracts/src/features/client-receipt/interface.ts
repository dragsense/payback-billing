import type { z } from "zod";
import type {
  clientReceiptAllocationSchema,
  clientReceiptCollectedSummarySchema,
  clientReceiptRefundSchema,
  clientReceiptSchema,
} from "./schema";

export interface IClientReceipt extends z.infer<typeof clientReceiptSchema> {}
export interface IClientReceiptAllocation
  extends z.infer<typeof clientReceiptAllocationSchema> {}
export interface IClientReceiptRefund
  extends z.infer<typeof clientReceiptRefundSchema> {}
export interface IClientReceiptCollectedSummary
  extends z.infer<typeof clientReceiptCollectedSummarySchema> {}
