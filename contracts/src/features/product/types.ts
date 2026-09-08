import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  adjustProductStockSchema,
  createProductSchema,
  productListQuerySchema,
  updateProductSchema,
} from "./schema.js";

export type TCreateProductData = z.infer<typeof createProductSchema>;
export type TUpdateProductData = z.infer<typeof updateProductSchema>;
export type TProductListQuery = z.infer<typeof productListQuerySchema>;
export type TAdjustProductStockData = z.infer<typeof adjustProductStockSchema>;

export type TCreateProductResponse = IMessageResponse & {
  id: string;
};
