import { z } from "zod";
import { field } from "../../lib/field-meta";
import { ECreditLimitPolicy } from "./enum";
import { billingInvoiceSettingsSchema } from "../billing/schema";
import {
  billingSettingsSchema,
  resolveBillingSettings,
} from "../settings/schema";

/** Stored booleans arrive as `"true"` / `"false"` when read straight from rows. */
const booleanish = (fallback: boolean) =>
  z.preprocess(
    (v) => (v === "true" ? true : v === "false" ? false : v),
    z.boolean().default(fallback),
  );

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
    billingSettingsSchema.default(resolveBillingSettings(null)),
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
  invoiceNumbering: billingSettingsSchema.default(resolveBillingSettings(null)),
});

/** PUT /settings/invoice — either block, or both. */
export const updateInvoiceSettingsSchema = z
  .object({
    globalInvoiceSettings: billingInvoiceSettingsSchema,
    invoiceNumbering: billingSettingsSchema,
  })
  .partial()
  .strict();
