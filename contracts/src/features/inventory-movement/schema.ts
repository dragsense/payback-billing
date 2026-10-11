import { z } from "zod";
import {
  queryDateRangeSchema,
  querySchema,
  timestampSchema,
} from "../../common/schema";
import { field } from "../../lib/field-meta";
import { productSchema } from "../product/schema";
import { warehouseLocationSchema, warehouseSchema } from "../warehouse/schema";
import { EInventoryMovementType } from "./enum";

/** A batch of a batch-tracked product, with the dates printed on it. */
export const batchSchema = z.object({
  id: z.string().uuid(),
  productId: z.string().uuid(),
  batchNo: z.string(),
  mfgDate: z.string().nullable(),
  expiryDate: z.string().nullable(),
});

/** One row of the stock ledger. */
export const inventoryMovementSchema = z.object({
  id: z.string().uuid(),
  productId: z.string().uuid(),
  type: z.nativeEnum(EInventoryMovementType),
  quantity: z.number(),
  warehouseId: z.string().uuid().nullable(),
  locationId: z.string().uuid().nullable(),
  batchId: z.string().uuid().nullable(),
  /** The document that moved the stock, e.g. `opening_stock` / `OS-00001`. */
  documentType: z.string().nullable(),
  documentNo: z.string().nullable(),
  qtyIn: z.number(),
  qtyOut: z.number(),
  /** Cost per base unit at the moment of the movement. */
  unitCost: z.number(),
  value: z.number(),
  /** Stock of this product at this place after the movement. */
  balanceAfter: z.number(),
  referenceType: z.string().nullable(),
  referenceId: z.string().uuid().nullable(),
  notes: z.string().nullable(),
  occurredAt: timestampSchema,
  createdAt: timestampSchema,
  /** Who posted the document that moved the stock. */
  createdByUserId: z.string().uuid().nullable().optional(),
  product: productSchema.nullish(),
  warehouse: warehouseSchema.nullish(),
  location: warehouseLocationSchema.nullish(),
  batch: batchSchema.nullish(),
});

export const inventoryMovementListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Document number or notes",
    order: 1,
  }),
  productId: field(z.string().uuid().optional(), {
    type: "combobox",
    label: "Product",
    filter: "eq",
    order: 2,
  }),
  warehouseId: field(z.string().uuid().optional(), {
    type: "select",
    label: "Warehouse",
    filter: "eq",
    order: 3,
  }),
  type: field(z.nativeEnum(EInventoryMovementType).optional(), {
    type: "select",
    label: "Type",
    filter: "eq",
    order: 4,
  }),
  occurredAt: field(queryDateRangeSchema, {
    type: "dateRange",
    label: "Date",
    filter: "between",
    order: 5,
  }),
});

/**
 * What is in stock at one place: a product in a warehouse, on a rack (when
 * bins are used), of a batch (when the product is batch-tracked).
 */
export const stockBalanceSchema = z.object({
  id: z.string().uuid(),
  productId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  locationId: z.string().uuid().nullable(),
  batchId: z.string().uuid().nullable(),
  quantity: z.number(),
  product: productSchema.nullish(),
  warehouse: warehouseSchema.nullish(),
  location: warehouseLocationSchema.nullish(),
  batch: batchSchema.nullish(),
  updatedAt: timestampSchema,
});

export const stockBalanceListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Product name or SKU",
    order: 1,
  }),
  productId: field(z.string().uuid().optional(), {
    type: "combobox",
    label: "Product",
    filter: "eq",
    order: 2,
  }),
  warehouseId: field(z.string().uuid().optional(), {
    type: "select",
    label: "Warehouse",
    filter: "eq",
    order: 3,
  }),
  /** Leave out the places stock has passed through and left. */
  inStockOnly: field(z.coerce.boolean().optional(), {
    type: "switch",
    label: "In stock only",
    order: 4,
  }),
});
