import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema";
import { field } from "../../lib/field-meta";
import { batchSchema } from "../inventory-movement/schema";
import { productSchema } from "../product/schema";
import { warehouseLocationSchema, warehouseSchema } from "../warehouse/schema";
import { EStockCountStatus } from "./enum";

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

export const stockCountItemSchema = z.object({
  id: z.string().uuid(),
  stockCountId: z.string().uuid(),
  productId: z.string().uuid(),
  locationId: z.string().uuid().nullable(),
  batchId: z.string().uuid().nullable(),
  /** What the system held at this place when the count was started. */
  systemQty: z.number(),
  /** What was found; `null` until someone has counted the line. */
  countedQty: z.number().nullable(),
  product: productSchema.nullish(),
  location: warehouseLocationSchema.nullish(),
  batch: batchSchema.nullish(),
});

/**
 * A physical count of one warehouse: what the system says against what is on
 * the shelf, per product, rack and batch.
 */
export const stockCountSchema = z.object({
  id: z.string().uuid(),
  documentNo: z.string(),
  countDate: timestampSchema,
  warehouseId: z.string().uuid(),
  status: z.nativeEnum(EStockCountStatus),
  notes: z.string().nullable(),
  /** The adjustment that posting the count raised, if it found differences. */
  stockAdjustmentId: z.string().uuid().nullable(),
  postedAt: timestampSchema.nullable(),
  cancelledAt: timestampSchema.nullable(),
  cancelReason: z.string().nullable(),
  createdByUserId: z.string().uuid().nullable(),
  items: z.array(stockCountItemSchema).optional(),
  warehouse: warehouseSchema.nullish(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

/**
 * Starting a count takes a snapshot: one line for every place in the
 * warehouse the system holds stock of, with nothing counted yet.
 */
export const createStockCountSchema = z.object({
  countDate: field(z.coerce.date().optional(), {
    type: "date",
    label: "Count date",
    order: 1,
  }),
  /** Blank is the business's default warehouse. */
  warehouseId: field(
    z.preprocess(emptyToNull, z.string().uuid().nullable().optional()),
    { type: "select", label: "Warehouse", order: 2 },
  ),
  notes: field(
    z.preprocess(emptyToNull, z.string().max(2000).nullable().optional()),
    { type: "textarea", label: "Notes", order: 3 },
  ),
});

/** What was counted, by line. A line left out keeps what it had. */
export const updateStockCountSchema = z.object({
  notes: z.preprocess(emptyToNull, z.string().max(2000).nullable().optional()),
  items: z
    .array(
      z.object({
        id: z.string().uuid(),
        countedQty: z.preprocess(
          emptyToNull,
          z.coerce.number().min(0).nullable(),
        ),
      }),
    )
    .max(2000)
    .optional(),
});

/** A product found on the shelf that the system held none of here. */
export const addStockCountItemSchema = z.object({
  productId: z.string().uuid(),
  countedQty: z.coerce.number().min(0),
});

export const cancelStockCountSchema = z.object({
  reason: field(z.string().trim().min(1).max(500), {
    type: "textarea",
    label: "Reason",
    required: true,
    order: 1,
  }),
});

export const stockCountListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Number or notes",
    order: 1,
  }),
  status: field(z.nativeEnum(EStockCountStatus).optional(), {
    type: "select",
    label: "Status",
    filter: "eq",
    order: 2,
  }),
});
