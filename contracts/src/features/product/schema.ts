import { z } from "zod";
import { listQuerySchema } from "../../common/schema.js";

/** New for payback-billing — inventory catalog item. */
export const productSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(255),
  sku: z.string().max(100).nullable(),
  description: z.string().nullable(),
  unit: z.string().max(50).nullable(),
  costPrice: z.number(),
  unitPrice: z.number(),
  quantityOnHand: z.number(),
  reorderLevel: z.number().nullable(),
  isActive: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createProductSchema = z.object({
  name: z.string().min(1).max(255),
  sku: z.string().max(100).nullable().optional(),
  description: z.string().max(5000).nullable().optional(),
  unit: z.string().max(50).nullable().optional(),
  costPrice: z.coerce.number().min(0).optional().default(0),
  unitPrice: z.coerce.number().min(0).optional().default(0),
  reorderLevel: z.coerce.number().min(0).nullable().optional(),
  isActive: z.boolean().optional().default(true),
});

export const updateProductSchema = createProductSchema.partial();

export const productListQuerySchema = listQuerySchema.extend({
  isActive: z.coerce.boolean().optional(),
  lowStock: z.coerce.boolean().optional(),
});

/** Manual stock correction — recorded as an ADJUSTMENT movement. */
export const adjustProductStockSchema = z.object({
  quantity: z.coerce.number(),
  notes: z.string().max(2000).nullable().optional(),
});
