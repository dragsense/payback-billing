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
import { supplierSchema } from "../supplier/schema";
import { ESupplierPaymentMethod, ESupplierPaymentStatus } from "./enum";

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

/** Part of a payment set against one purchase invoice. */
export const supplierPaymentAllocationSchema = z.object({
  id: z.string().uuid(),
  supplierPaymentId: z.string().uuid(),
  purchaseId: z.string().uuid(),
  amount: z.number(),
  /** The invoice it settles — its numbers, for showing the allocation. */
  purchase: z
    .object({
      id: z.string().uuid(),
      documentNo: z.string(),
      supplierInvoiceNo: z.string().nullable(),
      totalAmount: z.number(),
    })
    .nullish(),
});

/**
 * Money paid to a supplier. What it settles is `amount` plus any income tax
 * withheld from it (`withholdingTaxAmount`) — the supplier is owed that much
 * less, though only `amount` left the bank. Whatever is not set against an
 * invoice stays on the payment as an advance (`unallocatedAmount`).
 */
export const supplierPaymentSchema = z.object({
  id: z.string().uuid(),
  documentNo: z.string(),
  /** The currency every amount on the document is in. */
  currency: z.string(),
  /** Its rate to the base currency on the document's date; `null` in the base currency. */
  conversionRate: z.number().nullable(),
  supplierId: z.string().uuid(),
  paymentDate: timestampSchema,
  method: z.nativeEnum(ESupplierPaymentMethod),
  chequeNo: z.string().nullable(),
  chequeDate: z.string().nullable(),
  /** A bank or transaction reference. */
  reference: z.string().nullable(),
  /** What was actually paid out. */
  amount: z.number(),
  /** The cash or bank account it came out of, when one was named. */
  cashAccountId: z.string().uuid().nullable().optional(),
  withholdingTaxRate: z.number(),
  withholdingTaxAmount: z.number(),
  allocatedAmount: z.number(),
  unallocatedAmount: z.number(),
  status: z.nativeEnum(ESupplierPaymentStatus),
  notes: z.string().nullable(),
  postedAt: timestampSchema.nullable(),
  cancelledAt: timestampSchema.nullable(),
  cancelReason: z.string().nullable(),
  createdByUserId: z.string().uuid().nullable(),
  allocations: z.array(supplierPaymentAllocationSchema).optional(),
  supplier: supplierSchema.nullish(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const supplierPaymentAllocationInputSchema = z.object({
  purchaseId: z.string().uuid(),
  amount: z.coerce.number().positive(),
});

/** Saved as a draft — no invoice is settled until it is posted. */
export const createSupplierPaymentSchema = z.object({
  supplierId: field(z.string().uuid(), {
    type: "combobox",
    label: "Supplier",
    required: true,
    order: 1,
  }),
  currency: documentCurrencyField(1.1),
  conversionRate: conversionRateField(1.2),
  paymentDate: field(z.coerce.date().optional(), {
    type: "date",
    label: "Payment date",
    order: 2,
  }),
  method: field(
    z
      .nativeEnum(ESupplierPaymentMethod)
      .optional()
      .default(ESupplierPaymentMethod.CASH),
    { type: "select", label: "Method", order: 3 },
  ),
  amount: field(z.coerce.number().min(0), {
    type: "number",
    label: "Amount paid",
    required: true,
    order: 4,
  }),
  /** The cash or bank account the money went into or came out of. */
  cashAccountId: field(
    z.preprocess(emptyToNull, z.string().uuid().nullable().optional()),
    { type: "combobox", label: "Cash / bank account", order: 4.5 },
  ),
  chequeNo: field(
    z.preprocess(emptyToNull, z.string().max(50).nullable().optional()),
    { type: "text", label: "Cheque no.", order: 5 },
  ),
  chequeDate: field(
    z.preprocess(emptyToNull, z.coerce.date().nullable().optional()),
    { type: "date", label: "Cheque date", order: 6 },
  ),
  reference: field(
    z.preprocess(emptyToNull, z.string().max(100).nullable().optional()),
    { type: "text", label: "Reference", order: 7 },
  ),
  /** Income tax withheld from the supplier, as an amount. */
  withholdingTaxAmount: field(z.coerce.number().min(0).optional().default(0), {
    type: "number",
    label: "Withholding tax deducted",
    order: 8,
  }),
  /** The rate it was worked out at — kept for the record, not recalculated. */
  withholdingTaxRate: field(
    z.coerce.number().min(0).max(100).optional().default(0),
    { type: "number", label: "Withholding tax %", order: 9 },
  ),
  notes: field(
    z.preprocess(emptyToNull, z.string().max(2000).nullable().optional()),
    { type: "textarea", label: "Notes", order: 10 },
  ),
  /** Which invoices it settles. None at all makes the whole payment an advance. */
  allocations: field(
    z.array(supplierPaymentAllocationInputSchema).max(200).optional().default([]),
    { type: "hidden", label: "Allocations", order: 11 },
  ),
});

export const updateSupplierPaymentSchema = createSupplierPaymentSchema.partial();

/** Setting more of a posted payment's advance against invoices. */
export const allocateSupplierPaymentSchema = z.object({
  allocations: z.array(supplierPaymentAllocationInputSchema).min(1).max(200),
});

/** The reversal carries this reason, so it is not optional. */
export const cancelSupplierPaymentSchema = z.object({
  reason: field(z.string().trim().min(1).max(500), {
    type: "textarea",
    label: "Reason",
    required: true,
    order: 1,
  }),
});

export const supplierPaymentListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Number, cheque or reference",
    order: 1,
  }),
  status: field(z.nativeEnum(ESupplierPaymentStatus).optional(), {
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
  method: field(z.nativeEnum(ESupplierPaymentMethod).optional(), {
    type: "select",
    label: "Method",
    filter: "eq",
    order: 4,
  }),
  paymentDate: field(queryDateRangeSchema, {
    type: "dateRange",
    label: "Date",
    filter: "between",
    order: 5,
  }),
});
