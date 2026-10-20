import { z } from "zod";
import {
  queryDateRangeSchema,
  querySchema,
  timestampSchema,
} from "../../common/schema";
import { field } from "../../lib/field-meta";
import { EPaymentStatus } from "../../lib/payment-status";
import { ESubscriptionBillingCurrency } from "../subscription/enum";
import { companySchema } from "../company/schema";
import {
  EIntegrationEnvironment,
  EIntegrationSendAction,
  EIntegrationSubmissionStatus,
  EIntegrationType,
} from "../integration/enum";
import {
  EBillingBackupStatus,
  EBillingHistoryAction,
  EBillingStatus,
  EBillingType,
  ECreditNoteStatus,
  EReturnStatus,
  ETaxAuthority,
} from "./enum";
import { fileUploadSchema } from "../file-upload/schema";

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
  /**
   * Set when the line moved stock: the warehouse it left (or, on a credit
   * note, came back to), what one unit cost at that moment and the cost of the
   * whole line — the cost of goods sold. `null` on a line that moved nothing.
   */
  warehouseId: z.string().uuid().nullable().optional(),
  unitCost: z.number().nullable().optional(),
  costAmount: z.number().nullable().optional(),
  /** When the line's stock was put back — the invoice was cancelled or refunded. */
  stockReturnedAt: timestampSchema.nullable().optional(),
  /** On a credit note: the invoice line the goods are coming back from. */
  sourceLineItemId: z.string().uuid().nullable().optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const createBillingLineItemSchema = z.object({
  description: z.string().min(1).max(500),
  quantity: z.coerce.number().min(0).optional().default(1),
  unitPrice: z.coerce.number().min(0),
  notes: z.string().max(2000).nullable().optional(),
  isTaxable: z.coerce.boolean().optional().default(false),
  /**
   * The product sold. Once the business has inventory on, a line naming a
   * stock item takes its quantity (in the product's base unit) out of stock —
   * or, on a credit note, puts it back.
   */
  productId: z.string().uuid().nullable().optional(),
  /** Where the stock leaves from. Blank is the product's default warehouse. */
  warehouseId: z.string().uuid().nullable().optional(),
  /**
   * On a credit note raised against an invoice: the line of that invoice the
   * goods are coming back from. The quantity cannot pass what was sold on it,
   * less what has already come back.
   */
  sourceLineItemId: z.string().uuid().nullable().optional(),
});

/**
 * Computed, never stored. The runtime mirror of `IBillingTotals` in
 * `contracts/src/lib/billing-totals.ts` — `calculateBillingTotals` there is the
 * single formula the server, the invoice renderer and the client all use, so
 * keep the two in step.
 */
export const billingTotalsSchema = z.object({
  subtotal: z.number(),
  taxableSubtotal: z.number(),
  nonTaxableSubtotal: z.number(),
  discountRate: z.number(),
  discountAmount: z.number(),
  base: z.number(),
  taxableBase: z.number(),
  usesFed: z.boolean(),
  mainTaxRate: z.number(),
  mainTaxAmount: z.number(),
  salesTaxAmount: z.number(),
  fedPayableAmount: z.number(),
  extraTaxRate: z.number(),
  extraTaxAmount: z.number(),
  furtherTaxRate: z.number(),
  furtherTaxAmount: z.number(),
  bedTaxRate: z.number(),
  bedTaxAmount: z.number(),
  withholdingRate: z.number(),
  withholdingAmount: z.number(),
  /** Subtotal + taxes — the figure the tax authority is told about. */
  subTotal: z.number(),
  /** Sub total after ST withheld at source. */
  total: z.number(),
  /** Taxable total + non-taxable items — the base of bed tax and discount. */
  combinedTotal: z.number(),
  /** After discount and bed tax — what is actually payable. */
  grandTotal: z.number(),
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
  // Whole sections
  hideLineItems: z.boolean().optional(),
  /** The whole FBR strip: HS code, UoM, sale type, SRO, item S. No. */
  hideFbrDetails: z.boolean().optional(),
  hideBankDetails: z.boolean().optional(),
  hideAutoNote: z.boolean().optional(),
  hideAdditionalInformation: z.boolean().optional(),
  hideDueDate: z.boolean().optional(),
  hideStatus: z.boolean().optional(),

  // Buyer fields. The email is the buyer company's own.
  hideClientEmail: z.boolean().optional(),
  hideClientPhone: z.boolean().optional(),
  hideClientAddress: z.boolean().optional(),
  hideClientNtn: z.boolean().optional(),
  hideClientStrn: z.boolean().optional(),

  /** The name of the user who owns the buyer company. */
  hideBuyerOwnerName: z.boolean().optional(),

  // Seller fields. The email is the seller company's own.
  hideSellerEmail: z.boolean().optional(),
  hideSellerAddress: z.boolean().optional(),
  hideSellerPhone: z.boolean().optional(),
  hideSellerNtn: z.boolean().optional(),
  hideSellerStrn: z.boolean().optional(),

  /** The name of the user who owns the seller company. */
  hideSellerOwnerName: z.boolean().optional(),

  // Individual FBR strip entries, for hiding one without hiding the strip
  hideHsCode: z.boolean().optional(),
  hideUoM: z.boolean().optional(),
  hideSaleType: z.boolean().optional(),
  hideSroNo: z.boolean().optional(),
  hideItemNo: z.boolean().optional(),

  // Totals rows. Each hides the row only — the total still counts the amount.
  hideFedPayable: z.boolean().optional(),
  hideDiscount: z.boolean().optional(),
  hideExtraTax: z.boolean().optional(),
  hideFurtherTax: z.boolean().optional(),
  hideStWithheld: z.boolean().optional(),
  /** The grand total spelled out under the totals. */
  hideAmountInWords: z.boolean().optional(),
  /** The paid amount and remaining rows. */
  hidePaidAmount: z.boolean().optional(),
  /** The conversion rate and the grand total in the converted currency. */
  hideConversion: z.boolean().optional(),

  /** Space above the invoice in px, 0–200. Defaults to 72. */
  topSpacing: z.coerce.number().min(0).max(200).optional(),
});

export const billingSchema = z.object({
  id: z.string().uuid(),
  /** Human-facing invoice number, assigned on issue. */
  invoiceRef: z.string().nullable().optional(),
  title: z.string().min(1).max(255),
  description: z.string().nullable(),
  status: z.nativeEnum(EBillingStatus),
  amount: z.number(),
  /** Settled so far by receipt allocations and credit applied to it. */
  paidAmount: z.number().nullable(),
  /** Worked out from `amount`, `paidAmount` and `dueDate` — never stored. */
  paymentStatus: z.nativeEnum(EPaymentStatus).optional(),
  outstandingAmount: z.number().optional(),
  isOverdue: z.boolean().optional(),
  /**
   * Filed with a tax authority. Tax rates, filing details and
   * line items are then final; general info, invoice settings and notes may
   * still change. A tax correction is a credit note or a debit note.
   */
  submittedToTaxAuthority: z.boolean().optional(),
  taxRate: z.number().nullable(),
  issueDate: timestampSchema,
  dueDate: timestampSchema,
  type: z.nativeEnum(EBillingType),
  billingCurrency: z.nativeEnum(ESubscriptionBillingCurrency),
  companyId: z.string().uuid().nullable(),
  /** Percentages (0–100), not flat amounts. */
  extraTax: z.number().nullable().optional(),
  furtherTax: z.number().nullable().optional(),
  stWithheldAtSource: z.number().nullable().optional(),
  bedTax: z.number().nullable().optional(),
  /** When above zero it replaces sales tax. */
  fedPayable: z.number().nullable().optional(),
  discount: z.number().nullable().optional(),
  /** Source-system document number (Excel import dedup key). */
  externalRef: z.string().nullable().optional(),
  otherType: z.string().nullable().optional(),
  conversionRate: z.number().nullable().optional(),
  /**
   * What `conversionRate` converts into — the business's default currency
   * when the rate was saved, so a later change of default leaves it right.
   */
  conversionCurrency: z.nativeEnum(ESubscriptionBillingCurrency).nullable().optional(),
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
  /** Supporting documents attached to the billing, not payment proof. */
  documents: z.array(fileUploadSchema).optional(),
  totals: billingTotalsSchema.optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  /** On a credit note: the invoice it returns against. */
  sourceBillingId: z.string().uuid().nullable().optional(),
  /** Its number and title, for showing the link. */
  sourceBilling: z
    .object({
      id: z.string().uuid(),
      invoiceRef: z.string().nullable().optional(),
      title: z.string(),
    })
    .nullable()
    .optional(),
  /**
   * On a credit note: the invoice its credit was set against, and how much of
   * it. The rest of the credit is still the client's to use or be paid back.
   */
  creditAppliedBillingId: z.string().uuid().nullable().optional(),
  creditAppliedAmount: z.number().optional(),
  /** On a credit note: how much of its credit is used. Null on anything else. */
  creditStatus: z.nativeEnum(ECreditNoteStatus).nullable().optional(),
  /** On a sales invoice: how much of its goods came back. Null while none. */
  returnStatus: z.nativeEnum(EReturnStatus).nullable().optional(),
  /** The company billed. Its `user` is the portal account that receives it. */
  company: companySchema.nullable().optional(),
});

/**
 * Billing list filters. `search` covers title, description, invoice ref and
 * the company name and its owner's name / email; the money filters are a min/max pair on
 * `amount`, and the date ranges cover issue and due dates.
 */
export const billingListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Title, invoice ref, recipient",
    order: 1,
  }),
  /**
   * The status a row shows (`billingDisplayStatus`): paid, partly paid and
   * overdue come from the money and the due date, so the server matches it
   * in SQL rather than on the `status` column.
   */
  status: field(z.nativeEnum(EBillingStatus).optional(), {
    type: "select",
    label: "Status",
    order: 2,
  }),
  type: field(z.nativeEnum(EBillingType).optional(), {
    type: "select",
    label: "Type",
    filter: "eq",
    order: 3,
  }),
  /** On credit notes: how much of their credit is used. */
  creditStatus: field(z.nativeEnum(ECreditNoteStatus).optional(), {
    type: "select",
    label: "Credit",
    filter: "eq",
    order: 3.5,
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
  companyId: field(z.string().uuid().optional(), {
    type: "hidden",
    filter: "eq",
  }),
  /**
   * Every billing across all companies one user owns — what the business and
   * client detail pages and the client dashboard scope on, now that a person
   * may own several companies.
   */
  companyUserId: field(z.string().uuid().optional(), {
    type: "hidden",
    filter: "eq",
    filterColumn: "company.userId",
  }),
  /** The credit notes raised against one invoice. */
  sourceBillingId: field(z.string().uuid().optional(), {
    type: "hidden",
    filter: "eq",
  }),
});

/**
 * The rate one tax authority files a billing at: billing currency → that
 * authority's currency. Fixed on the billing's filing row before it is sent.
 */
export const taxFilingRateSchema = z.object({
  type: z.nativeEnum(EIntegrationType),
  conversionRate: z.coerce.number().positive(),
});

export const createBillingSchema = z.object({
  title: z.string().min(1).max(255),
  /**
   * The tax authorities this billing is filed with once it is created — the
   * ones ticked on the form. Empty or omitted files nowhere.
   */
  integrationTypes: z.array(z.nativeEnum(EIntegrationType)).optional(),
  /**
   * One rate per ticked authority whose currency differs from the billing's.
   * Required for those; ignored for the rest.
   */
  taxFilingRates: z.array(taxFilingRateSchema).optional(),
  description: z.string().nullable().optional(),
  /** Source-system document number (Excel import dedup key). */
  externalRef: z.string().max(100).nullable().optional(),
  /**
   * Invoice number. Must be unique within the tenant; left blank, the next
   * number in the sequence is assigned.
   */
  invoiceRef: z.string().trim().max(50).nullable().optional(),
  // No `amount`: it is always the line-items grand total, computed server-side.
  taxRate: z.number().nonnegative().optional().default(0),
  issueDate: z.coerce.date(),
  dueDate: z.coerce.date(),
  type: z.nativeEnum(EBillingType).default(EBillingType.SALE_INVOICE),
  billingCurrency: z
    .nativeEnum(ESubscriptionBillingCurrency)
    .default(ESubscriptionBillingCurrency.USD),
  conversionRate: z.number().nullable().optional(),
  notes: z.string().nullable().optional(),
  companyId: z.string().uuid(),
  hsCode: z.string().max(50).nullable().optional(),
  uoM: z.string().max(100).nullable().optional(),
  saleType: z.string().max(100).nullable().optional(),
  sroNo: z.string().max(100).nullable().optional(),
  itemNo: z.string().max(50).nullable().optional(),
  extraTax: z.coerce.number().min(0).max(100).nullable().optional(),
  furtherTax: z.coerce.number().min(0).max(100).nullable().optional(),
  stWithheldAtSource: z.coerce.number().min(0).max(100).nullable().optional(),
  bedTax: z.coerce.number().min(0).max(100).nullable().optional(),
  fedPayable: z.coerce.number().min(0).max(100).nullable().optional(),
  discount: z.coerce.number().min(0).max(100).nullable().optional(),
  additionalInformation: billingAdditionalInformationSchema.nullable().optional(),
  invoiceSettings: billingInvoiceSettingsSchema.nullable().optional(),
  /** Optional — creating with line items deducts stock for any with a productId. */
  lineItems: z.array(createBillingLineItemSchema).optional(),
  /**
   * For a credit note: the invoice the goods are coming back from. Its lines
   * then name the invoice lines they return (`sourceLineItemId`).
   */
  sourceBillingId: z.string().uuid().nullable().optional(),
  /**
   * For a credit note against an invoice: `false` when no goods come back — a
   * price correction or a discount. It credits the client and the tax like any
   * credit note, and moves no stock. Blank means goods are returned.
   */
  returnsGoods: z.boolean().optional(),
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
  companyId: field(z.string().uuid(), {
    type: "combobox",
    label: "Company",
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
  /**
   * Today's rate, `billingCurrency` → the business's default currency — the
   * commercial invoice's rate. Each tax authority's own rate is asked for, and
   * kept, separately when the billing is filed with it.
   */
  conversionRate: field(
    z.preprocess(
      emptyToNull,
      z.coerce.number().positive().nullable().optional(),
    ),
    {
      type: "number",
      label: "Conversion rate",
      order: 6,
    },
  ),
  taxRate: field(z.coerce.number().nonnegative().optional().default(0), {
    type: "select",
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
    z.preprocess(emptyToNull, z.coerce.number().min(0).max(100).nullable().optional()),
    {
      type: "number",
      label: "Extra tax (%)",
      order: 9,
    },
  ),
  furtherTax: field(
    z.preprocess(emptyToNull, z.coerce.number().min(0).max(100).nullable().optional()),
    {
      type: "number",
      label: "Further tax (%)",
      order: 10,
    },
  ),
  stWithheldAtSource: field(
    z.preprocess(emptyToNull, z.coerce.number().min(0).max(100).nullable().optional()),
    {
      type: "number",
      label: "Withheld at source (%)",
      order: 11,
    },
  ),
  fedPayable: field(
    z.preprocess(emptyToNull, z.coerce.number().min(0).max(100).nullable().optional()),
    {
      type: "number",
      label: "FED payable (%)",
      placeholder: "Replaces sales tax when set",
      order: 11.5,
    },
  ),
  discount: field(
    z.preprocess(emptyToNull, z.coerce.number().min(0).max(100).nullable().optional()),
    {
      type: "number",
      label: "Discount (%)",
      order: 11.6,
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
/** The type is fixed once a billing is raised, so the edit form has no type. */
export const updateBillingFormSchema = createBillingFormSchema
  .omit({ type: true })
  .partial();

/**
 * PATCH /billings/:id — the flat edit fields plus the invoice extras, which
 * the form edits outside SchemaForm. Line items are not edited here.
 */
export const updateBillingSchema = updateBillingFormSchema.extend({
  /** A new invoice number — unique within the tenant; blank keeps the current one. */
  invoiceRef: z.preprocess(
    emptyToNull,
    z.string().trim().max(50).nullable().optional(),
  ),
  additionalInformation: billingAdditionalInformationSchema.nullable().optional(),
  invoiceSettings: billingInvoiceSettingsSchema.optional(),
  /**
   * Refused rather than stripped: line items have their own endpoint, which
   * enforces the submitted-invoice lock and the paid-amount floor. Dropping
   * them silently would answer 200 for an edit that never happened.
   */
  lineItems: z
    .undefined({
      invalid_type_error:
        "Line items are edited through PATCH /billings/:id/line-items",
    })
    .optional(),
  /**
   * Refused the same way: an invoice turned credit note (or back) would
   * leave its stock, payments and returns meaning the wrong thing.
   */
  type: z
    .undefined({
      invalid_type_error: "A billing's type is set when it is raised and cannot be changed",
    })
    .optional(),
});

/** PATCH /billings/:id/line-items — replaces the invoice's line items. */
export const updateBillingLineItemsSchema = z.object({
  lineItems: z.array(createBillingLineItemSchema).min(1),
});

/**
 * `POST /billings/:id/duplicate` body. A copy needs its own invoice number, so
 * the caller is asked for one (blank = next in the sequence) and a title.
 */
export const duplicateBillingSchema = z.object({
  title: field(z.string().trim().min(1).max(255), {
    type: "text",
    label: "Title",
    required: true,
    order: 1,
  }),
  invoiceRef: field(
    z.preprocess(emptyToNull, z.string().trim().max(50).nullable().optional()),
    {
      type: "text",
      label: "Invoice number",
      order: 2,
    },
  ),
  /** The copy's recipient — omitted keeps the source's. */
  companyId: field(z.string().uuid().optional(), {
    type: "combobox",
    label: "Company",
    order: 3,
  }),
});

/** PATCH /billings/:id/apply-credit body — the invoice a credit note's credit is set against. */
export const applyBillingCreditSchema = z.object({
  billingId: z.string().uuid(),
});

/**
 * A line of an invoice as a credit note may return it: what was sold, what
 * has already come back, and what is left to return.
 */
export const billingReturnableLineSchema = z.object({
  id: z.string().uuid(),
  description: z.string(),
  productId: z.string().uuid().nullable(),
  unitPrice: z.number(),
  isTaxable: z.boolean(),
  soldQuantity: z.number(),
  returnedQuantity: z.number(),
  returnableQuantity: z.number(),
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

/** PATCH /billings/:id/documents body — supporting files, not payment proof. */
export const updateBillingDocumentsSchema = z.object({
  documentIds: z.array(z.string().uuid()).max(10),
});

/** Append-only per-billing event log (status changes, payments, emails, …). */
export const billingHistorySchema = z.object({
  id: z.string().uuid(),
  billingId: z.string().uuid(),
  action: z.nativeEnum(EBillingHistoryAction),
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
 * Payment recording is handled by client receipts, so only audit fields remain.
 */
/**
 * `POST /billings/:id/send-email` body. Blank `to` sends to the billed
 * company's owner, as before; `message` is added above the invoice summary.
 */
export const sendBillingEmailSchema = z.object({
  to: field(
    z.preprocess(
      emptyToNull,
      z.string().trim().email().max(255).nullable().optional(),
    ),
    { type: "email", label: "Send to", order: 1 },
  ),
  message: field(
    z.preprocess(emptyToNull, z.string().trim().max(2000).nullable().optional()),
    { type: "textarea", label: "Message", order: 2 },
  ),
});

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
 * to. The business must have that integration enabled.
 */
export const sendBillingIntegrationSchema = z.object({
  type: z.nativeEnum(EIntegrationType),
  /** The authority's sandbox account or its live one — each has its own token. */
  environment: z.nativeEnum(EIntegrationEnvironment),
  /** Only check the invoice (sandbox), or check and file it. */
  action: z
    .nativeEnum(EIntegrationSendAction)
    .default(EIntegrationSendAction.SUBMIT),
  /**
   * Billing currency → the authority's currency, when they differ. Replaces
   * the rate saved on the filing; omitted, the saved rate is used.
   */
  conversionRate: z.coerce.number().positive().optional(),
});

/**
 * `GET /billings/integrations` lists the same shape before a billing exists
 * (the create form's "file with" choice), with the status fields `null`.
 *
 * `GET /billings/:id/integrations` — one entry per integration the billing
 * may be sent to (the seller's enabled integrations), with
 * the latest submission state for this billing.
 */
export const billingIntegrationOptionSchema = z.object({
  type: z.nativeEnum(EIntegrationType),
  /** The currency this authority is filed in. */
  currency: z.nativeEnum(ESubscriptionBillingCurrency),
  /** The rate saved on this billing's filing; `null` before there is one. */
  conversionRate: z.number().nullable(),
  companyName: z.string().nullable(),
  ntn: z.string().nullable(),
  /** `null` = never sent. */
  status: z.nativeEnum(EIntegrationSubmissionStatus).nullable(),
  submittedAt: timestampSchema.nullable(),
  invoices: z.array(z.string()).nullable(),
  /** The sandbox account's latest result — kept apart from the live one. */
  sandboxStatus: z.nativeEnum(EIntegrationSubmissionStatus).nullable(),
  sandboxSubmittedAt: timestampSchema.nullable(),
  sandboxInvoices: z.array(z.string()).nullable(),
  /** The rate saved on the sandbox filing — never the production one. */
  sandboxConversionRate: z.number().nullable(),
  /** The sandbox has checked and accepted this invoice. */
  sandboxVerified: z.boolean(),
  /** The authority offers a check — without one, there is nothing to verify. */
  canVerify: z.boolean(),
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

/** `POST /billings/import/excel` — multipart body beside the `file` part. */
export const billingImportSchema = z.object({
  /** Pins every row to one company; otherwise each row resolves by its NTN. */
  companyId: z.string().uuid().optional(),
  createClient: z
    .preprocess((v) => (v === "true" ? true : v === "false" ? false : v),
      z.boolean().optional().default(false),
    ),
  /**
   * The tax authorities every imported row is filed with — the import dialog's
   * ticked choices, comma-separated as multipart sends them. Blank or omitted
   * files nothing.
   */
  integrationTypes: z.preprocess(
    (v) =>
      typeof v === "string"
        ? v.split(",").map((type) => type.trim()).filter(Boolean)
        : v,
    z.array(z.nativeEnum(EIntegrationType)).optional(),
  ),
  /**
   * Rates for the ticked authorities whose currency differs from the
   * business's default currency — every row is imported in that currency.
   * JSON, as multipart sends it.
   */
  taxFilingRates: z.preprocess(
    (v) => (typeof v === "string" && v ? JSON.parse(v) : v),
    z.array(taxFilingRateSchema).optional(),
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
  /** Set by a company's own page — narrower than `userId`. */
  companyId: field(z.string().uuid().optional(), {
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
