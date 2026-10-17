import { z } from "zod";
import { querySchema, timestampSchema } from "../../common/schema";
import { field } from "../../lib/field-meta";
import { ESubscriptionBillingCurrency } from "../subscription/enum";
import { ECashAccountType } from "./enum";

const emptyToNull = (v: unknown) =>
  v === "" || v === undefined || v === null ? null : v;

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")
  .optional();

/**
 * A place the business keeps money — a cash box, a bank account, a wallet.
 * Receipts from clients go into one and payments to suppliers come out of
 * one, each in the account's own currency.
 */
export const cashAccountSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  type: z.nativeEnum(ECashAccountType),
  /** The currency every amount in the account is in. */
  currency: z.string(),
  bankName: z.string().nullable(),
  accountNo: z.string().nullable(),
  /** What was in it on the day it was added. */
  openingBalance: z.number(),
  isActive: z.boolean(),
  /**
   * What is in it now: the opening balance, plus every posted receipt into
   * it, less every posted payment out of it. Read from those documents.
   */
  balance: z.number().optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const createCashAccountSchema = z.object({
  name: field(z.string().trim().min(1).max(100), {
    type: "text",
    label: "Name",
    required: true,
    order: 1,
  }),
  type: field(
    z.nativeEnum(ECashAccountType).optional().default(ECashAccountType.CASH),
    { type: "select", label: "Type", order: 2 },
  ),
  currency: field(
    z
      .nativeEnum(ESubscriptionBillingCurrency)
      .optional()
      .default(ESubscriptionBillingCurrency.PKR),
    {
      type: "select",
      label: "Currency",
      order: 3,
      options: Object.values(ESubscriptionBillingCurrency).map((value) => ({
        label: value,
        value,
      })),
    },
  ),
  openingBalance: field(z.coerce.number().optional().default(0), {
    type: "number",
    label: "Opening balance",
    order: 4,
  }),
  bankName: field(
    z.preprocess(emptyToNull, z.string().max(100).nullable().optional()),
    { type: "text", label: "Bank", order: 5 },
  ),
  accountNo: field(
    z.preprocess(emptyToNull, z.string().max(60).nullable().optional()),
    { type: "text", label: "Account no. / IBAN", order: 6 },
  ),
  isActive: field(z.boolean().optional().default(true), {
    type: "switch",
    label: "In use",
    order: 7,
  }),
});

export const updateCashAccountSchema = createCashAccountSchema.partial();

export const cashAccountListQuerySchema = querySchema.extend({
  search: field(z.string().optional(), {
    type: "text",
    label: "Search",
    placeholder: "Name, bank or account no.",
    order: 1,
  }),
  type: field(z.nativeEnum(ECashAccountType).optional(), {
    type: "select",
    label: "Type",
    filter: "eq",
    order: 2,
  }),
  currency: field(z.string().length(3).optional(), {
    type: "hidden",
    filter: "eq",
  }),
  isActive: field(z.coerce.boolean().optional(), {
    type: "hidden",
    filter: "bool",
  }),
});

/** What kind of document a cash book line comes from. */
export const cashBookEntryTypeSchema = z.enum([
  "receipt",
  "billing-payment",
  "payment",
  /** A client's advance paid back to them. */
  "advance-refund",
  /** A credit note's credit paid back to the client. */
  "credit-refund",
]);

/** One line of an account's book: money in from a client or out to a supplier. */
export const cashBookEntrySchema = z.object({
  date: timestampSchema,
  type: cashBookEntryTypeSchema,
  referenceId: z.string().uuid(),
  documentNo: z.string(),
  /** The client or supplier. */
  party: z.string().nullable(),
  /** The cheque number or reference of the payment. */
  detail: z.string().nullable(),
  moneyIn: z.number(),
  moneyOut: z.number(),
  /** What is in the account after this line. */
  balance: z.number(),
});

export const cashBookSchema = z.object({
  account: z.object({
    id: z.string().uuid(),
    name: z.string(),
    currency: z.string(),
  }),
  dateRange: z.object({ from: z.string().nullable(), to: z.string().nullable() }),
  /** What was in it before `from` — everything earlier, summed. */
  openingBalance: z.number(),
  entries: z.array(cashBookEntrySchema),
  totalIn: z.number(),
  totalOut: z.number(),
  closingBalance: z.number(),
});

export const cashBookQuerySchema = z.object({ from: dateOnly, to: dateOnly });
