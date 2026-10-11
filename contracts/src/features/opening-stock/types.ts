import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import {
  cancelOpeningStockSchema,
  createOpeningStockSchema,
  openingStockItemInputSchema,
  openingStockListQuerySchema,
  updateOpeningStockSchema,
} from "./schema";

export type TCreateOpeningStockData = z.infer<typeof createOpeningStockSchema>;
export type TUpdateOpeningStockData = z.infer<typeof updateOpeningStockSchema>;
export type TOpeningStockItemInput = z.infer<
  typeof openingStockItemInputSchema
>;
export type TCancelOpeningStockData = z.infer<typeof cancelOpeningStockSchema>;
export type TOpeningStockListQuery = z.infer<
  typeof openingStockListQuerySchema
>;

export type TCreateOpeningStockResponse = IMessageResponse & {
  id: string;
};
