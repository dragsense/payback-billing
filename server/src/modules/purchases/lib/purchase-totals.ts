import type Decimal from "decimal.js";
import {
  dec,
  roundCost,
  roundMoney,
  type TDecimalInput,
} from "../../inventory-movements";

export type TPurchaseLineInput = {
  quantity: TDecimalInput;
  /** The supplier's rate for one unit, before discount and tax. */
  unitCost: TDecimalInput;
  discountPercent?: TDecimalInput | null;
  /** Sales tax, as a percentage. */
  taxRate?: TDecimalInput | null;
  /** Printed retail price of one unit — set for a Third Schedule item. */
  retailPrice?: TDecimalInput | null;
};

export type TPurchaseLineAmounts = {
  /** Value excluding tax: `quantity × unitCost`, less the discount. */
  lineSubtotal: Decimal;
  taxAmount: Decimal;
  lineTotal: Decimal;
  /** What one unit costs after discount, before tax — what stock is valued at. */
  netUnitCost: Decimal;
};

/**
 * One purchase line's amounts.
 *
 * Sales tax is normally charged on the value: `subtotal × rate`. A Third
 * Schedule item is different — its tax is already inside the printed retail
 * price, so it is worked *out of* that price: `qty × retail × rate ÷ (100 +
 * rate)`. Giving a line a `retailPrice` is what marks it as one.
 */
export function purchaseLineAmounts(
  line: TPurchaseLineInput,
): TPurchaseLineAmounts {
  const quantity = dec(line.quantity);
  const gross = quantity.times(line.unitCost);
  const lineSubtotal = roundMoney(
    gross.minus(gross.times(dec(line.discountPercent)).div(100)),
  );

  const rate = dec(line.taxRate);
  const taxAmount =
    line.retailPrice != null
      ? roundMoney(
          quantity.times(line.retailPrice).times(rate).div(rate.plus(100)),
        )
      : roundMoney(lineSubtotal.times(rate).div(100));

  return {
    lineSubtotal,
    taxAmount,
    lineTotal: roundMoney(lineSubtotal.plus(taxAmount)),
    netUnitCost: quantity.gt(0)
      ? roundCost(lineSubtotal.div(quantity))
      : roundCost(0),
  };
}

export type TPurchaseTotals = {
  subtotal: Decimal;
  salesTaxAmount: Decimal;
  furtherTaxAmount: Decimal;
  extraTaxAmount: Decimal;
  fedAmount: Decimal;
  /** Kept back from the supplier — it comes off what they are owed. */
  salesTaxWithheldAmount: Decimal;
  /** What is owed to the supplier. */
  totalAmount: Decimal;
};

/** The invoice-level rates, each a percentage. Blank is "not charged". */
export type TPurchaseRates = {
  furtherTaxRate?: TDecimalInput | null;
  extraTaxRate?: TDecimalInput | null;
  fedRate?: TDecimalInput | null;
  /** Of the sales tax — 20 keeps back one-fifth, 100 the whole of it. */
  salesTaxWithheldRate?: TDecimalInput | null;
};

/**
 * The invoice's totals from its lines. Further tax, extra tax and federal
 * excise duty are each a percentage of the value excluding tax, on top of the
 * sales tax. Sales tax withheld is a percentage of the sales tax itself: the
 * supplier is paid that much less, and the business deposits it instead.
 *
 * A bare number is the further tax rate — how this was called before the
 * other rates existed.
 */
export function purchaseTotals(
  lines: Pick<TPurchaseLineAmounts, "lineSubtotal" | "taxAmount">[],
  rates: TPurchaseRates | TDecimalInput | null | undefined,
): TPurchaseTotals {
  const given: TPurchaseRates =
    rates !== null && typeof rates === "object" && !("toFixed" in rates)
      ? (rates as TPurchaseRates)
      : { furtherTaxRate: rates as TDecimalInput | null | undefined };
  const furtherTaxRate = given.furtherTaxRate;
  const subtotal = roundMoney(
    lines.reduce((sum, line) => sum.plus(line.lineSubtotal), dec(0)),
  );
  const salesTaxAmount = roundMoney(
    lines.reduce((sum, line) => sum.plus(line.taxAmount), dec(0)),
  );
  const furtherTaxAmount = roundMoney(
    subtotal.times(dec(furtherTaxRate)).div(100),
  );
  const extraTaxAmount = roundMoney(
    subtotal.times(dec(given.extraTaxRate)).div(100),
  );
  const fedAmount = roundMoney(subtotal.times(dec(given.fedRate)).div(100));
  const salesTaxWithheldAmount = roundMoney(
    salesTaxAmount.times(dec(given.salesTaxWithheldRate)).div(100),
  );
  return {
    subtotal,
    salesTaxAmount,
    furtherTaxAmount,
    extraTaxAmount,
    fedAmount,
    salesTaxWithheldAmount,
    totalAmount: roundMoney(
      subtotal
        .plus(salesTaxAmount)
        .plus(furtherTaxAmount)
        .plus(extraTaxAmount)
        .plus(fedAmount)
        .minus(salesTaxWithheldAmount),
    ),
  };
}

type TCostLine = {
  quantity: TDecimalInput;
  lineSubtotal: TDecimalInput;
  taxAmount: TDecimalInput;
};

/**
 * What one unit of a purchased line costs the business, in the bill's
 * currency. From a sales-tax registered supplier the sales tax is claimed
 * back as input tax, so the cost is the price excluding tax. From an
 * unregistered supplier it cannot be claimed: the sales tax, and the further
 * tax (a percentage of the line's value), are part of what the goods cost.
 */
export function stockUnitCost(
  line: TCostLine,
  supplier: { salesTaxRegistered: boolean; furtherTaxRate?: TDecimalInput | null },
): Decimal {
  const quantity = dec(line.quantity);
  if (quantity.lte(0)) return roundCost(0);
  const subtotal = dec(line.lineSubtotal);
  const unclaimable = supplier.salesTaxRegistered
    ? dec(0)
    : dec(line.taxAmount).plus(
        subtotal.times(dec(supplier.furtherTaxRate)).div(100),
      );
  return roundCost(subtotal.plus(unclaimable).div(quantity));
}
