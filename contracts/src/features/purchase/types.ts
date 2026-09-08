import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  createPurchaseItemSchema,
  createPurchaseSchema,
  purchaseListQuerySchema,
} from "./schema.js";

export type TCreatePurchaseData = z.input<typeof createPurchaseSchema>;
export type TCreatePurchaseItemData = z.input<typeof createPurchaseItemSchema>;
export type TPurchaseListQuery = z.infer<typeof purchaseListQuerySchema>;

export type TCreatePurchaseResponse = IMessageResponse & {
  id: string;
};
