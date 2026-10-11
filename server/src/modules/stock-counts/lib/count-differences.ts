import { dec, roundQty, type TDecimalInput } from "../../inventory-movements";

export type TCountedLine = {
  productId: string;
  locationId: string | null;
  batchId: string | null;
  systemQty: TDecimalInput;
  countedQty: TDecimalInput | null;
};

export type TCountDifference = Pick<
  TCountedLine,
  "productId" | "locationId" | "batchId"
> & {
  /** Counted less system: positive is stock found, negative is stock missing. */
  quantityChange: number;
};

/**
 * What a count found wrong: one line per place where the shelf and the system
 * disagree. A line nobody counted says nothing either way, so it is left out —
 * an uncounted shelf is not an empty one.
 */
export function countDifferences(lines: TCountedLine[]): TCountDifference[] {
  const differences: TCountDifference[] = [];
  for (const line of lines) {
    if (line.countedQty === null) continue;
    const change = roundQty(dec(line.countedQty).minus(line.systemQty));
    if (change.isZero()) continue;
    differences.push({
      productId: line.productId,
      locationId: line.locationId,
      batchId: line.batchId,
      quantityChange: change.toNumber(),
    });
  }
  return differences;
}
