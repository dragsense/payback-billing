import { z } from "zod";
import {
  queryDateRangeSchema,
  querySchema,
  timestampSchema,
} from "../../common/schema";
import {
  conversionRateField,
  documentCurrencyField,
} from "../../lib/document-currency";
import { field } from "../../lib/field-meta";
import { EPaymentStatus } from "../../lib/payment-status";
import { productSchema } from "../product/schema";
import { supplierSchema } from "../supplier/schema";
import { warehouseSchema } from "../warehouse/schema";
import { EPurchaseStatus } from "./enum";

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

export const purchaseItemSchema = z.object({
  id: z.string().uuid(),
  purchaseId: z.string().uuid(),
  productId: z.string().uuid(),
  locationId: z.string().uuid().nullable(),
  unit: z.string().nullable(),
  unitFactor: z.number(),
  quantity: z.number(),
  /** The supplier's rate for one `unit`, before discount and tax. */
  unitCost: z.number(),
  discountPercent: z.number(),
  /** Sales tax rate, as a percentage. */
  taxRate: z.number(),
  /**
   * Printed retail price of one `unit`, for a Third Schedule item — sales tax
   * is then worked out of that price (it is included in it), not charged on
   * the supplier's rate.
   */
  retailPrice: z.number().nullable(),
  /** Value excluding tax: `quantity × unitCost`, less the discount. */
  lineSubtotal: z.number(),
  taxAmount: z.number(),
  lineTotal: z.number(),
  batchNo: z.string().nullable(),
  mfgDate: z.string().nullable(),
  expiryDate: z.string().nullable(),
  product: productSchema.nullish(),
});

/**
 * A purchase bill — what the supplier billed. Posting it puts its lines into
 * stock and makes it a payable.
 */
export const purchaseSchema = z.object({
  id: z.string().uuid(),
  documentNo: z.string(),
  /** The currency every amount on the document is in. */
  currency: z.string(),
  /** Its rate to the base currency on the document's date; `null` in the base currency. */
  conversionRate: z.number().nullable(),
  purchaseDate: timestampSchema,
  supplierId: z.string().uuid().nullable(),
  /** The supplier's own invoice number and date, as printed on it. */
  supplierInvoiceNo: z.string().nullable(),
  supplierInvoiceDate: z.string().nullable(),
  /** The supplier's registration as it stood when the invoice was posted. */
  supplierNtn: z.string().nullable(),
  supplierStrn: z.string().nullable(),
  dueDate: z.string().nullable(),
  warehouseId: z.string().uuid().nullable(),
  status: z.nativeEnum(EPurchaseStatus),
  /** Value excluding tax. */
  subtotal: z.number(),
  salesTaxAmount: z.number(),
  furtherTaxRate: z.number(),
  furtherTaxAmount: z.number(),
  extraTaxRate: z.number().optional(),
  extraTaxAmount: z.number().optional(),
  /** Federal excise duty. */
  fedRate: z.number().optional(),
  fedAmount: z.number().optional(),
  /** Sales tax kept back from the supplier, as a percentage of the sales tax. */
  salesTaxWithheldRate: z.number().optional(),
  salesTaxWithheldAmount: z.number().optional(),
  /** What is owed to the supplier — every tax added, the tax withheld taken off. */
  totalAmount: z.number(),
  /** Paid so far: the payments set against it. */
  paidAmount: z.number(),
  /** Worked out from `totalAmount`, `paidAmount` and `dueDate` — never stored. */
  paymentStatus: z.nativeEnum(EPaymentStatus).optional(),
  outstandingAmount: z.number().optional(),
  isOverdue: z.boolean().optional(),
  notes: z.string().nullable(),
  postedAt: timestampSchema.nullable(),
  cancelledAt: timestampSchema.nullable(),
  cancelReason: z.string().nullable(),
  createdByUserId: z.string().uuid().nullable(),
  items: z.array(purchaseItemSchema).optional(),
  supplier: supplierSchema.nullish(),
  warehouse: warehouseSchema.nullish(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const createPurchaseItemSchema = z.object({
  productId: z.string().uuid(),
  unit: z.preprocess(emptyToNull, z.string().max(50).nullable().optional()),
  quantity: z.coerce.number().positive(),
  unitCost: z.coerce.number().min(0),
  discountPercent: z.coerce.number().min(0).max(100).optional().default(0),
  taxRate: z.coerce.number().min(0).max(100).optional().default(0),
  retailPrice: z.preprocess(
    emptyToNull,
    z.coerce.number().min(0).nullable().optional(),
  ),
  batchNo: z.preprocess(emptyToNull, z.string().max(100).nullable().optional()),
  mfgDate: z.preprocess(emptyToNull, z.coerce.date().nullable().optional()),
  expiryDate: z.preprocess(emptyToNull, z.coerce.date().nullable().optional()),
});

/** Saved as a draft — nothing is owed or received until it is posted. */
export const createPurchaseSchema = z.object({
  supplierId: field(z.string().uuid(), {
    type: "combobox",
    label: "Supplier",
    required: true,
    order: 1,
  }),
  currency: documentCurrencyField(1.1),
  conversionRate: conversionRateField(1.2),
  purchaseDate: field(z.coerce.date().optional(), {
    type: "date",
    label: "Date",
    order: 2,
  }),
  supplierInvoiceNo: field(
    z.preprocess(emptyToNull, z.string().max(100).nullable().optional()),
    { type: "text", label: "Supplier's invoice no.", order: 3 },
  ),
  supplierInvoiceDate: field(
    z.preprocess(emptyToNull, z.coerce.date().nullable().optional()),
    { type: "date", label: "Supplier's invoice date", order: 4 },
  ),
  /** Blank is worked out from the supplier's payment terms. */
  dueDate: field(
    z.preprocess(emptyToNull, z.coerce.date().nullable().optional()),
    { type: "date", label: "Due date", order: 5 },
  ),
  /**
   * Further tax, as a percentage of the value excluding tax. Blank takes the
   * business's own rate when the supplier is not sales-tax registered, and
   * none otherwise.
   */
  furtherTaxRate: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().min(0).max(100).nullable().optional(),
    ),
    { type: "number", label: "Further tax %", order: 7 },
  ),
  /** Extra tax, as a percentage of the value excluding tax. */
  extraTaxRate: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().min(0).max(100).nullable().optional(),
    ),
    { type: "number", label: "Extra tax %", order: 7.1 },
  ),
  /** Federal excise duty, as a percentage of the value excluding tax. */
  fedRate: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().min(0).max(100).nullable().optional(),
    ),
    { type: "number", label: "FED %", order: 7.2 },
  ),
  /**
   * For a withholding agent: the share of the sales tax kept back from the
   * supplier, as a percentage of it — 20 for one-fifth, 100 for the whole.
   */
  salesTaxWithheldRate: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().min(0).max(100).nullable().optional(),
    ),
    { type: "number", label: "Sales tax withheld (% of the tax)", order: 7.3 },
  ),
  notes: field(
    z.preprocess(emptyToNull, z.string().max(2000).nullable().optional()),
    { type: "textarea", label: "Notes", order: 8 },
  ),
  items: field(z.array(createPurchaseItemSchema).min(1).max(500), {
    type: "hidden",
    label: "Items",
    order: 9,
  }),
});

export const updatePurchaseSchema = createPurchaseSchema.partial();

/** The reversing entries carry this reason, so it is not optional. */
export const cancelPurchaseSchema = z.object({
  reason: field(z.string().trim().min(1).max(500), {
    type: "textarea",
    label: "Reason",
    required: true,
    order: 1,
  }),
});

export const purchaseListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Number, supplier invoice or notes",
    order: 1,
  }),
  status: field(z.nativeEnum(EPurchaseStatus).optional(), {
    type: "select",
    label: "Status",
    filter: "eq",
    order: 2,
  }),
  supplierId: field(z.string().uuid().optional(), {
    type: "combobox",
    label: "Supplier",
    filter: "eq",
    order: 3,
  }),
  purchaseDate: field(queryDateRangeSchema, {
    type: "dateRange",
    label: "Date",
    filter: "between",
    order: 4,
  }),
});

/**
 * One line of the input tax register — written when a purchase invoice is
 * posted, so the tax on it can be claimed and matched with the tax authority.
 */
export const inputTaxRecordSchema = z.object({
  id: z.string().uuid(),
  /** The invoice — or, on a return's line, the invoice it names, if any. */
  purchaseId: z.string().uuid().nullable(),
  /** Set on the negative line a purchase return writes. */
  purchaseReturnId: z.string().uuid().nullish(),
  supplierId: z.string().uuid().nullable(),
  supplierNtn: z.string().nullable(),
  supplierStrn: z.string().nullable(),
  supplierInvoiceNo: z.string().nullable(),
  supplierInvoiceDate: z.string().nullable(),
  /** Value excluding tax. */
  value: z.number(),
  salesTaxAmount: z.number(),
  furtherTaxAmount: z.number(),
  extraTaxAmount: z.number().optional(),
  fedAmount: z.number().optional(),
  /** Kept back from the supplier, to be deposited by the business. */
  salesTaxWithheldAmount: z.number().optional(),
  /** The tax month the invoice falls in, `YYYY-MM`. */
  taxPeriod: z.string(),
  isClaimed: z.boolean(),
  isMatchedWithTaxAuthority: z.boolean(),
  supplier: supplierSchema.nullish(),
  createdAt: timestampSchema,
});

export const inputTaxRecordListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Supplier invoice, NTN or STRN",
    order: 1,
  }),
  /** The tax month, `YYYY-MM`. */
  taxPeriod: field(
    z
      .string()
      .regex(/^\d{4}-\d{2}$/, "Use YYYY-MM")
      .optional(),
    { type: "text", label: "Tax period", placeholder: "YYYY-MM", filter: "eq", order: 2 },
  ),
  supplierId: field(z.string().uuid().optional(), {
    type: "combobox",
    label: "Supplier",
    filter: "eq",
    order: 3,
  }),
  isClaimed: field(z.coerce.boolean().optional(), {
    type: "switch",
    label: "Claimed only",
    filter: "bool",
    order: 4,
  }),
  isMatchedWithTaxAuthority: field(z.coerce.boolean().optional(), {
    type: "switch",
    label: "Matched with tax authority only",
    filter: "bool",
    order: 5,
  }),
});

/** The two things a person records against a line of the register. */
export const updateInputTaxRecordSchema = z
  .object({
    isClaimed: z.boolean(),
    isMatchedWithTaxAuthority: z.boolean(),
  })
  .partial()
  .strict();
