import { z } from "zod";
import { field } from "../../lib/field-meta";
import { ECreditLimitPolicy } from "./enum";
import { billingInvoiceSettingsSchema } from "../billing/schema";
import { EInvoiceDateSegment, EInvoiceSequenceFormat } from "../customization/enum";

/** Stored booleans arrive as `"true"` / `"false"` when read straight from rows. */
const booleanish = (fallback: boolean) =>
  z.preprocess(
    (v) => (v === "true" ? true : v === "false" ? false : v),
    z.boolean().default(fallback),
  );

/**
 * Invoice numbering — Payback's `BillingSettingsDto` (including its spelling
 * of `invoiceSaperatorEnabled`), stored under `sales.invoiceNumbering`
 * against the business.
 *
 * A number is `[prefix][sep][date][sep][sequence][sep][postfix]`; see
 * `buildInvoiceNumber`. The defaults reproduce the number this project
 * generated before the settings existed — `INV-20261010-00001` — so nothing
 * changes for a business until it changes them. Set by the business admin (and
 * the platform owner, for the platform's own invoices), like currency.
 */
export const invoiceNumberingSchema = z.object({
  invoicePrefix: z.string().trim().max(20).default("INV"),
  invoicePostfix: z.string().trim().max(20).default(""),
  invoiceDateSegment: z
    .nativeEnum(EInvoiceDateSegment)
    .default(EInvoiceDateSegment.YYYYMMDD),
  invoiceSequenceFormat: z
    .nativeEnum(EInvoiceSequenceFormat)
    .default(EInvoiceSequenceFormat.ZERO_PADDING),
  invoiceSequenceLength: z.coerce.number().int().min(0).max(12).default(5),
  invoiceSequenceStart: z.coerce.number().int().min(0).default(1),
  invoiceSaperatorEnabled: booleanish(true),
});

/**
 * What a missing key meant in Payback, which had no defaults of its own: no
 * prefix or postfix, no separator, an unpadded sequence starting at zero.
 */
const PAYBACK_NUMBERING_BLANKS = {
  invoicePrefix: "",
  invoicePostfix: "",
  invoiceDateSegment: EInvoiceDateSegment.NONE,
  invoiceSequenceFormat: EInvoiceSequenceFormat.PLAIN,
  invoiceSequenceLength: 0,
  invoiceSequenceStart: 0,
  invoiceSaperatorEnabled: false,
};

/**
 * Stored invoice numbering as the complete block the app works with.
 *
 * Two cases, deliberately different:
 *  - **nothing stored** — a business that never touched the settings gets the
 *    schema defaults (`INV-20261010-00001`);
 *  - **something stored** — settings carried over from Payback are often
 *    partial, and there a missing key meant "off", not "the new default". The
 *    gaps are filled the way Payback read them, so a migrated business keeps
 *    numbering its invoices exactly as before.
 *
 * Used to resolve both legacy settings and the new business-level defaults.
 */
export function resolveInvoiceNumbering(
  stored: Record<string, unknown> | null | undefined,
): z.infer<typeof invoiceNumberingSchema> {
  const defaults = invoiceNumberingSchema.parse({});
  if (!stored || Object.keys(stored).length === 0) return defaults;
  const parsed = invoiceNumberingSchema.safeParse({
    ...PAYBACK_NUMBERING_BLANKS,
    ...stored,
  });
  return parsed.success ? parsed.data : defaults;
}

const toggle = (label: string, order: number) =>
  field(booleanish(false), { type: "switch", label, order });

/**
 * A business's sales switches, stored under `sales.*` in the settings table
 * against the business. Everything defaults to **off**, so a business that
 * never opens this page keeps invoicing exactly as it did: an invoice, paid
 * on the invoice.
 *
 * Each switch only adds a step around the invoice — it never changes what an
 * invoice is. Turning one off hides its screens; the documents already made
 * stay where they are.
 */
export const salesSettingsSchema = z.object({
  /** Receipts as documents of their own: one payment over several invoices, advances. */
  clientReceipts: toggle("Client receipts", 1),
  /** A credit note names the invoice it returns against. */
  linkedReturns: toggle("Sales returns against an invoice", 2),
  /** Clients carry payment terms and a credit limit. */
  creditControl: toggle("Credit control", 3),
  creditLimitPolicy: field(
    z.nativeEnum(ECreditLimitPolicy).default(ECreditLimitPolicy.WARN),
    { type: "select", label: "Selling past the credit limit", order: 4 },
  ),
  /** Defaults for new billings; individual invoices can still override them. */
  globalInvoiceSettings: field(billingInvoiceSettingsSchema.default({}), {
    type: "hidden",
    order: 5,
  }),
  /** Invoice numbering belongs to the business, not an individual user. */
  invoiceNumbering: field(
    invoiceNumberingSchema.default(resolveInvoiceNumbering(null)),
    { type: "hidden", order: 6 },
  ),
});

/**
 * PUT /settings/sales — any subset. No defaults here: an omitted key must
 * stay untouched, not be reset.
 */
export const updateSalesSettingsSchema = z
  .object({
    clientReceipts: z.boolean(),
    linkedReturns: z.boolean(),
    creditControl: z.boolean(),
    creditLimitPolicy: z.nativeEnum(ECreditLimitPolicy),
  })
  .partial()
  .strict();

/** Stored `sales.*` settings as the complete block the app works with. */
export function resolveSalesSettings(
  stored: Record<string, unknown> | null | undefined,
): z.infer<typeof salesSettingsSchema> {
  const parsed = salesSettingsSchema.safeParse(stored ?? {});
  return parsed.success ? parsed.data : salesSettingsSchema.parse({});
}

/** The invoice half of the sales settings, served on its own at /settings/invoice. */
export const invoiceSettingsSchema = z.object({
  globalInvoiceSettings: billingInvoiceSettingsSchema.default({}),
  invoiceNumbering: invoiceNumberingSchema.default(resolveInvoiceNumbering(null)),
});

/** PUT /settings/invoice — either block, or both. */
export const updateInvoiceSettingsSchema = z
  .object({
    globalInvoiceSettings: billingInvoiceSettingsSchema,
    invoiceNumbering: invoiceNumberingSchema,
  })
  .partial()
  .strict();
