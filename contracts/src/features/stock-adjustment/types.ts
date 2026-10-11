import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import {
  cancelStockAdjustmentSchema,
  createStockAdjustmentSchema,
  stockAdjustmentItemInputSchema,
  stockAdjustmentListQuerySchema,
  updateStockAdjustmentSchema,
} from "./schema";

export type TCreateStockAdjustmentData = z.infer<
  typeof createStockAdjustmentSchema
>;
export type TUpdateStockAdjustmentData = z.infer<
  typeof updateStockAdjustmentSchema
>;
export type TStockAdjustmentItemInput = z.infer<
  typeof stockAdjustmentItemInputSchema
>;
export type TCancelStockAdjustmentData = z.infer<
  typeof cancelStockAdjustmentSchema
>;
export type TStockAdjustmentListQuery = z.infer<
  typeof stockAdjustmentListQuerySchema
>;

export type TCreateStockAdjustmentResponse = IMessageResponse & {
  id: string;
};

/** Posting either changes stock, or leaves the adjustment waiting for approval. */
export type TPostStockAdjustmentResponse = IMessageResponse & {
  awaitingApproval: boolean;
};
