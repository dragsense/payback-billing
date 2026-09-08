import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema.js";
import { productSchema } from "../product/schema.js";
import { EPurchaseStatus } from "./enum.js";

export const purchaseItemSchema = z.object({
  id: z.string().uuid(),
  purchaseId: z.string().uuid(),
  productId: z.string().uuid(),
  quantity: z.number(),
  unitCost: z.number(),
  totalCost: z.number(),
  product: productSchema.nullish(),
});

export const createPurchaseItemSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.coerce.number().positive(),
  unitCost: z.coerce.number().min(0),
});

export const purchaseSchema = z.object({
  id: z.string().uuid(),
  supplierName: z.string().nullable(),
  reference: z.string().nullable(),
  purchaseDate: timestampSchema,
  status: z.nativeEnum(EPurchaseStatus),
  totalAmount: z.number(),
  notes: z.string().nullable(),
  items: z.array(purchaseItemSchema).optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

/** Creating a purchase leaves it PENDING — call `:id/receive` to apply stock. */
export const createPurchaseSchema = z.object({
  supplierName: z.string().max(255).nullable().optional(),
  reference: z.string().max(100).nullable().optional(),
  purchaseDate: z.coerce.date().optional(),
  notes: z.string().max(2000).nullable().optional(),
  items: z.array(createPurchaseItemSchema).min(1),
});

export const purchaseListQuerySchema = querySchema.extend({
  status: z.nativeEnum(EPurchaseStatus).optional(),
});
