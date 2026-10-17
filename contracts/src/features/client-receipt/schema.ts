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
import { EPaymentMethod } from "../billing/enum";
import { fileUploadSchema } from "../file-upload/schema";
import { EClientReceiptStatus } from "./enum";

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

/** Part of a receipt set against one invoice. */
export const clientReceiptAllocationSchema = z.object({
  id: z.string().uuid(),
  clientReceiptId: z.string().uuid(),
  billingId: z.string().uuid(),
  amount: z.number(),
  /** The invoice it settles — its numbers, for showing the allocation. */
  billing: z
    .object({
      id: z.string().uuid(),
      invoiceRef: z.string().nullable().optional(),
      title: z.string(),
      amount: z.number(),
    })
    .nullish(),
});

/**
 * Part of a receipt's advance paid back to the client — money out of a cash
 * account. Final once made: the receipt it came from is not edited.
 */
export const clientReceiptRefundSchema = z.object({
  id: z.string().uuid(),
  clientReceiptId: z.string().uuid(),
  documentNo: z.string(),
  refundDate: timestampSchema,
  method: z.nativeEnum(EPaymentMethod),
  chequeNo: z.string().nullable(),
  reference: z.string().nullable(),
  /** The cash or bank account the money left. */
  cashAccountId: z.string().uuid(),
  amount: z.number(),
  reason: z.string(),
  createdByUserId: z.string().uuid().nullable(),
  createdAt: timestampSchema,
});

/**
 * Money received from a client. What it settles is `amount`. Whatever is not
 * set against an invoice stays on the receipt as an advance (`unallocatedAmount`).
 */
export const clientReceiptSchema = z.object({
  id: z.string().uuid(),
  documentNo: z.string(),
  /** The currency every amount on the document is in. */
  currency: z.string(),
  /** Its rate to the base currency on the document's date; `null` in the base currency. */
  conversionRate: z.number().nullable(),
  /** The client's company — who the invoices it settles are addressed to. */
  companyId: z.string().uuid(),
  receiptDate: timestampSchema,
  method: z.nativeEnum(EPaymentMethod),
  chequeNo: z.string().nullable(),
  chequeDate: z.string().nullable(),
  /** A bank or transaction reference. */
  reference: z.string().nullable(),
  /** What was actually received. */
  amount: z.number(),
  /** Staff member who posted and collected the receipt. */
  collectedByUserId: z.string().uuid().nullable().optional(),
  /** The cash or bank account it went into. */
  cashAccountId: z.string().uuid().nullable().optional(),
  allocatedAmount: z.number(),
  /** Paid back to the client out of the advance. */
  refundedAmount: z.number(),
  /** The advance still held: `amount − allocatedAmount − refundedAmount`. */
  unallocatedAmount: z.number(),
  status: z.nativeEnum(EClientReceiptStatus),
  notes: z.string().nullable(),
  postedAt: timestampSchema.nullable(),
  cancelledAt: timestampSchema.nullable(),
  cancelReason: z.string().nullable(),
  createdByUserId: z.string().uuid().nullable(),
  allocations: z.array(clientReceiptAllocationSchema).optional(),
  refunds: z.array(clientReceiptRefundSchema).optional(),
  /** Proof attached to this receipt, not to the invoices it settles. */
  documents: z.array(fileUploadSchema).optional(),
  company: z
    .object({
      id: z.string().uuid(),
      companyName: z.string().nullable(),
    })
    .nullish(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const clientReceiptAllocationInputSchema = z.object({
  billingId: z.string().uuid(),
  amount: z.coerce.number().positive(),
});

/** Saved as a draft — no invoice is settled until it is posted. */
export const createClientReceiptSchema = z.object({
  companyId: field(z.string().uuid(), {
    type: "combobox",
    label: "Client",
    required: true,
    order: 1,
  }),
  currency: documentCurrencyField(1.1),
  conversionRate: conversionRateField(1.2),
  receiptDate: field(z.coerce.date().optional(), {
    type: "date",
    label: "Receipt date",
    order: 2,
  }),
  method: field(
    z.nativeEnum(EPaymentMethod).optional().default(EPaymentMethod.CASH),
    { type: "select", label: "Method", order: 3 },
  ),
  amount: field(z.coerce.number().min(0), {
    type: "number",
    label: "Amount received",
    required: true,
    order: 4,
  }),
  /** The cash or bank account the money went into. */
  cashAccountId: field(
    z.string().uuid(),
    { type: "combobox", label: "Cash / bank account", required: true, order: 4.5 },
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
  notes: field(
    z.preprocess(emptyToNull, z.string().max(2000).nullable().optional()),
    { type: "textarea", label: "Notes", order: 8 },
  ),
  /** Payment proof files — attached to the receipt, max 10. */
  documentIds: field(z.array(z.string().uuid()).max(10).optional().default([]), {
    type: "hidden",
    order: 8.5,
  }),
  /** Which invoices it settles. None at all makes the whole receipt an advance. */
  allocations: field(
    z.array(clientReceiptAllocationInputSchema).max(500).optional().default([]),
    { type: "hidden", label: "Allocations", order: 9 },
  ),
});

export const updateClientReceiptSchema = createClientReceiptSchema.partial();

/** Setting more of a posted receipt's advance against invoices. */
export const allocateClientReceiptSchema = z.object({
  allocations: z.array(clientReceiptAllocationInputSchema).min(1).max(500),
  /** More proof, added to the receipt's — what it already holds stays. */
  documentIds: z.array(z.string().uuid()).max(10).optional().default([]),
});

/** A client's posted receipts that still hold an advance, oldest first. */
export const clientAdvancesQuerySchema = z.object({
  companyId: z.string().uuid(),
  /** Only advances in this currency — they settle invoices in their own. */
  currency: z.string().trim().min(1).optional(),
});

/** Paying part or all of a posted receipt's advance back to the client. */
export const refundClientReceiptSchema = z.object({
  amount: field(z.coerce.number().positive(), {
    type: "number",
    label: "Amount refunded",
    required: true,
    order: 1,
  }),
  refundDate: field(z.coerce.date().optional(), {
    type: "date",
    label: "Refund date",
    order: 2,
  }),
  method: field(
    z.nativeEnum(EPaymentMethod).optional().default(EPaymentMethod.CASH),
    { type: "select", label: "Method", order: 3 },
  ),
  /** The cash or bank account the money is paid from. */
  cashAccountId: field(z.string().uuid(), {
    type: "combobox",
    label: "Cash / bank account",
    required: true,
    order: 4,
  }),
  chequeNo: field(
    z.preprocess(emptyToNull, z.string().max(50).nullable().optional()),
    { type: "text", label: "Cheque no.", order: 5 },
  ),
  reference: field(
    z.preprocess(emptyToNull, z.string().max(100).nullable().optional()),
    { type: "text", label: "Reference", order: 6 },
  ),
  reason: field(z.string().trim().min(1).max(500), {
    type: "textarea",
    label: "Reason",
    required: true,
    order: 7,
  }),
});

/** The reversal carries this reason, so it is not optional. */
export const cancelClientReceiptSchema = z.object({
  reason: field(z.string().trim().min(1).max(500), {
    type: "textarea",
    label: "Reason",
    required: true,
    order: 1,
  }),
});

export const clientReceiptListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Number, cheque or reference",
    order: 1,
  }),
  status: field(z.nativeEnum(EClientReceiptStatus).optional(), {
    type: "select",
    label: "Status",
    filter: "eq",
    order: 2,
  }),
  companyId: field(z.string().uuid().optional(), {
    type: "combobox",
    label: "Client",
    filter: "eq",
    order: 3,
  }),
  method: field(z.nativeEnum(EPaymentMethod).optional(), {
    type: "select",
    label: "Method",
    filter: "eq",
    order: 4,
  }),
  collectedByUserId: field(z.string().uuid().optional(), {
    type: "hidden",
    filter: "eq",
    order: 5,
  }),
  receiptDate: field(queryDateRangeSchema, {
    type: "dateRange",
    label: "Date",
    filter: "between",
    order: 6,
  }),
});

/**
 * `GET /client-receipts/collected/{me,user/:userId}` — `?from=&to=` window
 * (defaults to the last 30 days).
 */
export const clientReceiptCollectedQuerySchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
});

export const clientReceiptCollectedCurrencySchema = z.object({
  currency: z.string(),
  totalCollected: z.number(),
  totalCount: z.number().int().nonnegative(),
});

/** What one user collected: posted receipts they took, per currency. */
export const clientReceiptCollectedSummarySchema = z.object({
  collectedByCurrency: z.array(clientReceiptCollectedCurrencySchema),
  totalCount: z.number().int().nonnegative(),
});
