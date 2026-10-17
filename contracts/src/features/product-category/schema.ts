import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema";
import { field } from "../../lib/field-meta";

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

/** A category products refer to through the product-category relation. */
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
