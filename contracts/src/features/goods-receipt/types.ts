import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import {
  cancelGoodsReceiptSchema,
  createGoodsReceiptSchema,
  goodsReceiptItemInputSchema,
  goodsReceiptListQuerySchema,
  pendingGoodsReceiptItemsQuerySchema,
  updateGoodsReceiptSchema,
} from "./schema";

export type TCreateGoodsReceiptData = z.infer<typeof createGoodsReceiptSchema>;
export type TUpdateGoodsReceiptData = z.infer<typeof updateGoodsReceiptSchema>;
export type TGoodsReceiptItemInput = z.infer<typeof goodsReceiptItemInputSchema>;
export type TCancelGoodsReceiptData = z.infer<typeof cancelGoodsReceiptSchema>;
export type TGoodsReceiptListQuery = z.infer<typeof goodsReceiptListQuerySchema>;
export type TPendingGoodsReceiptItemsQuery = z.infer<
  typeof pendingGoodsReceiptItemsQuerySchema
>;

export type TCreateGoodsReceiptResponse = IMessageResponse & {
  id: string;
};
