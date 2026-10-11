import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema";
import {
  conversionRateField,
  documentCurrencyField,
} from "../../lib/document-currency";
import { field } from "../../lib/field-meta";
import { productSchema } from "../product/schema";
import {
  ELandedCostChargeType,
  ELandedCostMethod,
  ELandedCostStatus,
} from "./enum";

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

export const landedCostChargeSchema = z.object({
  id: z.string().uuid(),
  landedCostId: z.string().uuid(),
  type: z.nativeEnum(ELandedCostChargeType),
  description: z.string().nullable(),
  /** In the document's currency. */
  amount: z.number(),
});

/** What one received line was given of the charges — set when posted. */
export const landedCostAllocationSchema = z.object({
  id: z.string().uuid(),
  landedCostId: z.string().uuid(),
  productId: z.string().uuid(),
  /** What was received on the line, in base units. */
  quantity: z.number(),
  /** The line's share of the charges, in the base currency. */
  allocatedAmount: z.number(),
  /**
   * How much of that went into stock cost. Less than the share when some of
   * the goods had already left stock — nothing can be added to what is gone.
   */
  capitalisedAmount: z.number(),
  product: productSchema.nullish(),
});

/**
 * Freight, duty and other charges on goods received, shared out over the
 * lines and added to what those goods cost.
 */
export const landedCostSchema = z.object({
  id: z.string().uuid(),
  documentNo: z.string(),
  costDate: timestampSchema,
  /** The goods the charges are on: a goods receipt, or a purchase bill. */
  goodsReceiptId: z.string().uuid().nullable(),
  purchaseId: z.string().uuid().nullable(),
  method: z.nativeEnum(ELandedCostMethod),
  currency: z.string(),
  conversionRate: z.number().nullable(),
  /** The charges added up, in the document's currency. */
  totalAmount: z.number(),
  status: z.nativeEnum(ELandedCostStatus),
  notes: z.string().nullable(),
  postedAt: timestampSchema.nullable(),
  cancelledAt: timestampSchema.nullable(),
  cancelReason: z.string().nullable(),
  createdByUserId: z.string().uuid().nullable(),
  charges: z.array(landedCostChargeSchema).optional(),
  allocations: z.array(landedCostAllocationSchema).optional(),
  goodsReceipt: z
    .object({ id: z.string().uuid(), documentNo: z.string() })
    .nullish(),
  purchase: z.object({ id: z.string().uuid(), documentNo: z.string() }).nullish(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const landedCostChargeInputSchema = z.object({
  type: z.nativeEnum(ELandedCostChargeType),
  description: z.preprocess(
    emptyToNull,
    z.string().max(255).nullable().optional(),
  ),
  amount: z.coerce.number().positive(),
});

/**
 * Saved as a draft — nothing is added to cost until it is posted. It names
 * the goods by exactly one of a goods receipt or a purchase bill; the server
 * refuses both or neither.
 */
export const createLandedCostSchema = z.object({
  costDate: field(z.coerce.date().optional(), {
    type: "date",
    label: "Date",
    order: 1,
  }),
  goodsReceiptId: field(
    z.preprocess(emptyToNull, z.string().uuid().nullable().optional()),
    { type: "combobox", label: "Goods receipt", order: 2 },
  ),
  purchaseId: field(
    z.preprocess(emptyToNull, z.string().uuid().nullable().optional()),
    { type: "combobox", label: "Purchase bill", order: 3 },
  ),
  method: field(
    z.nativeEnum(ELandedCostMethod).optional().default(ELandedCostMethod.VALUE),
    { type: "select", label: "Share out by", order: 4 },
  ),
  currency: documentCurrencyField(5),
  conversionRate: conversionRateField(6),
  notes: field(
    z.preprocess(emptyToNull, z.string().max(2000).nullable().optional()),
    { type: "textarea", label: "Notes", order: 7 },
  ),
  charges: field(z.array(landedCostChargeInputSchema).min(1).max(50), {
    type: "hidden",
    label: "Charges",
    order: 8,
  }),
});

export const updateLandedCostSchema = createLandedCostSchema.partial();

export const cancelLandedCostSchema = z.object({
  reason: field(z.string().trim().min(1).max(500), {
    type: "textarea",
    label: "Reason",
    required: true,
    order: 1,
  }),
});

export const landedCostListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Number or notes",
    order: 1,
  }),
  status: field(z.nativeEnum(ELandedCostStatus).optional(), {
    type: "select",
    label: "Status",
    filter: "eq",
    order: 2,
  }),
});

/** A posted document charges can be put on — what the form picks from. */
export const landedCostTargetSchema = z.object({
  id: z.string().uuid(),
  kind: z.enum(["goodsReceipt", "purchase"]),
  documentNo: z.string(),
  date: timestampSchema,
  supplierName: z.string().nullable(),
});
