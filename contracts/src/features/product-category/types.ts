import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import type { IProductCategory } from "./interface";
import type {
  createProductCategorySchema,
  productCategoryListQuerySchema,
  updateProductCategorySchema,
} from "./schema";

export type TCreateProductCategoryData = z.infer<
  typeof createProductCategorySchema
>;
export type TUpdateProductCategoryData = z.infer<
  typeof updateProductCategorySchema
>;
export type TProductCategoryListQuery = z.infer<
  typeof productCategoryListQuerySchema
>;
/** The saved category comes back, so a picker can select what it just added. */
export type TSaveProductCategoryResponse = IMessageResponse & IProductCategory;
