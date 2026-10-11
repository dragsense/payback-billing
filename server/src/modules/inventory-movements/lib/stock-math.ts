import Decimal from "decimal.js";

/**
 * Decimal arithmetic for stock and cost. Quantities are kept to 4 places, unit
 * costs to 6 and money to 2, each rounded half-up when stored — never worked
 * out in floats, where `0.1 + 0.2` is not `0.3`.
 */
export type TDecimalInput = Decimal.Value;

export const QTY_SCALE = 4;
export const COST_SCALE = 6;
export const MONEY_SCALE = 2;

export const dec = (value: TDecimalInput | null | undefined): Decimal =>
  new Decimal(value ?? 0);

const round = (value: TDecimalInput, scale: number): Decimal =>
  dec(value).toDecimalPlaces(scale, Decimal.ROUND_HALF_UP);

export const roundQty = (value: TDecimalInput): Decimal =>
  round(value, QTY_SCALE);
export const roundCost = (value: TDecimalInput): Decimal =>
  round(value, COST_SCALE);
export const roundMoney = (value: TDecimalInput): Decimal =>
  round(value, MONEY_SCALE);

/** `quantity × unitCost`, as money. */
export const stockValue = (
  quantity: TDecimalInput,
  unitCost: TDecimalInput,
): Decimal => roundMoney(dec(quantity).times(unitCost));

/**
 * Weighted average cost after stock comes in:
 * `(onHand × average + qtyIn × costIn) ÷ (onHand + qtyIn)`.
 *
 * With nothing on hand (or a negative balance, when overselling is allowed)
 * there is no old stock to average with, so the incoming cost becomes the
 * average.
 */
export function averageCostAfterStockIn(
  onHand: TDecimalInput,
  averageCost: TDecimalInput,
  qtyIn: TDecimalInput,
  costIn: TDecimalInput,
): Decimal {
  const have = dec(onHand);
  const incoming = dec(qtyIn);
  if (incoming.lte(0)) return roundCost(averageCost);
  if (have.lte(0)) return roundCost(costIn);
  return roundCost(
    have
      .times(averageCost)
      .plus(incoming.times(costIn))
      .div(have.plus(incoming)),
  );
}

/**
 * Weighted average cost after an earlier stock-in is reversed (a cancelled
 * document): its quantity leaves at the cost it came in at, and what is left
 * is re-averaged. The opposite of {@link averageCostAfterStockIn}.
 *
 * An ordinary stock-out (a sale) does not use this — it leaves at the current
 * average, which therefore does not move.
 */
export function averageCostAfterReversal(
  onHand: TDecimalInput,
  averageCost: TDecimalInput,
  qtyOut: TDecimalInput,
  costOut: TDecimalInput,
): Decimal {
  const remaining = dec(onHand).minus(qtyOut);
  if (remaining.lte(0)) return roundCost(averageCost);
  const value = dec(onHand).times(averageCost).minus(dec(qtyOut).times(costOut));
  if (value.lte(0)) return roundCost(averageCost);
  return roundCost(value.div(remaining));
}
