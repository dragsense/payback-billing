import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema";
import { field } from "../../lib/field-meta";
import { productSchema } from "../product/schema";
import { warehouseSchema } from "../warehouse/schema";
import { EStockTransferStatus } from "./enum";

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

export const stockTransferItemSchema = z.object({
  id: z.string().uuid(),
  stockTransferId: z.string().uuid(),
  productId: z.string().uuid(),
  unit: z.string().nullable(),
  unitFactor: z.number(),
  quantity: z.number(),
  /** The rack it goes onto in the destination, when racks are used. */
  toLocationId: z.string().uuid().nullable(),
  /** What one base unit was worth when it left — it arrives at the same cost. */
  unitCost: z.number().nullable(),
  product: productSchema.nullish(),
});

/** Stock moved from one warehouse to another. */
export const stockTransferSchema = z.object({
  id: z.string().uuid(),
  documentNo: z.string(),
  transferDate: timestampSchema,
  fromWarehouseId: z.string().uuid(),
  toWarehouseId: z.string().uuid(),
  status: z.nativeEnum(EStockTransferStatus),
  notes: z.string().nullable(),
  dispatchedAt: timestampSchema.nullable(),
  receivedAt: timestampSchema.nullable(),
  cancelledAt: timestampSchema.nullable(),
  cancelReason: z.string().nullable(),
  createdByUserId: z.string().uuid().nullable(),
  items: z.array(stockTransferItemSchema).optional(),
  fromWarehouse: warehouseSchema.nullish(),
  toWarehouse: warehouseSchema.nullish(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const stockTransferItemInputSchema = z.object({
  productId: z.string().uuid(),
  unit: z.preprocess(emptyToNull, z.string().max(50).nullable().optional()),
  quantity: z.coerce.number().positive(),
  toLocationId: z.preprocess(
    emptyToNull,
    z.string().uuid().nullable().optional(),
  ),
});

/**
 * Saved as a draft — nothing moves until it is dispatched. The two
 * warehouses must differ; the server refuses a transfer to itself.
 */
export const createStockTransferSchema = z.object({
  transferDate: field(z.coerce.date().optional(), {
    type: "date",
    label: "Date",
    order: 1,
  }),
  fromWarehouseId: field(z.string().uuid(), {
    type: "select",
    label: "From warehouse",
    required: true,
    order: 2,
  }),
  toWarehouseId: field(z.string().uuid(), {
    type: "select",
    label: "To warehouse",
    required: true,
    order: 3,
  }),
  notes: field(
    z.preprocess(emptyToNull, z.string().max(2000).nullable().optional()),
    { type: "textarea", label: "Notes", order: 4 },
  ),
  items: field(z.array(stockTransferItemInputSchema).min(1).max(500), {
    type: "hidden",
    label: "Items",
    order: 5,
  }),
});

/** The same fields, all optional. */
export const updateStockTransferSchema = z.object({
  transferDate: z.coerce.date().optional(),
  fromWarehouseId: z.string().uuid().optional(),
  toWarehouseId: z.string().uuid().optional(),
  notes: z.preprocess(emptyToNull, z.string().max(2000).nullable().optional()),
  items: z.array(stockTransferItemInputSchema).min(1).max(500).optional(),
});

/** How a draft is sent: straight into the destination, or left in transit. */
export const dispatchStockTransferSchema = z.object({
  inTransit: z.boolean().optional().default(false),
});

export const cancelStockTransferSchema = z.object({
  reason: field(z.string().trim().min(1).max(500), {
    type: "textarea",
    label: "Reason",
    required: true,
    order: 1,
  }),
});

export const stockTransferListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Number or notes",
    order: 1,
  }),
  status: field(z.nativeEnum(EStockTransferStatus).optional(), {
    type: "select",
    label: "Status",
    filter: "eq",
    order: 2,
  }),
});
