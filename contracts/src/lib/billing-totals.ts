/**
 * The one place invoice totals are worked out. The server (saved amount and the
 * generated invoice) and the client (billing view, confirm modal) both use
 * this, so a change here changes every screen at once.
 *
 * Ported from Payback's `shared/lib/billing-totals.ts`. Two adaptations: the
 * taxable flag (Payback's line items carry `isFbrTaxable`, ours `isTaxable`,
 * because this project files with more than one authority — same meaning), and
 * the discount, which Payback worked out on the bare subtotal and is worked out
 * here on the last total. Bed tax is on the bare subtotal, as in Payback.
 *
 * Order of calculation:
 *   1. Subtotal of the line items
 *   2. Sales tax on the taxable part of it
 *      (when FED payable is set, it REPLACES sales tax and uses the FED rate)
 *   3. Extra tax and further tax, each a percentage of that same taxable
 *      part — a non-taxable line item attracts neither
 *      = SUB TOTAL, the figure the tax authority is told about. It covers the
 *      TAXABLE items only — non-taxable line items are added back further down,
 *      so the two are never mixed in one figure.
 *   4. Minus ST withheld at source (% of the sales tax / FED amount only —
 *      extra and further tax are never withheld)
 *      = TOTAL
 *   5. Plus the non-taxable items
 *   6. Plus bed tax — a percentage of the subtotal from step 1, i.e. of every
 *      line item before any tax, taxable and non-taxable together
 *      = the last total, everything charged
 *   7. Minus the discount — a percentage of that last total
 *      = GRAND TOTAL, what the customer actually pays
 *
 * Neither the withholding, the discount nor bed tax is part of the sub total.
 *
 * Every rate is a percentage (0–100) stored as `numeric(5,2)`.
 */

export interface IBillingTotalsInput {
  lineItems?: {
    quantity?: number | string;
    unitPrice?: number | string;
    isTaxable?: boolean;
  }[];
  /** Sales tax rate %, charged on the taxable part of the base. */
  taxRate?: number | string | null;
  /** Bed tax rate %, charged on the subtotal — every line item, before any tax. Never sent to the authority. */
  bedTax?: number | string | null;
  /** FED payable rate %. When above zero it replaces sales tax. */
  fedPayable?: number | string | null;
  /** Discount rate %, taken off the last total — taxes, non-taxable items and bed tax included. */
  discount?: number | string | null;
  /** Extra tax rate %, charged on the taxable part of the base. */
  extraTax?: number | string | null;
  /** Further tax rate %, charged on the taxable part of the base. */
  furtherTax?: number | string | null;
  /** ST withheld at source rate %, taken off the sales tax / FED amount. */
  stWithheldAtSource?: number | string | null;
}

export interface IBillingTotals {
  subtotal: number;
  taxableSubtotal: number;
  /** The part of the subtotal that is not taxable. */
  nonTaxableSubtotal: number;
  discountRate: number;
  discountAmount: number;
  /** What the percentages are charged on (the subtotal). */
  base: number;
  /** The taxable share of the base. */
  taxableBase: number;
  /** True when FED payable is used in place of sales tax. */
  usesFed: boolean;
  /** The rate actually applied: the FED rate when `usesFed`, else the sales tax rate. */
  mainTaxRate: number;
  /** Sales tax, or FED payable when it replaces it. */
  mainTaxAmount: number;
  salesTaxAmount: number;
  fedPayableAmount: number;
  extraTaxRate: number;
  extraTaxAmount: number;
  furtherTaxRate: number;
  furtherTaxAmount: number;
  bedTaxRate: number;
  bedTaxAmount: number;
  withholdingRate: number;
  withholdingAmount: number;
  /** Subtotal + taxes. The figure the tax authority is told about. */
  subTotal: number;
  /** The sub total after ST withheld at source. */
  total: number;
  /**
   * The taxable total, the non-taxable items and bed tax together — what
   * the discount is worked out on.
   */
  combinedTotal: number;
  /** The last total after the discount — what is actually payable. */
  grandTotal: number;
}

const num = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

/**
 * Unit price is stored as `numeric(24,8)`; quantity as `numeric(20,2)`, which
 * this scale holds exactly too.
 */
const LINE_DECIMALS = 8;

/** `a / b` rounded half away from zero — how a `numeric` column rounds. */
const divRound = (a: bigint, b: bigint): bigint =>
  (a + (a < 0n ? -b : b) / 2n) / b;

/**
 * A decimal as a whole number of 10^-8 units, rounded the way the column
 * stores it. Done on the digits as text with BigInt, so `0.1 × 3` and
 * twelve-digit amounts come out exact.
 */
const toScaled = (value: unknown): bigint => {
  const text =
    typeof value === "string" && /^\s*-?\d*\.?\d*\s*$/.test(value)
      ? value.trim()
      : Number.isFinite(Number(value))
        ? Number(value).toFixed(LINE_DECIMALS + 1)
        : "0";
  const negative = text.startsWith("-");
  const [whole = "", fraction = ""] = text.replace("-", "").split(".");
  const digits = BigInt(
    (whole || "0") + fraction.padEnd(LINE_DECIMALS + 1, "0").slice(0, LINE_DECIMALS + 1),
  );
  const rounded = divRound(digits, 10n);
  return negative ? -rounded : rounded;
};

/** Quantity × unit price in paisa, exact — rounded once, at the end. */
const lineHundredths = (quantity: unknown, unitPrice: unknown): bigint =>
  divRound(
    toScaled(quantity) * toScaled(unitPrice),
    10n ** BigInt(LINE_DECIMALS * 2 - 2),
  );

/** One line's amount — quantity × unit price, rounded to 2 decimals exactly. */
export const lineAmount = (quantity: unknown, unitPrice: unknown): number =>
  Number(lineHundredths(quantity, unitPrice)) / 100;

/** A line quantity for display — grouped ("1,750,260"), up to 2 decimals. */
export const formatQuantity = (value: unknown, locale?: string): string =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(
    Number(value) || 0,
  );

export function calculateBillingTotals(
  input: IBillingTotalsInput,
): IBillingTotals {
  // Summed in paisa so adding many lines never drifts.
  let subtotalHundredths = 0n;
  let taxableHundredths = 0n;

  for (const item of input.lineItems ?? []) {
    const line = lineHundredths(item?.quantity, item?.unitPrice);
    subtotalHundredths += line;
    if (item?.isTaxable) taxableHundredths += line;
  }

  const subtotal = Number(subtotalHundredths) / 100;
  const taxableSubtotal = Number(taxableHundredths) / 100;

  // Taxes are charged on the taxable part; the discount comes off at the end.
  const base = subtotal;
  const taxableBase = taxableSubtotal;

  // FED payable replaces sales tax when it is set.
  const fedRate = num(input.fedPayable);
  const salesTaxRate = num(input.taxRate);
  const usesFed = fedRate > 0;
  const mainTaxRate = usesFed ? fedRate : salesTaxRate;
  const mainTaxAmount = taxableBase > 0 ? (taxableBase * mainTaxRate) / 100 : 0;

  // Charged on the taxable part only, like sales tax / FED.
  const extraTaxRate = num(input.extraTax);
  const furtherTaxRate = num(input.furtherTax);
  const extraTaxAmount = (taxableBase * extraTaxRate) / 100;
  const furtherTaxAmount = (taxableBase * furtherTaxRate) / 100;

  // Withheld from the sales tax / FED amount only — not extra or further tax.
  const withholdingRate = num(input.stWithheldAtSource);
  const withholdingAmount = (mainTaxAmount * withholdingRate) / 100;

  // What the authority is told about: the taxable items plus their taxes,
  // nothing taken off. When no item is marked taxable the whole subtotal is
  // treated as the base.
  const taxableItems = taxableSubtotal > 0 ? taxableSubtotal : subtotal;
  const nonTaxableItems =
    taxableSubtotal > 0 ? subtotal - taxableSubtotal : 0;

  const subTotal =
    taxableItems + mainTaxAmount + extraTaxAmount + furtherTaxAmount;

  const total = subTotal - withholdingAmount;

  // Bed tax is charged on the line items themselves, before any tax — taxable
  // and non-taxable alike. It is never sent to the authority.
  const bedTaxRate = num(input.bedTax);
  const bedTaxAmount = (subtotal * bedTaxRate) / 100;

  // Everything charged: the taxable total, the non-taxable items (they join
  // here, never above) and bed tax.
  const lastTotal = total + nonTaxableItems + bedTaxAmount;

  // The discount comes last, off that total — what is left is what the
  // customer pays.
  const discountRate = Math.min(Math.max(num(input.discount), 0), 100);
  const discountAmount = (lastTotal * discountRate) / 100;
  const grandTotal = lastTotal - discountAmount;

  return {
    subtotal,
    taxableSubtotal,
    nonTaxableSubtotal: Math.max(nonTaxableItems, 0),
    discountRate,
    discountAmount,
    base,
    taxableBase,
    usesFed,
    mainTaxRate,
    mainTaxAmount,
    salesTaxAmount: usesFed ? 0 : mainTaxAmount,
    fedPayableAmount: usesFed ? mainTaxAmount : 0,
    extraTaxRate,
    extraTaxAmount,
    furtherTaxRate,
    furtherTaxAmount,
    bedTaxRate,
    bedTaxAmount,
    withholdingRate,
    withholdingAmount,
    subTotal: Math.max(subTotal, 0),
    total: Math.max(total, 0),
    combinedTotal: Math.max(lastTotal, 0),
    grandTotal: Math.max(grandTotal, 0),
  };
}
