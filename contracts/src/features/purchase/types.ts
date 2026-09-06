import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  createPurchaseItemSchema,
  createPurchaseSchema,
  purchaseItemSchema,
  purchaseListQuerySchema,
  purchaseSchema,
} from "./schema.js";

export interface IPurchase extends z.infer<typeof purchaseSchema> {}
export interface IPurchaseItem extends z.infer<typeof purchaseItemSchema> {}

export type TCreatePurchaseData = z.input<typeof createPurchaseSchema>;
export type TCreatePurchaseItemData = z.input<typeof createPurchaseItemSchema>;
export type TPurchaseListQuery = z.infer<typeof purchaseListQuerySchema>;

export type TCreatePurchaseResponse = IMessageResponse & {
  id: string;
};
