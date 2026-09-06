import { z } from "zod";
import { listQuerySchema } from "../../common/schema.js";
import { ESubscriptionBillingCurrency } from "../subscription/enum.js";
import { EBillingStatus, EBillingType, ETaxAuthority } from "./enum.js";

/** Production `billing_line_items` (Payback) + `taxAuthority`/`productId` deltas. */
export const billingLineItemSchema = z.object({
  id: z.string().uuid(),
  billingId: z.string().uuid(),
  description: z.string().max(500),
  quantity: z.number(),
  unitPrice: z.number(),
  notes: z.string().nullable(),
  taxAuthority: z.nativeEnum(ETaxAuthority),
  productId: z.string().uuid().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createBillingLineItemSchema = z.object({
  description: z.string().min(1).max(500),
  quantity: z.coerce.number().min(0).optional().default(1),
  unitPrice: z.coerce.number().min(0),
  notes: z.string().max(2000).nullable().optional(),
  taxAuthority: z.nativeEnum(ETaxAuthority).optional().default(ETaxAuthority.NONE),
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

export const billingSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(255),
  description: z.string().nullable(),
  status: z.nativeEnum(EBillingStatus),
  amount: z.number(),
  paidAmount: z.number().nullable(),
  taxRate: z.number().nullable(),
  issueDate: z.string().datetime(),
  dueDate: z.string().datetime(),
  type: z.nativeEnum(EBillingType),
  billingCurrency: z.nativeEnum(ESubscriptionBillingCurrency),
  recipientUserId: z.string().uuid().nullable(),
  extraTax: z.string().nullable().optional(),
  furtherTax: z.string().nullable().optional(),
  stWithheldAtSource: z.string().nullable().optional(),
  bedTax: z.number().nullable().optional(),
  lineItems: z.array(billingLineItemSchema).optional(),
  totals: billingTotalsSchema.optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const billingListQuerySchema = listQuerySchema.extend({
  status: z.nativeEnum(EBillingStatus).optional(),
  type: z.nativeEnum(EBillingType).optional(),
  recipientUserId: z.string().uuid().optional(),
});

export const createBillingSchema = z.object({
  title: z.string().min(1).max(255),
  description: z.string().nullable().optional(),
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
  isCashable: z.boolean().optional().default(false),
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
  sendToFBR: z.boolean().optional(),
  /** Optional — creating with line items deducts stock for any with a productId. */
  lineItems: z.array(createBillingLineItemSchema).optional(),
});
