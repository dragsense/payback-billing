import { z } from "zod";
import { listQuerySchema } from "../../common/schema.js";
import { ESubscriptionBillingCurrency } from "../subscription/enum.js";
import { EBillingStatus, EBillingType } from "./enum.js";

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
  furtherTax: z.string().max(50).nullable().optional(),
  stWithheldAtSource: z.string().max(50).nullable().optional(),
  sendToFBR: z.boolean().optional(),
});
