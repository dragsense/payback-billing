import { BadRequestException } from "@nestjs/common";
import type Decimal from "decimal.js";
import {
  dec,
  roundCost,
  roundQty,
  type TDecimalInput,
} from "../../inventory-movements/lib/stock-math";

type TUnitSource = {
  name: string;
  /** The base unit stock is kept in. */
  unit: string | null;
  units?: { unit: string; factor: TDecimalInput }[] | null;
};

const same = (a: string | null | undefined, b: string | null | undefined) =>
  (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

/**
 * How many base units are in one `unit` of this product. No unit, or the
 * product's own base unit, is `1`; anything else must be one of the product's
 * declared conversions ("1 carton = 24 pcs").
 */
export function unitFactor(
  product: TUnitSource,
  unit: string | null | undefined,
): Decimal {
  if (!unit?.trim() || same(unit, product.unit)) return dec(1);
  const match = product.units?.find((row) => same(row.unit, unit));
  if (!match) {
    throw new BadRequestException(
      `"${product.name}" has no conversion for the unit "${unit}"`,
    );
  }
  return dec(match.factor);
}

/** A quantity entered in `unit`, in base units. */
export const toBaseQuantity = (
  quantity: TDecimalInput,
  factor: TDecimalInput,
): Decimal => roundQty(dec(quantity).times(factor));

/** The cost of one `unit`, as the cost of one base unit. */
export const toBaseUnitCost = (
  unitCost: TDecimalInput,
  factor: TDecimalInput,
): Decimal => roundCost(dec(unitCost).div(factor));
