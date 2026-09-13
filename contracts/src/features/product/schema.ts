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

/**
 * Product list filters. `lowStock` is applied by the service (it compares two
 * columns), the rest map straight onto columns.
 */
export const productListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Name, SKU or description",
    order: 1,
  }),
  isActive: field(z.coerce.boolean().optional(), {
    type: "switch",
    label: "Active only",
    filter: "bool",
    order: 2,
  }),
  lowStock: field(z.coerce.boolean().optional(), {
    type: "switch",
    label: "Low stock only",
    order: 3,
  }),
  priceMin: field(z.coerce.number().optional(), {
    type: "number",
    label: "Min price",
    filter: "gte",
    filterColumn: "unitPrice",
    order: 4,
  }),
  priceMax: field(z.coerce.number().optional(), {
    type: "number",
    label: "Max price",
    filter: "lte",
    filterColumn: "unitPrice",
    order: 5,
  }),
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
