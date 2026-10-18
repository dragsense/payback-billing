import { z } from "zod";
import { timestampSchema } from "../../common/schema";

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")
  .optional();

/** A posted purchase invoice that is not fully paid — what a payment settles. */
export const outstandingPurchaseSchema = z.object({
  id: z.string().uuid(),
  documentNo: z.string(),
  supplierInvoiceNo: z.string().nullable(),
  purchaseDate: timestampSchema,
  dueDate: z.string().nullable(),
  totalAmount: z.number(),
  paidAmount: z.number(),
  /** `totalAmount − paidAmount`. */
  outstandingAmount: z.number(),
  currency: z.string(),
});

export const outstandingPurchasesQuerySchema = z.object({
  supplierId: z.string().uuid(),
  /** Only invoices in this currency — a payment settles its own currency. */
  currency: z.string().length(3).optional(),
});

/** What kind of document a supplier ledger line comes from. */
export const supplierLedgerEntryTypeSchema = z.enum([
  "opening",
  "purchase",
  "payment",
  "purchase_return",
]);

/**
 * One line of a supplier's ledger. A credit is something owed to the
 * supplier (an invoice); a debit is something that settles it (a payment,
 * with the tax withheld from it).
 */
export const supplierLedgerEntrySchema = z.object({
  date: timestampSchema,
  type: supplierLedgerEntryTypeSchema,
  /** The document's id, for opening it; `null` for the opening balance. */
  referenceId: z.string().uuid().nullable(),
  documentNo: z.string().nullable(),
  /** The supplier's invoice number, or the cheque / reference of a payment. */
  detail: z.string().nullable(),
  debit: z.number(),
  credit: z.number(),
  /** What is owed to the supplier after this line. */
  balance: z.number(),
});

export const supplierLedgerSchema = z.object({
  supplier: z.object({
    id: z.string().uuid(),
    code: z.string(),
    name: z.string(),
  }),
  /** The currency this ledger is in — a supplier has one ledger per currency. */
  currency: z.string(),
  /** Every currency the supplier has been traded with in. */
  currencies: z.array(z.string()),
  dateRange: z.object({ from: z.string().nullable(), to: z.string().nullable() }),
  /** What was owed before `from` — everything earlier, summed. */
  openingBalance: z.number(),
  entries: z.array(supplierLedgerEntrySchema),
  totalDebit: z.number(),
  totalCredit: z.number(),
  closingBalance: z.number(),
});

export const supplierLedgerQuerySchema = z.object({
  from: dateOnly,
  to: dateOnly,
  /** Blank is the currency of the supplier's opening balance. */
  currency: z.string().length(3).optional(),
});

/**
 * One supplier's unpaid invoices in one currency, by how overdue they are.
 * `notDue` has not reached its due date; the rest count days past it. A
 * supplier traded with in two currencies has two rows — amounts in different
 * currencies are never added together.
 */
export const payablesAgingRowSchema = z.object({
  supplierId: z.string().uuid(),
  supplierCode: z.string(),
  supplierName: z.string(),
  currency: z.string(),
  notDue: z.number(),
  days0To30: z.number(),
  days31To60: z.number(),
  days61To90: z.number(),
  daysOver90: z.number(),
  /** Every unpaid invoice, whatever its age. */
  outstanding: z.number(),
  /** Paid in advance and not yet set against an invoice. */
  advances: z.number(),
  /** `outstanding − advances` — what is really still owed. */
  net: z.number(),
});

export const payablesAgingSchema = z.object({
  /** The day the ages are counted to, `YYYY-MM-DD`. */
  asOf: z.string(),
  /** The one currency every row is in — currencies are never shown together. */
  currency: z.string(),
  rows: z.array(payablesAgingRowSchema),
  /** One total per currency. */
  totals: z.array(
    payablesAgingRowSchema.omit({
      supplierId: true,
      supplierCode: true,
      supplierName: true,
    }),
  ),
});

export const payablesAgingQuerySchema = z.object({
  supplierId: z.string().uuid().optional(),
  /** Blank is the business default currency. */
  currency: z.string().length(3).optional(),
});
