import { EBillingStatus, EBillingType } from "@payback-billing/contracts";

/** A billing in one of these no longer stands — nothing is owed on it. */
export const DEAD_BILLING_STATUSES = [
  EBillingStatus.CANCELLED,
  EBillingStatus.REFUNDED,
];

const DEAD_LIST = DEAD_BILLING_STATUSES.map((s) => `'${s}'`).join(", ");

/**
 * Payment state of a billing, as SQL — the same rules as `paymentStatusOf` and
 * `isOverdue` in contracts, for the places that count or filter in the
 * database. `alias` is the billings table's name or alias as written in the
 * query (`b`, `"billing"`); nothing here reads `billings.status` for payment,
 * because nothing writes payment into it.
 *
 * A credit note is owed to the client, not by them: it is never owing or
 * overdue, and it is settled by being paid back or set against an invoice —
 * same rule as `describeBillingPayment`.
 */
export function billingPaymentSql(alias: string) {
  const isCredit = `${alias}."type" = '${EBillingType.CREDIT_NOTE}'`;
  const settled = `(COALESCE(${alias}."paidAmount", 0)
    + CASE WHEN ${isCredit} THEN COALESCE(${alias}."creditAppliedAmount", 0) ELSE 0 END)`;
  const amount = `${alias}."amount"`;
  const stands = `${alias}."status" NOT IN (${DEAD_LIST})`;
  const charge = `(${stands} AND NOT ${isCredit})`;
  const paid = `${settled} >= ${amount}`;
  return {
    stands,
    /** An invoice or debit note that stands — something the client owes. */
    charge,
    paid: `(${stands} AND ${paid})`,
    partial: `(${charge} AND ${settled} > 0 AND ${settled} < ${amount})`,
    unpaid: `(${charge} AND ${settled} <= 0 AND ${settled} < ${amount})`,
    /** Still owing something. */
    owing: `(${charge} AND ${settled} < ${amount})`,
    overdue: `(${charge} AND ${settled} < ${amount} AND ${alias}."dueDate" < CURRENT_DATE)`,
    /** The one status a screen shows — same rule as `billingDisplayStatus` in contracts. */
    display: `(CASE
      WHEN NOT ${stands} OR ${alias}."status" = '${EBillingStatus.FAILED}' THEN ${alias}."status"::text
      WHEN ${settled} >= ${amount} THEN '${EBillingStatus.PAID}'
      WHEN NOT ${isCredit} AND ${alias}."dueDate" < CURRENT_DATE THEN '${EBillingStatus.OVERDUE}'
      WHEN ${settled} > 0 THEN '${EBillingStatus.PARTIALLY_PAID}'
      ELSE '${EBillingStatus.PENDING}'
    END)`,
    /** Money settled so far, for a document that stands. */
    /** A credit note brings no money in, so it collects nothing. */
    collected: `(CASE WHEN ${charge} THEN LEAST(${settled}, ${amount}) ELSE 0 END)`,
    /** What is still owed on a charge. */
    outstanding: `(CASE WHEN ${charge} THEN GREATEST(${amount} - ${settled}, 0) ELSE 0 END)`,
  };
}
