import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import {
  addStockCountItemSchema,
  cancelStockCountSchema,
  createStockCountSchema,
  stockCountListQuerySchema,
  updateStockCountSchema,
} from "./schema";

export type TCreateStockCountData = z.infer<typeof createStockCountSchema>;
export type TUpdateStockCountData = z.infer<typeof updateStockCountSchema>;
export type TAddStockCountItemData = z.infer<typeof addStockCountItemSchema>;
export type TCancelStockCountData = z.infer<typeof cancelStockCountSchema>;
export type TStockCountListQuery = z.infer<typeof stockCountListQuerySchema>;

export type TCreateStockCountResponse = IMessageResponse & {
  id: string;
};

/** Posting says whether it raised an adjustment, and whether that still needs approval. */
export type TPostStockCountResponse = IMessageResponse & {
  stockAdjustmentId: string | null;
  awaitingApproval: boolean;
};
