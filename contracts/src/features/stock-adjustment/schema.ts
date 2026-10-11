import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema";
import { field } from "../../lib/field-meta";
import { productSchema } from "../product/schema";
import { warehouseSchema } from "../warehouse/schema";
import { EStockAdjustmentReason, EStockAdjustmentStatus } from "./enum";

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

export const stockAdjustmentItemSchema = z.object({
  id: z.string().uuid(),
  stockAdjustmentId: z.string().uuid(),
  productId: z.string().uuid(),
  /** A named rack / batch pins the line to that place; blank lets the system choose. */
  locationId: z.string().uuid().nullable(),
  batchId: z.string().uuid().nullable(),
  /** In base units: positive adds stock, negative removes it. */
  quantityChange: z.number(),
  /** Cost per base unit — what stock added is valued at, and what stock removed left at. */
  unitCost: z.number().nullable(),
  /** Set when posted: the value of the change at cost. */
  value: z.number().nullable(),
  product: productSchema.nullish(),
});

/** A correction to stock, with the reason for it. */
export const stockAdjustmentSchema = z.object({
  id: z.string().uuid(),
  documentNo: z.string(),
  adjustmentDate: timestampSchema,
  warehouseId: z.string().uuid(),
  reason: z.nativeEnum(EStockAdjustmentReason),
  status: z.nativeEnum(EStockAdjustmentStatus),
  /** What happened — required, so every correction explains itself. */
  notes: z.string(),
  /** The stock count this came from, if any. */
  stockCountId: z.string().uuid().nullable(),
  /** Net value of the change at cost; negative is a loss. */
  totalValue: z.number().nullable(),
  postedAt: timestampSchema.nullable(),
  approvedByUserId: z.string().uuid().nullable(),
  cancelledAt: timestampSchema.nullable(),
  cancelReason: z.string().nullable(),
  createdByUserId: z.string().uuid().nullable(),
  items: z.array(stockAdjustmentItemSchema).optional(),
  warehouse: warehouseSchema.nullish(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const stockAdjustmentItemInputSchema = z.object({
  productId: z.string().uuid(),
  locationId: z.preprocess(emptyToNull, z.string().uuid().nullable().optional()),
  batchId: z.preprocess(emptyToNull, z.string().uuid().nullable().optional()),
  quantityChange: z.coerce
    .number()
    .refine((value) => value !== 0, "The change cannot be zero"),
  /** For stock added; blank takes the product's average cost. */
  unitCost: z.preprocess(
    emptyToNull,
    z.coerce.number().min(0).nullable().optional(),
  ),
});

/** Saved as a draft — nothing changes until it is posted. */
export const createStockAdjustmentSchema = z.object({
  adjustmentDate: field(z.coerce.date().optional(), {
    type: "date",
    label: "Date",
    order: 1,
  }),
  /** Blank is the business's default warehouse. */
  warehouseId: field(
    z.preprocess(emptyToNull, z.string().uuid().nullable().optional()),
    { type: "select", label: "Warehouse", order: 2 },
  ),
  reason: field(z.nativeEnum(EStockAdjustmentReason), {
    type: "select",
    label: "Reason",
    required: true,
    order: 3,
  }),
  notes: field(z.string().trim().min(1).max(2000), {
    type: "textarea",
    label: "What happened",
    required: true,
    order: 4,
  }),
  items: field(z.array(stockAdjustmentItemInputSchema).min(1).max(500), {
    type: "hidden",
    label: "Items",
    order: 5,
  }),
});

export const updateStockAdjustmentSchema =
  createStockAdjustmentSchema.partial();

export const cancelStockAdjustmentSchema = z.object({
  reason: field(z.string().trim().min(1).max(500), {
    type: "textarea",
    label: "Reason",
    required: true,
    order: 1,
  }),
});

export const stockAdjustmentListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Number or notes",
    order: 1,
  }),
  status: field(z.nativeEnum(EStockAdjustmentStatus).optional(), {
    type: "select",
    label: "Status",
    filter: "eq",
    order: 2,
  }),
  reason: field(z.nativeEnum(EStockAdjustmentReason).optional(), {
    type: "select",
    label: "Reason",
    filter: "eq",
    order: 3,
  }),
});
