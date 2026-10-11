import type Decimal from "decimal.js";
import { dec, roundQty, type TDecimalInput } from "./stock-math";

/** Stock at one rack + batch of a warehouse, as the allocator sees it. */
export type TStockBucket = {
  locationId: string | null;
  batchId: string | null;
  quantity: TDecimalInput;
  /** `YYYY-MM-DD`; `null` for stock that does not expire. */
  expiryDate?: string | null;
};

export type TStockAllocation = {
  locationId: string | null;
  batchId: string | null;
  quantity: Decimal;
};

export type TAllocationResult = {
  allocations: TStockAllocation[];
  /** What could not be found in sellable stock. Zero when fully covered. */
  shortfall: Decimal;
  /** Sellable stock before the allocation. */
  available: Decimal;
  /** Stock passed over because its batch has expired. */
  expired: Decimal;
};

/**
 * What to do with expired batches:
 *  - `skip` — never take them (a sale; the default);
 *  - `only` — take nothing else (writing off expired stock);
 *  - `any`  — expiry does not matter (damage, a transfer, a return).
 */
export type TExpiredStock = "skip" | "only" | "any";

const isExpired = (bucket: TStockBucket, today: string) =>
  bucket.expiryDate != null && bucket.expiryDate < today;

/**
 * Chooses which stock an outgoing quantity is taken from — first expiry,
 * first out (FEFO):
 *
 *  - an expired batch is never used;
 *  - the batch that expires soonest goes first;
 *  - stock with no expiry date goes last, since it loses nothing by waiting.
 *
 * Takes as much as each place holds, in that order, until the quantity is
 * covered. Whatever is left over comes back as `shortfall` — the caller
 * decides whether that blocks the sale or only warns.
 */
export function allocateStock(
  buckets: TStockBucket[],
  required: TDecimalInput,
  today: string,
  expiredStock: TExpiredStock = "skip",
): TAllocationResult {
  let expired = dec(0);
  const sellable: TStockBucket[] = [];
  for (const bucket of buckets) {
    if (dec(bucket.quantity).lte(0)) continue;
    const gone = isExpired(bucket, today);
    if (gone) expired = expired.plus(bucket.quantity);
    if (expiredStock === "skip" && gone) continue;
    if (expiredStock === "only" && !gone) continue;
    sellable.push(bucket);
  }

  sellable.sort((a, b) => {
    if (a.expiryDate == null && b.expiryDate == null) return 0;
    if (a.expiryDate == null) return 1;
    if (b.expiryDate == null) return -1;
    return a.expiryDate < b.expiryDate ? -1 : a.expiryDate > b.expiryDate ? 1 : 0;
  });

  const available = sellable.reduce(
    (sum, bucket) => sum.plus(bucket.quantity),
    dec(0),
  );

  let remaining = roundQty(required);
  const allocations: TStockAllocation[] = [];
  for (const bucket of sellable) {
    if (remaining.lte(0)) break;
    const take = remaining.lt(bucket.quantity)
      ? remaining
      : roundQty(bucket.quantity);
    allocations.push({
      locationId: bucket.locationId,
      batchId: bucket.batchId,
      quantity: take,
    });
    remaining = roundQty(remaining.minus(take));
  }

  return {
    allocations,
    shortfall: remaining.gt(0) ? remaining : dec(0),
    available: roundQty(available),
    expired: roundQty(expired),
  };
}
