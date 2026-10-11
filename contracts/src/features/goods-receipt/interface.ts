import type { z } from "zod";
import type {
  goodsReceiptItemSchema,
  goodsReceiptSchema,
  pendingGoodsReceiptItemSchema,
} from "./schema";

export interface IGoodsReceipt extends z.infer<typeof goodsReceiptSchema> {}
export interface IGoodsReceiptItem
  extends z.infer<typeof goodsReceiptItemSchema> {}
export interface IPendingGoodsReceiptItem
  extends z.infer<typeof pendingGoodsReceiptItemSchema> {}
