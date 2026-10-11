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
  totalAmount: Decimal;
};

/**
 * The invoice's totals from its lines. Further tax is a percentage of the
 * value excluding tax, on top of the sales tax.
 */
export function purchaseTotals(
  lines: Pick<TPurchaseLineAmounts, "lineSubtotal" | "taxAmount">[],
  furtherTaxRate: TDecimalInput | null | undefined,
): TPurchaseTotals {
  const subtotal = roundMoney(
    lines.reduce((sum, line) => sum.plus(line.lineSubtotal), dec(0)),
  );
  const salesTaxAmount = roundMoney(
    lines.reduce((sum, line) => sum.plus(line.taxAmount), dec(0)),
  );
  const furtherTaxAmount = roundMoney(
    subtotal.times(dec(furtherTaxRate)).div(100),
  );
  return {
    subtotal,
    salesTaxAmount,
    furtherTaxAmount,
    totalAmount: roundMoney(
      subtotal.plus(salesTaxAmount).plus(furtherTaxAmount),
    ),
  };
}

export type TMatchLine = {
  productName: string;
  /** What the invoice says. */
  quantity: TDecimalInput;
  unitCost: TDecimalInput;
  /** What the goods receipt says: the rate, and what is still to be invoiced. */
  receivedUnitCost: TDecimalInput;
  pendingQty: TDecimalInput;
  receiptNo: string;
};

/**
 * Where an invoice disagrees with the goods it invoices: a different rate,
 * or more than was received and is still uninvoiced. Warnings, not errors —
 * the supplier's invoice is what it is, and someone has to look at it.
 */
export function purchaseMatchWarnings(lines: TMatchLine[]): string[] {
  const warnings: string[] = [];
  for (const line of lines) {
    if (!roundCost(line.unitCost).eq(roundCost(line.receivedUnitCost))) {
      warnings.push(
        `"${line.productName}": invoiced at ${dec(line.unitCost).toString()} but received at ${dec(line.receivedUnitCost).toString()} on ${line.receiptNo}`,
      );
    }
    if (dec(line.quantity).gt(line.pendingQty)) {
      warnings.push(
        `"${line.productName}": invoiced ${dec(line.quantity).toString()} but only ${dec(line.pendingQty).toString()} received and not yet invoiced on ${line.receiptNo}`,
      );
    }
  }
  return warnings;
}
