import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema.js";
import { field } from "../../lib/field-meta.js";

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
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

export const createProductSchema = z.object({
  name: field(z.string().min(1).max(255), {
    type: "text",
    label: "Name",
    required: true,
    order: 1,
  }),
  sku: field(
    z.preprocess(
      emptyToNull,
      z.string().max(100).nullable().optional().default(null),
    ),
    {
      type: "text",
      label: "SKU",
      order: 2,
    },
  ),
  description: field(
    z.preprocess(
      emptyToNull,
      z.string().max(5000).nullable().optional().default(null),
    ),
    {
      type: "textarea",
      label: "Description",
      order: 3,
    },
  ),
  unit: field(
    z.preprocess(
      emptyToNull,
      z.string().max(50).nullable().optional().default(null),
    ),
    {
      type: "text",
      label: "Unit",
      placeholder: "e.g. pcs, box, kg",
      order: 4,
    },
  ),
  costPrice: field(z.coerce.number().min(0).optional().default(0), {
    type: "number",
    label: "Cost price",
    order: 5,
  }),
  unitPrice: field(z.coerce.number().min(0).optional().default(0), {
    type: "number",
    label: "Unit price",
    order: 6,
  }),
  reorderLevel: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().min(0).nullable().optional().default(null),
    ),
    {
      type: "number",
      label: "Reorder level",
      order: 7,
    },
  ),
  isActive: field(z.boolean().optional().default(true), {
    type: "switch",
    label: "Active",
    order: 8,
  }),
});

export const updateProductSchema = createProductSchema.partial();

export const productListQuerySchema = querySchema.extend({
  isActive: z.coerce.boolean().optional(),
  lowStock: z.coerce.boolean().optional(),
});

/** Manual stock correction — recorded as an ADJUSTMENT movement. */
export const adjustProductStockSchema = z.object({
  quantity: field(z.coerce.number(), {
    type: "number",
    label: "Quantity change",
    placeholder: "Positive to add, negative to remove",
    required: true,
    order: 1,
  }),
  notes: field(
    z.preprocess(
      emptyToNull,
      z.string().max(2000).nullable().optional().default(null),
    ),
    {
      type: "textarea",
      label: "Notes",
      order: 2,
    },
  ),
});
