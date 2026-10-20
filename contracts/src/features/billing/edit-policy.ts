/**
 * What may still change on an invoice after it has been filed with a tax
 * authority, and the paid-amount floor on line-item (and rate) edits.
 *
 * Before filing: the whole invoice is editable.
 * After filing: only general information, invoice settings, notes and the
 * other keys listed here. Tax rates, filing details and line items are final
 * — a correction is a credit note or a debit note.
 *
 * Independently: if any amount has already been paid, a new grand total must
 * stay at least that figure.
 */

export const BILLING_POST_SUBMISSION_UPDATE_KEYS = [
  "title",
  "description",
  "billingCurrency",
  "conversionRate",
  "issueDate",
  "dueDate",
  "notes",
  "invoiceRef",
  "invoiceSettings",
  "additionalInformation",
] as const;

export type TBillingPostSubmissionUpdateKey =
  (typeof BILLING_POST_SUBMISSION_UPDATE_KEYS)[number];

const POST_SUBMISSION_ALLOWED = new Set<string>(
  BILLING_POST_SUBMISSION_UPDATE_KEYS,
);

const moneyCents = (value: number): number => Math.round(value * 100);

/** Equal as stored: numeric columns come back as strings, blanks as null. */
const sameValue = (next: unknown, current: unknown): boolean => {
  const blank = (value: unknown) => value === null || value === undefined || value === "";
  if (blank(next) || blank(current)) return blank(next) && blank(current);
  const numeric = (value: unknown) =>
    typeof value === "number" || (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)));
  if (numeric(next) && numeric(current)) return Number(next) === Number(current);
  return String(next) === String(current);
};

/**
 * Keys on a PATCH body that would change something locked once the invoice has
 * been submitted to a tax authority. `undefined` values were not sent; a locked
 * key sent back with its current value (the edit form sends every field) is
 * not a change.
 */
export function billingPostSubmissionForbiddenKeys(
  input: Record<string, unknown>,
  current: Record<string, unknown> = {},
): string[] {
  return Object.entries(input)
    .filter(
      ([key, value]) =>
        value !== undefined &&
        !POST_SUBMISSION_ALLOWED.has(key) &&
        !sameValue(value, current[key]),
    )
    .map(([key]) => key);
}

/** True when the new grand total still covers what has already been paid. */
export function billingAmountCoversPaid(
  grandTotal: number,
  paidAmount: number | string | null | undefined,
): boolean {
  const paid = Number(paidAmount) || 0;
  if (paid <= 0) return true;
  return moneyCents(grandTotal) >= moneyCents(paid);
}
