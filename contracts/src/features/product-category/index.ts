import { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import { querySchema, timestampSchema } from "../../common/schema";
import { field } from "../../lib/field-meta";

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

/**
 * A category products are filed under. A product carries its category's
 * *name* (`products.category`), so reports and imports read it as plain text;
 * renaming a category renames it on its products too.
 */
export const productCategorySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const createProductCategorySchema = z.object({
  name: field(z.string().trim().min(1).max(100), {
    type: "text",
    label: "Name",
    required: true,
    order: 1,
  }),
  description: field(
    z.preprocess(
      emptyToNull,
      z.string().trim().max(1000).nullable().optional().default(null),
    ),
    { type: "text", label: "Description", order: 2 },
  ),
});

export const updateProductCategorySchema =
  createProductCategorySchema.partial();

export const productCategoryListQuerySchema = querySchema.extend({
  search: z.string().optional(),
});

export interface IProductCategory
  extends z.infer<typeof productCategorySchema> {}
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
