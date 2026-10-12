import { EBillingStatus } from "@payback-billing/contracts";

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
 */
export function billingPaymentSql(alias: string) {
  const settled = `COALESCE(${alias}."paidAmount", 0)`;
  const amount = `${alias}."amount"`;
  const stands = `${alias}."status" NOT IN (${DEAD_LIST})`;
  const paid = `${settled} >= ${amount}`;
  return {
    stands,
    paid: `(${stands} AND ${paid})`,
    partial: `(${stands} AND ${settled} > 0 AND ${settled} < ${amount})`,
    unpaid: `(${stands} AND ${settled} <= 0 AND ${settled} < ${amount})`,
    /** Still owing something. */
    owing: `(${stands} AND ${settled} < ${amount})`,
    overdue: `(${stands} AND ${settled} < ${amount} AND ${alias}."dueDate" < CURRENT_DATE)`,
    /** The one status a screen shows — same rule as `billingDisplayStatus` in contracts. */
    display: `(CASE
      WHEN NOT ${stands} OR ${alias}."status" = '${EBillingStatus.FAILED}' THEN ${alias}."status"::text
      WHEN ${settled} >= ${amount} THEN '${EBillingStatus.PAID}'
      WHEN ${alias}."dueDate" < CURRENT_DATE THEN '${EBillingStatus.OVERDUE}'
      WHEN ${settled} > 0 THEN '${EBillingStatus.PARTIALLY_PAID}'
      ELSE '${EBillingStatus.PENDING}'
    END)`,
    /** Money settled so far, for a document that stands. */
    collected: `(CASE WHEN ${stands} THEN LEAST(${settled}, ${amount}) ELSE 0 END)`,
  };
}
