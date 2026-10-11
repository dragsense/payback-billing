import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import {
  applyPurchaseReturnCreditSchema,
  cancelPurchaseReturnSchema,
  createPurchaseReturnSchema,
  purchaseReturnItemInputSchema,
  purchaseReturnListQuerySchema,
  updatePurchaseReturnSchema,
} from "./schema";

export type TCreatePurchaseReturnData = z.infer<
  typeof createPurchaseReturnSchema
>;
export type TUpdatePurchaseReturnData = z.infer<
  typeof updatePurchaseReturnSchema
>;
export type TPurchaseReturnItemInput = z.infer<
  typeof purchaseReturnItemInputSchema
>;
export type TApplyPurchaseReturnCreditData = z.infer<
  typeof applyPurchaseReturnCreditSchema
>;
export type TCancelPurchaseReturnData = z.infer<
  typeof cancelPurchaseReturnSchema
>;
export type TPurchaseReturnListQuery = z.infer<
  typeof purchaseReturnListQuerySchema
>;

export type TCreatePurchaseReturnResponse = IMessageResponse & {
  id: string;
};
