import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema";
import {
  conversionRateField,
  documentCurrencyField,
} from "../../lib/document-currency";
import { field } from "../../lib/field-meta";
import { productSchema } from "../product/schema";
import { supplierSchema } from "../supplier/schema";
import { warehouseSchema } from "../warehouse/schema";
import { EPurchaseReturnStatus } from "./enum";

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

export const purchaseReturnItemSchema = z.object({
  id: z.string().uuid(),
  purchaseReturnId: z.string().uuid(),
  productId: z.string().uuid(),
  unit: z.string().nullable(),
  unitFactor: z.number(),
  quantity: z.number(),
  /** The rate the supplier credits for one `unit`, before tax. */
  unitCost: z.number(),
  taxRate: z.number(),
  lineSubtotal: z.number(),
  taxAmount: z.number(),
  lineTotal: z.number(),
  product: productSchema.nullish(),
});

/**
 * Goods sent back to a supplier — a debit note. Posting it takes the goods
 * out of stock and reduces what is owed: first against the invoice it names,
 * and whatever is left stays as a credit with the supplier.
 */
export const purchaseReturnSchema = z.object({
  id: z.string().uuid(),
  documentNo: z.string(),
  /** The currency every amount on the document is in. */
  currency: z.string(),
  /** Its rate to the base currency on the document's date; `null` in the base currency. */
  conversionRate: z.number().nullable(),
  supplierId: z.string().uuid(),
  /** The purchase invoice the goods came on, when known. */
  purchaseId: z.string().uuid().nullable(),
  returnDate: timestampSchema,
  warehouseId: z.string().uuid(),
  reason: z.string(),
  status: z.nativeEnum(EPurchaseReturnStatus),
  subtotal: z.number(),
  taxAmount: z.number(),
  totalAmount: z.number(),
  /** Taken off the linked invoice's outstanding amount. */
  appliedAmount: z.number(),
  /** Left as a credit with the supplier. */
  unappliedAmount: z.number(),
  notes: z.string().nullable(),
  postedAt: timestampSchema.nullable(),
  cancelledAt: timestampSchema.nullable(),
  cancelReason: z.string().nullable(),
  createdByUserId: z.string().uuid().nullable(),
  items: z.array(purchaseReturnItemSchema).optional(),
  supplier: supplierSchema.nullish(),
  warehouse: warehouseSchema.nullish(),
  purchase: z
    .object({
      id: z.string().uuid(),
      documentNo: z.string(),
      supplierInvoiceNo: z.string().nullable(),
    })
    .nullish(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const purchaseReturnItemInputSchema = z.object({
  productId: z.string().uuid(),
  unit: z.preprocess(emptyToNull, z.string().max(50).nullable().optional()),
  quantity: z.coerce.number().positive(),
  unitCost: z.coerce.number().min(0),
  taxRate: z.coerce.number().min(0).max(100).optional().default(0),
});

/** Saved as a draft — nothing leaves stock until it is posted. */
export const createPurchaseReturnSchema = z.object({
  supplierId: field(z.string().uuid(), {
    type: "combobox",
    label: "Supplier",
    required: true,
    order: 1,
  }),
  currency: documentCurrencyField(1.1),
  conversionRate: conversionRateField(1.2),
  returnDate: field(z.coerce.date().optional(), {
    type: "date",
    label: "Return date",
    order: 2,
  }),
  purchaseId: field(
    z.preprocess(emptyToNull, z.string().uuid().nullable().optional()),
    { type: "combobox", label: "Purchase invoice", order: 3 },
  ),
  /** Where the goods leave from. Blank is the default warehouse. */
  warehouseId: field(
    z.preprocess(emptyToNull, z.string().uuid().nullable().optional()),
    { type: "combobox", label: "Warehouse", order: 4 },
  ),
  reason: field(z.string().trim().min(1).max(500), {
    type: "text",
    label: "Reason",
    required: true,
    order: 5,
  }),
  notes: field(
    z.preprocess(emptyToNull, z.string().max(2000).nullable().optional()),
    { type: "textarea", label: "Notes", order: 6 },
  ),
  items: field(z.array(purchaseReturnItemInputSchema).min(1).max(500), {
    type: "hidden",
    label: "Items",
    order: 7,
  }),
});

export const updatePurchaseReturnSchema = createPurchaseReturnSchema.partial();

/**
 * Setting the credit a posted return is holding against an unpaid invoice of
 * the same supplier, in the same currency.
 */
export const applyPurchaseReturnCreditSchema = z.object({
  purchaseId: z.string().uuid(),
});

export const cancelPurchaseReturnSchema = z.object({
  reason: field(z.string().trim().min(1).max(500), {
    type: "textarea",
    label: "Reason",
    required: true,
    order: 1,
  }),
});

export const purchaseReturnListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Number, reason or notes",
    order: 1,
  }),
  status: field(z.nativeEnum(EPurchaseReturnStatus).optional(), {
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
});
