import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  adjustProductStockSchema,
  createProductSchema,
  productListQuerySchema,
  productSchema,
  updateProductSchema,
} from "./schema.js";

export interface IProduct extends z.infer<typeof productSchema> {}

export type TCreateProductData = z.input<typeof createProductSchema>;
export type TUpdateProductData = z.input<typeof updateProductSchema>;
export type TProductListQuery = z.infer<typeof productListQuerySchema>;
export type TAdjustProductStockData = z.input<typeof adjustProductStockSchema>;

export type TCreateProductResponse = IMessageResponse & {
  id: string;
};
