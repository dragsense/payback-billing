import type { z } from "zod";
import type {
  clientReceiptAllocationSchema,
  clientReceiptSchema,
} from "./schema";

export interface IClientReceipt extends z.infer<typeof clientReceiptSchema> {}
export interface IClientReceiptAllocation
  extends z.infer<typeof clientReceiptAllocationSchema> {}
