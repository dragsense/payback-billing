import type { z } from "zod";
import type {
  purchaseReturnItemSchema,
  purchaseReturnSchema,
} from "./schema";

export interface IPurchaseReturn extends z.infer<typeof purchaseReturnSchema> {}
export interface IPurchaseReturnItem
  extends z.infer<typeof purchaseReturnItemSchema> {}
