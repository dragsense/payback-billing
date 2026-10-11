import type { z } from "zod";
import type {
  pendingPurchaseOrderItemSchema,
  purchaseOrderItemSchema,
  purchaseOrderSchema,
} from "./schema";

export interface IPurchaseOrder extends z.infer<typeof purchaseOrderSchema> {}
export interface IPurchaseOrderItem
  extends z.infer<typeof purchaseOrderItemSchema> {}
export interface IPendingPurchaseOrderItem
  extends z.infer<typeof pendingPurchaseOrderItemSchema> {}
