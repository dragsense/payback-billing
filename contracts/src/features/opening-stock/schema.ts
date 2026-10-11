import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema";
import { field } from "../../lib/field-meta";
import { serialNumbersSchema } from "../product-serial/schema";
import { productSchema } from "../product/schema";
import { warehouseSchema } from "../warehouse/schema";
import { EOpeningStockStatus } from "./enum";

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

export const openingStockItemSchema = z.object({
  id: z.string().uuid(),
  openingStockId: z.string().uuid(),
  productId: z.string().uuid(),
  locationId: z.string().uuid().nullable(),
  /** The unit the line was entered in; `null` is the product's base unit. */
  unit: z.string().nullable(),
  /** Base units in one `unit`, as it stood when the line was saved. */
  unitFactor: z.number(),
  quantity: z.number(),
  /** Cost of one `unit`. */
  unitCost: z.number(),
  /** `quantity × unitFactor` — what enters stock. */
  baseQuantity: z.number(),
  lineValue: z.number(),
  batchNo: z.string().nullable(),
  mfgDate: z.string().nullable(),
  expiryDate: z.string().nullable(),
  /** The serial / IMEI numbers received on the line, for a serial-tracked product. */
  serials: z.array(z.string()).nullish(),
  product: productSchema.nullish(),
});

/** The stock a business starts with: quantities and costs on day one. */
export const openingStockSchema = z.object({
  id: z.string().uuid(),
  documentNo: z.string(),
  documentDate: timestampSchema,
  warehouseId: z.string().uuid(),
  status: z.nativeEnum(EOpeningStockStatus),
  totalValue: z.number(),
  notes: z.string().nullable(),
  postedAt: timestampSchema.nullable(),
  cancelledAt: timestampSchema.nullable(),
  cancelReason: z.string().nullable(),
  createdByUserId: z.string().uuid().nullable(),
  items: z.array(openingStockItemSchema).optional(),
  warehouse: warehouseSchema.nullish(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const openingStockItemInputSchema = z.object({
  productId: z.string().uuid(),
  locationId: z.preprocess(
    emptyToNull,
    z.string().uuid().nullable().optional(),
  ),
  unit: z.preprocess(emptyToNull, z.string().max(50).nullable().optional()),
  quantity: z.coerce.number().positive(),
  unitCost: z.coerce.number().min(0),
  batchNo: z.preprocess(emptyToNull, z.string().max(100).nullable().optional()),
  mfgDate: z.preprocess(emptyToNull, z.coerce.date().nullable().optional()),
  expiryDate: z.preprocess(emptyToNull, z.coerce.date().nullable().optional()),
  serials: serialNumbersSchema,
});

/** Saved as a draft — nothing moves until it is posted. */
export const createOpeningStockSchema = z.object({
  documentDate: field(z.coerce.date().optional(), {
    type: "date",
    label: "Date",
    order: 1,
  }),
  /** Blank is the business's default warehouse. */
  warehouseId: field(
    z.preprocess(emptyToNull, z.string().uuid().nullable().optional()),
    { type: "combobox", label: "Warehouse", order: 2 },
  ),
  notes: field(
    z.preprocess(emptyToNull, z.string().max(2000).nullable().optional()),
    { type: "textarea", label: "Notes", order: 3 },
  ),
  items: field(z.array(openingStockItemInputSchema).min(1).max(500), {
    type: "hidden",
    label: "Items",
    order: 4,
  }),
});

export const updateOpeningStockSchema = createOpeningStockSchema.partial();

/** The reversing entries carry this reason, so it is not optional. */
export const cancelOpeningStockSchema = z.object({
  reason: field(z.string().trim().min(1).max(500), {
    type: "textarea",
    label: "Reason",
    required: true,
    order: 1,
  }),
});

export const openingStockListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Document number or notes",
    order: 1,
  }),
  status: field(z.nativeEnum(EOpeningStockStatus).optional(), {
    type: "select",
    label: "Status",
    filter: "eq",
    order: 2,
  }),
  warehouseId: field(z.string().uuid().optional(), {
    type: "hidden",
    label: "Warehouse",
    filter: "eq",
    order: 3,
  }),
});
