import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema";
import { field } from "../../lib/field-meta";
import { EProductTrackingType } from "./enum";

/**
 * Another unit a product is bought or sold in, as a multiple of its base
 * `unit` — "1 carton = 24 pcs" is `{ unit: "carton", factor: 24 }`. Stock is
 * always kept in the base unit.
 */
export const productUnitSchema = z.object({
  id: z.string().uuid(),
  productId: z.string().uuid(),
  unit: z.string(),
  factor: z.number(),
});

export const productUnitInputSchema = z.object({
  unit: z.string().trim().min(1).max(50),
  factor: z.coerce.number().positive(),
});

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
  purchaseUnit: z.string().nullable(),
  saleUnit: z.string().nullable(),
  /** Off for services — they are sold but never counted. */
  trackInventory: z.boolean(),
  trackingType: z.nativeEnum(EProductTrackingType),
  reorderQty: z.number().nullable(),
  minStock: z.number().nullable(),
  maxStock: z.number().nullable(),
  defaultWarehouseId: z.string().uuid().nullable(),
  defaultLocationId: z.string().uuid().nullable(),
  /** Per base unit, from the last posted purchase. Set by the system. */
  lastPurchaseRate: z.number().nullable(),
  /** Weighted average cost per base unit. Set by the system on every stock-in. */
  averageCost: z.number(),
  category: z.string().nullable().optional(),
  /** Selling below this is flagged, not blocked. */
  minSalePrice: z.number().nullable().optional(),
  /** Weight of one base unit, in kilograms — for sharing landed cost out by weight. */
  weight: z.number().nullable().optional(),
  units: z.array(productUnitSchema).optional(),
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
  trackInventory: field(z.boolean().optional().default(true), {
    type: "switch",
    label: "Track inventory",
    order: 9,
  }),
  trackingType: field(
    z
      .nativeEnum(EProductTrackingType)
      .optional()
      .default(EProductTrackingType.NONE),
    { type: "select", label: "Tracking", order: 10 },
  ),
  purchaseUnit: field(
    z.preprocess(
      emptyToNull,
      z.string().max(50).nullable().optional().default(null),
    ),
    {
      type: "text",
      label: "Purchase unit",
      placeholder: "e.g. carton",
      order: 11,
    },
  ),
  saleUnit: field(
    z.preprocess(
      emptyToNull,
      z.string().max(50).nullable().optional().default(null),
    ),
    { type: "text", label: "Sale unit", placeholder: "e.g. pcs", order: 12 },
  ),
  reorderQty: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().min(0).nullable().optional().default(null),
    ),
    { type: "number", label: "Reorder quantity", order: 13 },
  ),
  minStock: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().min(0).nullable().optional().default(null),
    ),
    { type: "number", label: "Minimum stock", order: 14 },
  ),
  maxStock: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().min(0).nullable().optional().default(null),
    ),
    { type: "number", label: "Maximum stock", order: 15 },
  ),
  defaultWarehouseId: field(
    z.preprocess(
      emptyToNull,
      z.string().uuid().nullable().optional().default(null),
    ),
    { type: "combobox", label: "Default warehouse", order: 16 },
  ),
  defaultLocationId: field(
    z.preprocess(
      emptyToNull,
      z.string().uuid().nullable().optional().default(null),
    ),
    { type: "hidden", label: "Default rack / bin", order: 17 },
  ),
  category: field(
    z.preprocess(
      emptyToNull,
      z.string().trim().max(100).nullable().optional().default(null),
    ),
    { type: "text", label: "Category", order: 19 },
  ),
  minSalePrice: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().min(0).nullable().optional().default(null),
    ),
    { type: "number", label: "Minimum sale price", order: 20 },
  ),
  weight: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().min(0).nullable().optional().default(null),
    ),
    { type: "number", label: "Weight per unit (kg)", order: 21 },
  ),
  /** Replaces the product's other units when present. */
  units: field(z.array(productUnitInputSchema).max(20).optional(), {
    type: "hidden",
    label: "Other units",
    order: 18,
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
