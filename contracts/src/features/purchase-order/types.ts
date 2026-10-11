import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import {
  cancelPurchaseOrderSchema,
  createPurchaseOrderSchema,
  pendingPurchaseOrderItemsQuerySchema,
  purchaseOrderItemInputSchema,
  purchaseOrderListQuerySchema,
  updatePurchaseOrderSchema,
} from "./schema";

export type TCreatePurchaseOrderData = z.infer<typeof createPurchaseOrderSchema>;
export type TUpdatePurchaseOrderData = z.infer<typeof updatePurchaseOrderSchema>;
export type TPurchaseOrderItemInput = z.infer<
  typeof purchaseOrderItemInputSchema
>;
export type TCancelPurchaseOrderData = z.infer<typeof cancelPurchaseOrderSchema>;
export type TPurchaseOrderListQuery = z.infer<
  typeof purchaseOrderListQuerySchema
>;
export type TPendingPurchaseOrderItemsQuery = z.infer<
  typeof pendingPurchaseOrderItemsQuerySchema
>;

export type TCreatePurchaseOrderResponse = IMessageResponse & {
  id: string;
};
