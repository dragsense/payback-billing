import { z } from "zod";
import {
  paginationMetaSchema,
  querySchema,
  timestampSchema,
} from "../../common/schema";

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")
  .optional();

/** An invoice that is not fully paid — what a receipt, or a credit, settles. */
export const outstandingBillingSchema = z.object({
  id: z.string().uuid(),
  invoiceRef: z.string().nullable(),
  title: z.string(),
  issueDate: timestampSchema,
  dueDate: timestampSchema,
  amount: z.number(),
  paidAmount: z.number(),
  /** `amount − paidAmount`. */
  outstandingAmount: z.number(),
  currency: z.string(),
});

export const outstandingBillingsQuerySchema = z.object({
  companyId: z.string().uuid(),
  /** Only invoices in this currency — a receipt settles its own currency. */
    currency: z.string().length(3).optional(),
  });

/** One page of a client's unpaid invoices, narrowed by a search box. */
export const outstandingBillingsPageQuerySchema =
  outstandingBillingsQuerySchema.extend({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z.string().trim().optional(),
  });

/** What kind of document a client ledger line comes from. */
export const clientLedgerEntryTypeSchema = z.enum([
  "invoice",
  "debit_note",
  "credit_note",
  /** Money paid back to the client against a credit note. */
  "refund",
  "receipt",
  /** Paid on the invoice itself, with no receipt behind it. */
  "invoice_payment",
  /** Part of a receipt's advance paid back to the client. */
  "advance_refund",
]);

/**
 * One line of a client's ledger. A debit is something the client owes (an
 * invoice); a credit is something that settles it (a receipt, with the tax
 * withheld from it, or a credit note).
 */
export const clientLedgerEntrySchema = z.object({
  date: timestampSchema,
  type: clientLedgerEntryTypeSchema,
  /** The document's id, for opening it. */
  referenceId: z.string().uuid().nullable(),
  documentNo: z.string().nullable(),
  /** The invoice's title, or the cheque / reference of a receipt. */
  detail: z.string().nullable(),
  debit: z.number(),
  credit: z.number(),
  /** What the client owes after this line. */
  balance: z.number(),
});

export const clientLedgerSchema = z.object({
  /** The client's company — who the invoices are addressed to. */
  company: z.object({
    id: z.string().uuid(),
    name: z.string(),
  }),
  /** The currency this ledger is in — a client has one ledger per currency. */
  currency: z.string(),
  /** Every currency the client has been invoiced or has paid in. */
  currencies: z.array(z.string()),
  dateRange: z.object({ from: z.string().nullable(), to: z.string().nullable() }),
  /** What was owed before `from` — everything earlier, summed. */
  openingBalance: z.number(),
  entries: z.array(clientLedgerEntrySchema),
  totalDebit: z.number(),
  totalCredit: z.number(),
  closingBalance: z.number(),
});

export const clientLedgerQuerySchema = z.object({
  from: dateOnly,
  to: dateOnly,
  /** Blank is the currency the client was last invoiced in. */
  currency: z.string().length(3).optional(),
});

/**
 * One client's unpaid invoices in one currency, by how overdue they are.
 * `notDue` has not reached its due date; the rest count days past it. A
 * client invoiced in two currencies has two rows — amounts in different
 * currencies are never added together.
 */
export const receivablesAgingRowSchema = z.object({
  companyId: z.string().uuid(),
  companyName: z.string(),
  currency: z.string(),
  notDue: z.number(),
  days0To30: z.number(),
  days31To60: z.number(),
  days61To90: z.number(),
  daysOver90: z.number(),
  /** Every unpaid invoice, whatever its age. */
  outstanding: z.number(),
  /** Received in advance, or credited, and not yet set against an invoice. */
  advances: z.number(),
  /** `outstanding − advances` — what is really still owed. */
  net: z.number(),
});

/** One page of clients; `total` counts the clients the search matches. */
export const receivablesAgingSchema = paginationMetaSchema.extend({
  /** The day the ages are counted to, `YYYY-MM-DD`. */
  asOf: z.string(),
  /** The one currency every row is in — currencies are never shown together. */
  currency: z.string(),
  rows: z.array(receivablesAgingRowSchema),
  /**
   * Over every client, whatever the page or search. Empty when none owe.
   * Worked out on the first page only — `null` on later ones.
   */
  totals: z
    .array(
      receivablesAgingRowSchema.omit({ companyId: true, companyName: true }),
    )
    .nullable(),
});

export const receivablesAgingQuerySchema = querySchema
  .pick({ page: true, search: true })
  .extend({
    /** Clients per page. */
    limit: z.coerce.number().int().min(1).max(100).default(50),
    companyId: z.string().uuid().optional(),
    /** Blank is the business default currency. */
  currency: z.string().length(3).optional(),
});
