import { z } from "zod";
import {
  queryDateRangeSchema,
  querySchema,
  timestampSchema,
} from "../../common/schema.js";
import { field } from "../../lib/field-meta.js";
import { ESubscriptionBillingCurrency } from "../subscription/enum.js";
import { userSchema } from "../user/schema.js";
import { fileUploadSchema } from "../file-upload/schema.js";
import {
  EIntegrationSubmissionStatus,
  EIntegrationType,
} from "../integration/enum.js";
import {
  EBillingBackupStatus,
  EBillingStatus,
  EBillingType,
  EPaymentMethod,
  ETaxAuthority,
} from "./enum.js";

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

/** Production `billing_line_items` (Payback) + `isTaxable`/`productId` deltas. */
export const billingLineItemSchema = z.object({
  id: z.string().uuid(),
  billingId: z.string().uuid(),
  description: z.string().max(500),
  quantity: z.number(),
  unitPrice: z.number(),
  notes: z.string().nullable(),
  /** Include this line when the invoice is filed with the tax authority. */
  isTaxable: z.boolean(),
  /** Legacy — superseded by `isTaxable` — a billing files with one authority. */
  taxAuthority: z.nativeEnum(ETaxAuthority).optional(),
  productId: z.string().uuid().nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const createBillingLineItemSchema = z.object({
  description: z.string().min(1).max(500),
  quantity: z.coerce.number().min(0).optional().default(1),
  unitPrice: z.coerce.number().min(0),
  notes: z.string().max(2000).nullable().optional(),
  isTaxable: z.coerce.boolean().optional().default(false),
  /** When set, billing creation deducts this quantity from product stock. */
  productId: z.string().uuid().nullable().optional(),
});

/** Computed, not stored — same formula the invoice renderer uses. */
export const billingTotalsSchema = z.object({
  subtotal: z.number(),
  taxAmount: z.number(),
  extraTax: z.number(),
  furtherTax: z.number(),
  bedTax: z.number(),
  withheld: z.number(),
  total: z.number(),
  payable: z.number(),
});

/** Free-form label/value pairs printed in the invoice's additional information grid. */
export const billingAdditionalInformationSchema = z
  .array(
    z.object({
      label: z.string().trim().min(1).max(100),
      value: z.string().trim().min(1).max(500),
    }),
  )
  .max(20);

/** Per-invoice display toggles — each key hides one section of the invoice. */
export const billingInvoiceSettingsSchema = z.object({
  hideLineItems: z.boolean().optional(),
  hideFbrDetails: z.boolean().optional(),
  hideBankDetails: z.boolean().optional(),
  hideAutoNote: z.boolean().optional(),
  hideAdditionalInformation: z.boolean().optional(),
  hideDueDate: z.boolean().optional(),
});

export const billingSchema = z.object({
  id: z.string().uuid(),
  /** Human-facing invoice number, assigned on issue. */
  invoiceRef: z.string().nullable().optional(),
  title: z.string().min(1).max(255),
  description: z.string().nullable(),
  status: z.nativeEnum(EBillingStatus),
  amount: z.number(),
  paidAmount: z.number().nullable(),
  taxRate: z.number().nullable(),
  issueDate: timestampSchema,
  dueDate: timestampSchema,
  type: z.nativeEnum(EBillingType),
  billingCurrency: z.nativeEnum(ESubscriptionBillingCurrency),
  recipientUserId: z.string().uuid().nullable(),
  collectedByUserId: z.string().uuid().nullable().optional(),
  extraTax: z.string().nullable().optional(),
  furtherTax: z.string().nullable().optional(),
  stWithheldAtSource: z.string().nullable().optional(),
  bedTax: z.number().nullable().optional(),
  /** Source-system document number (Excel import dedup key). */
  externalRef: z.string().nullable().optional(),
  otherType: z.string().nullable().optional(),
  conversionRate: z.number().nullable().optional(),
  notes: z.string().nullable().optional(),
  /** Filing fields — sent to the tax authority with the invoice. */
  hsCode: z.string().nullable().optional(),
  uoM: z.string().nullable().optional(),
  saleType: z.string().nullable().optional(),
  sroNo: z.string().nullable().optional(),
  itemNo: z.string().nullable().optional(),
  additionalInformation: billingAdditionalInformationSchema.nullable().optional(),
  invoiceSettings: billingInvoiceSettingsSchema.nullable().optional(),
  lineItems: z.array(billingLineItemSchema).optional(),
  totals: billingTotalsSchema.optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  recipientUser: userSchema.nullable().optional(),
  /** Payment proof / receipts uploaded when paying (Payback `billing_documents`). */
  documents: z.array(fileUploadSchema).optional(),
});

/**
 * Billing list filters. `search` covers title, description, invoice ref and
 * the recipient's name / email; the money filters are a min/max pair on
 * `amount`, and the date ranges cover issue and due dates.
 */
export const billingListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Title, invoice ref, recipient",
    order: 1,
  }),
  status: field(z.nativeEnum(EBillingStatus).optional(), {
    type: "select",
    label: "Status",
    filter: "eq",
    order: 2,
  }),
  type: field(z.nativeEnum(EBillingType).optional(), {
    type: "select",
    label: "Type",
    filter: "eq",
    order: 3,
  }),
  billingCurrency: field(z.nativeEnum(ESubscriptionBillingCurrency).optional(), {
    type: "select",
    label: "Currency",
    filter: "eq",
    order: 4,
  }),
  /** Outstanding-balance filters — the amount invoiced, not the paid part. */
  amountMin: field(z.coerce.number().optional(), {
    type: "number",
    label: "Min amount",
    filter: "gte",
    filterColumn: "amount",
    order: 5,
  }),
  amountMax: field(z.coerce.number().optional(), {
    type: "number",
    label: "Max amount",
    filter: "lte",
    filterColumn: "amount",
    order: 6,
  }),
  issueDate: field(queryDateRangeSchema, {
    type: "dateRange",
    label: "Issued",
    filter: "between",
    order: 7,
  }),
  dueDate: field(queryDateRangeSchema, {
    type: "dateRange",
    label: "Due",
    filter: "between",
    order: 8,
  }),
  /** Set by detail pages, not by the filter bar. */
  recipientUserId: field(z.string().uuid().optional(), {
    type: "hidden",
    filter: "eq",
  }),
  collectedByUserId: field(z.string().uuid().optional(), {
    type: "hidden",
    filter: "eq",
  }),
});

export const createBillingSchema = z.object({
  title: z.string().min(1).max(255),
  description: z.string().nullable().optional(),
  /** Source-system document number (Excel import dedup key). */
  externalRef: z.string().max(100).nullable().optional(),
  amount: z.number().nonnegative(),
  taxRate: z.number().nonnegative().optional().default(0),
  issueDate: z.coerce.date(),
  dueDate: z.coerce.date(),
  type: z.nativeEnum(EBillingType).default(EBillingType.SALE_INVOICE),
  billingCurrency: z
    .nativeEnum(ESubscriptionBillingCurrency)
    .default(ESubscriptionBillingCurrency.USD),
  conversionRate: z.number().nullable().optional(),
  notes: z.string().nullable().optional(),
  recipientUserId: z.string().uuid(),
  hsCode: z.string().max(50).nullable().optional(),
  uoM: z.string().max(100).nullable().optional(),
  saleType: z.string().max(100).nullable().optional(),
  sroNo: z.string().max(100).nullable().optional(),
  itemNo: z.string().max(50).nullable().optional(),
  extraTax: z.string().max(50).nullable().optional(),
  furtherTax: z.string().max(50).nullable().optional(),
  stWithheldAtSource: z.string().max(50).nullable().optional(),
  bedTax: z.coerce.number().min(0).max(100).nullable().optional(),
  additionalInformation: billingAdditionalInformationSchema.nullable().optional(),
  invoiceSettings: billingInvoiceSettingsSchema.nullable().optional(),
  /** Optional — creating with line items deducts stock for any with a productId. */
  lineItems: z.array(createBillingLineItemSchema).optional(),
});

/**
 * Flat create-billing UI schema (SchemaForm-ready). Excludes `lineItems`
 * (built as its own repeatable sub-list in the form, not schema-generated).
 * Tax-authority submission is a separate action (`send-integration`). The lookup
 * catalog fields (hsCode/uoM/saleType/sroNo/itemNo) ARE included below as
 * selects — they're fed from the lookup catalogs at the form layer via
 * `fieldConfig` options.
 */
export const createBillingFormSchema = z.object({
  title: field(z.string().min(1).max(255), {
    type: "text",
    label: "Title",
    required: true,
    order: 1,
  }),
  description: field(
    z.preprocess(emptyToNull, z.string().max(5000).nullable().optional()),
    {
      type: "textarea",
      label: "Description",
      order: 2,
    },
  ),
  recipientUserId: field(z.string().uuid(), {
    type: "select",
    label: "Recipient",
    required: true,
    order: 3,
  }),
  type: field(
    z.nativeEnum(EBillingType).optional().default(EBillingType.SALE_INVOICE),
    {
      type: "select",
      label: "Type",
      required: true,
      order: 4,
      options: Object.values(EBillingType).map((value) => ({
        label: value,
        value,
      })),
    },
  ),
  billingCurrency: field(
    z
      .nativeEnum(ESubscriptionBillingCurrency)
      .optional()
      .default(ESubscriptionBillingCurrency.USD),
    {
      type: "select",
      label: "Currency",
      order: 5,
      options: Object.values(ESubscriptionBillingCurrency).map((value) => ({
        label: value,
        value,
      })),
    },
  ),
  amount: field(z.coerce.number().nonnegative(), {
    type: "number",
    label: "Amount",
    required: true,
    order: 6,
  }),
  taxRate: field(z.coerce.number().nonnegative().optional().default(0), {
    type: "number",
    label: "Tax rate (%)",
    order: 7,
  }),
  bedTax: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().min(0).max(100).nullable().optional(),
    ),
    {
      type: "number",
      label: "Bed tax (%)",
      order: 8,
    },
  ),
  extraTax: field(
    z.preprocess(emptyToNull, z.string().max(50).nullable().optional()),
    {
      type: "text",
      label: "Extra tax",
      order: 9,
    },
  ),
  furtherTax: field(
    z.preprocess(emptyToNull, z.string().max(50).nullable().optional()),
    {
      type: "text",
      label: "Further tax",
      order: 10,
    },
  ),
  stWithheldAtSource: field(
    z.preprocess(emptyToNull, z.string().max(50).nullable().optional()),
    {
      type: "text",
      label: "Withheld at source",
      order: 11,
    },
  ),
  hsCode: field(
    z.preprocess(emptyToNull, z.string().max(50).nullable().optional()),
    {
      type: "select",
      label: "HS code",
      order: 111,
    },
  ),
  uoM: field(
    z.preprocess(emptyToNull, z.string().max(100).nullable().optional()),
    {
      type: "select",
      label: "Unit of measurement",
      order: 112,
    },
  ),
  saleType: field(
    z.preprocess(emptyToNull, z.string().max(100).nullable().optional()),
    {
      type: "select",
      label: "Sale type",
      order: 113,
    },
  ),
  sroNo: field(
    z.preprocess(emptyToNull, z.string().max(100).nullable().optional()),
    {
      type: "select",
      label: "SRO no.",
      order: 114,
    },
  ),
  itemNo: field(
    z.preprocess(emptyToNull, z.string().max(50).nullable().optional()),
    {
      type: "select",
      label: "Item no.",
      order: 115,
    },
  ),
  issueDate: field(z.coerce.date(), {
    type: "date",
    label: "Issue date",
    required: true,
    order: 12,
  }),
  dueDate: field(z.coerce.date(), {
    type: "date",
    label: "Due date",
    required: true,
    order: 13,
  }),
  notes: field(
    z.preprocess(emptyToNull, z.string().max(5000).nullable().optional()),
    {
      type: "textarea",
      label: "Notes",
      order: 15,
    },
  ),
});

/** Edit-billing UI schema (SchemaForm-ready) — the flat create fields, all optional. */
export const updateBillingFormSchema = createBillingFormSchema.partial();

/**
 * PATCH /billings/:id — the flat edit fields plus the invoice extras, which
 * the form edits outside SchemaForm. Line items are not edited here.
 */
export const updateBillingSchema = updateBillingFormSchema.extend({
  additionalInformation: billingAdditionalInformationSchema.nullable().optional(),
  invoiceSettings: billingInvoiceSettingsSchema.optional(),
});

/** PATCH /billings/:id/pay body. */
export const payBillingSchema = z.object({
  paidAmount: field(z.coerce.number().nonnegative(), {
    type: "number",
    label: "Paid amount",
    required: true,
    order: 1,
  }),
  method: field(
    z.nativeEnum(EPaymentMethod).optional().default(EPaymentMethod.CASH),
    {
      type: "select",
      label: "Payment method",
      order: 2,
    },
  ),
  /** Payment proof / receipts (uploaded file ids) — attached to the billing, max 10. */
  documentIds: field(z.array(z.string().uuid()).max(10).optional().default([]), {
    type: "hidden",
    order: 4,
  }),
  note: field(
    z.preprocess(emptyToNull, z.string().max(1000).nullable().optional()),
    {
      type: "textarea",
      label: "Note",
      order: 3,
    },
  ),
});

/** PATCH /billings/:id/notes body. */
export const updateBillingNotesSchema = z.object({
  notes: field(
    z.preprocess(emptyToNull, z.string().max(5000).nullable().optional()),
    {
      type: "textarea",
      label: "Notes",
      order: 1,
    },
  ),
});

/** Append-only per-billing event log (status changes, payments, emails, …). */
export const billingHistorySchema = z.object({
  id: z.string().uuid(),
  billingId: z.string().uuid(),
  status: z.nativeEnum(EBillingStatus),
  source: z.string(),
  message: z.string().nullable().optional(),
  metadata: z.record(z.unknown()).nullable().optional(),
  occurredAt: timestampSchema.nullable().optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const billingHistoryListQuerySchema = querySchema.extend({
  billingId: z.string().uuid().optional(),
});

/**
 * Body for the non-payment status transitions (`cancel` / `refund` / `fail`).
 * The old system's single `updateBillingStatus` also took `amount`; that path
 * is `payBillingSchema` here, so only the audit fields remain.
 */
export const billingStatusChangeSchema = z.object({
  message: field(
    z.preprocess(emptyToNull, z.string().max(255).nullable().optional()),
    {
      type: "textarea",
      label: "Reason",
      order: 1,
    },
  ),
  metadata: z.record(z.unknown()).nullable().optional(),
});

/**
 * `POST /billings/:id/send-integration` body — which tax authority to submit
 * to. The type must be on the business's active plan and enabled for it.
 */
export const sendBillingIntegrationSchema = z.object({
  type: z.nativeEnum(EIntegrationType),
});

/**
 * `GET /billings/:id/integrations` — one entry per integration the billing
 * may be sent to (active plan ∩ the business's enabled integrations), with
 * the latest submission state for this billing.
 */
export const billingIntegrationOptionSchema = z.object({
  type: z.nativeEnum(EIntegrationType),
  companyName: z.string().nullable(),
  ntn: z.string().nullable(),
  /** `null` = never sent. */
  status: z.nativeEnum(EIntegrationSubmissionStatus).nullable(),
  submittedAt: timestampSchema.nullable(),
  invoices: z.array(z.string()).nullable(),
});

/** `GET /billings/preview-invoice-number` — next number, nothing persisted. */
export const invoiceNumberPreviewSchema = z.object({
  invoiceNumber: z.string(),
});

/** One currency bucket of what a recipient still owes. */
export const billingOutstandingTotalSchema = z.object({
  billingCurrency: z.string(),
  totalAmount: z.number(),
  totalCount: z.number().int().nonnegative(),
});

export const billingOutstandingSummarySchema = z.object({
  totalOutstanding: z.array(billingOutstandingTotalSchema),
  totalOutstandingCount: z.number().int().nonnegative(),
});

/** `?from=&to=` window for the collected-by-staff report (defaults to last 30 days). */
export const billingCollectedQuerySchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
});

export const billingCollectedCurrencySchema = z.object({
  currency: z.string(),
  totalCollected: z.number(),
  totalCount: z.number().int().nonnegative(),
});

export const billingCollectedSummarySchema = z.object({
  collectedByCurrency: z.array(billingCollectedCurrencySchema),
  totalCount: z.number().int().nonnegative(),
});

/** `POST /billings/import/excel` — multipart body beside the `file` part. */
export const billingImportSchema = z.object({
  recipientUserId: z.string().uuid().optional(),
  /**
   * Which client company profile the sheet's NTNs are matched against.
   * Omitted means the default profile — the only choice for a business with
   * no integrations. A value requires that integration on the business.
   */
  integrationType: z
    .preprocess(
      (v) => (v === "" || v === "DEFAULT" ? undefined : v),
      z.nativeEnum(EIntegrationType).optional(),
    ),
  createClient: z
    .preprocess((v) => (v === "true" ? true : v === "false" ? false : v),
      z.boolean().optional().default(false),
    ),
});

export const billingImportResultSchema = z.object({
  success: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
  notFoundNtns: z.array(z.string()),
  errors: z.array(z.object({ ntn: z.string(), error: z.string() })),
  message: z.string(),
});

export const billingBackupSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid().nullable(),
  fileName: z.string(),
  filePath: z.string(),
  fileSize: z.number(),
  startDate: z.string().nullable().optional(),
  endDate: z.string().nullable().optional(),
  status: z.nativeEnum(EBillingBackupStatus),
  message: z.string().nullable().optional(),
  /** Billing filters the backup was built with; `null` = all billings. */
  filters: z.record(z.string()).nullable().optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

/** Select sentinel for "no filter" (Radix selects can't hold an empty value). */
export const BACKUP_FILTER_ALL = "__all__";

const allToUndefined = (v: unknown) =>
  v === "" || v === null || v === BACKUP_FILTER_ALL ? undefined : v;

/** `[from, to]` from the date-range picker (either end may be null). */
const backupDateRangeSchema = z
  .array(z.union([z.null(), z.coerce.date()]))
  .max(2)
  .optional();

/**
 * `POST /billings-backups` — which billings go into the backup. Every filter
 * is optional; none set backs up every billing in scope.
 */
export const createBillingBackupSchema = z.object({
  /** Set by detail pages — the backup is then taken for that recipient only. */
  userId: field(z.string().uuid().optional(), {
    type: "hidden",
    order: 0,
  }),
  status: field(
    z.preprocess(allToUndefined, z.nativeEnum(EBillingStatus).optional()),
    { type: "select", label: "Billing status", order: 1 },
  ),
  type: field(
    z.preprocess(allToUndefined, z.nativeEnum(EBillingType).optional()),
    { type: "select", label: "Type", order: 2 },
  ),
  billingCurrency: field(
    z.preprocess(
      allToUndefined,
      z.nativeEnum(ESubscriptionBillingCurrency).optional(),
    ),
    { type: "select", label: "Currency", order: 3 },
  ),
  issueDate: field(backupDateRangeSchema, {
    type: "dateRange",
    label: "Issue date",
    order: 4,
  }),
  dueDate: field(backupDateRangeSchema, {
    type: "dateRange",
    label: "Due date",
    order: 5,
  }),
});

export const billingBackupListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "File name or message",
    order: 1,
  }),
  status: field(z.nativeEnum(EBillingBackupStatus).optional(), {
    type: "select",
    label: "Status",
    filter: "eq",
    order: 2,
  }),
  userId: z.string().uuid().optional(),
});
