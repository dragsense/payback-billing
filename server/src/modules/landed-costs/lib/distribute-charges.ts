import { BadRequestException } from "@nestjs/common";
import { ELandedCostMethod } from "@payback-billing/contracts";
import { dec, roundMoney, type TDecimalInput } from "../../inventory-movements";

/** A received line the charges are shared over. */
export type TChargeLine = {
  productId: string;
  productName: string;
  /** What was received, in base units. */
  quantity: TDecimalInput;
  /** What the line cost, in the base currency. */
  value: TDecimalInput;
  /** Weight of one base unit, when the product has one. */
  unitWeight: TDecimalInput | null;
};

/**
 * Shares a total charge over received lines — by each line's value, its
 * quantity or its weight. Every share is rounded to the paisa and the last
 * line takes whatever rounding left over, so the shares always add up to
 * exactly the total.
 *
 * Returns one share per line, in the lines' order.
 */
export function distributeCharges(
  total: TDecimalInput,
  lines: TChargeLine[],
  method: ELandedCostMethod,
): number[] {
  if (lines.length === 0) {
    throw new BadRequestException("There are no received goods to put the charges on");
  }

  const basis = lines.map((line) => {
    if (method === ELandedCostMethod.QUANTITY) return dec(line.quantity);
    if (method === ELandedCostMethod.VALUE) return dec(line.value);
    if (line.unitWeight === null || dec(line.unitWeight).lte(0)) {
      throw new BadRequestException(
        `"${line.productName}" has no weight — give it one, or share the charges out by value or quantity`,
      );
    }
    return dec(line.quantity).times(line.unitWeight);
  });
  const whole = basis.reduce((sum, part) => sum.plus(part), dec(0));
  if (whole.lte(0)) {
    throw new BadRequestException(
      "The received goods have nothing to share the charges by — choose another method",
    );
  }

  const amount = roundMoney(total);
  let given = dec(0);
  return basis.map((part, index) => {
    const share =
      index === basis.length - 1
        ? amount.minus(given)
        : roundMoney(amount.times(part).div(whole));
    given = given.plus(share);
    return share.toNumber();
  });
}
