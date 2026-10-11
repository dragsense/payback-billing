import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import {
  cancelStockTransferSchema,
  createStockTransferSchema,
  dispatchStockTransferSchema,
  stockTransferItemInputSchema,
  stockTransferListQuerySchema,
  updateStockTransferSchema,
} from "./schema";

export type TCreateStockTransferData = z.infer<typeof createStockTransferSchema>;
export type TUpdateStockTransferData = z.infer<typeof updateStockTransferSchema>;
export type TStockTransferItemInput = z.infer<
  typeof stockTransferItemInputSchema
>;
export type TDispatchStockTransferData = z.infer<
  typeof dispatchStockTransferSchema
>;
export type TCancelStockTransferData = z.infer<typeof cancelStockTransferSchema>;
export type TStockTransferListQuery = z.infer<
  typeof stockTransferListQuerySchema
>;

export type TCreateStockTransferResponse = IMessageResponse & {
  id: string;
};
