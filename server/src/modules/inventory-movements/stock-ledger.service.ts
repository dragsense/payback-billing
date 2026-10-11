import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { EInventoryMovementType } from "@payback-billing/contracts";
import { In, IsNull, type EntityManager } from "typeorm";
import { RequestContext } from "../../common/context";
import { EntityService } from "../../common/database";
// The entity file, not the products index: that index exports the products
// module, which imports this one.
import { ProductEntity } from "../products/entities/product.entity";
import {
  BatchEntity,
  InventoryMovementEntity,
  StockBalanceEntity,
} from "./entities";
import {
  allocateStock,
  type TAllocationResult,
  type TExpiredStock,
  type TStockBucket,
} from "./lib/stock-allocation";
import {
  averageCostAfterReversal,
  averageCostAfterStockIn,
  dec,
  roundCost,
  roundMoney,
  roundQty,
  stockValue,
  type TDecimalInput,
} from "./lib/stock-math";

/** The document behind a movement: its kind, number and id. */
type TStockDocument = {
  documentType: string;
  documentNo?: string | null;
  referenceId?: string | null;
  notes?: string | null;
  occurredAt?: Date;
};

export type TStockPosting = TStockDocument & {
  productId: string;
  warehouseId: string;
  locationId?: string | null;
  batchId?: string | null;
  type: EInventoryMovementType;
  direction: "in" | "out";
  /** In the product's base unit, always positive. */
  quantity: TDecimalInput;
  /**
   * Cost per base unit. Needed for stock coming in. Stock going out leaves at
   * the product's current average cost, so this is ignored there — unless
   * `reversal` is set.
   */
  unitCost?: TDecimalInput;
  /**
   * This stock-out undoes an earlier stock-in (a cancelled document): the
   * quantity leaves at `unitCost`, the cost it came in at, and the average is
   * worked back to what it was.
   */
  reversal?: boolean;
  /** Let the place go below zero — only for a sale under the "warn" policy. */
  allowNegative?: boolean;
};

export type TStockPostingResult = {
  /** Cost per base unit the movement was valued at. */
  unitCost: number;
  value: number;
  /** Stock at the place after the movement. */
  balanceAfter: number;
  /** The product's weighted average cost after the movement. */
  averageCost: number;
};

/** Stock leaving a warehouse without saying which rack or batch — a sale. */
export type TStockIssue = TStockDocument & {
  productId: string;
  warehouseId: string;
  type: EInventoryMovementType;
  quantity: TDecimalInput;
  /** Sell what is not there rather than refuse — the "warn" policy. */
  allowNegative?: boolean;
  /** Whether expired batches may be taken. A sale skips them (the default). */
  expiredStock?: TExpiredStock;
  /**
   * Leave at this cost per base unit instead of the average, and work the
   * average back — for goods going back the way they came (a return to the
   * supplier), not for a sale.
   */
  reversalUnitCost?: TDecimalInput;
};

/** A change in what stock is worth, with no change in quantity. */
export type TStockRevaluation = TStockDocument & {
  productId: string;
  warehouseId: string;
  type: EInventoryMovementType;
  /** In the base currency. Positive adds to cost, negative takes it off. */
  value: TDecimalInput;
  /** The quantity (base units) the value belongs to — what was received. */
  forQuantity: TDecimalInput;
};

/** One place an issue drew from — enough to put the same stock back. */
export type TStockPlace = {
  locationId: string | null;
  batchId: string | null;
  /** In base units. */
  quantity: number;
};

export type TStockIssueResult = {
  /** Cost per base unit — the cost of goods sold. */
  unitCost: number;
  value: number;
  /** How much of the quantity was not in stock. Zero unless overselling. */
  shortfall: number;
  /** Where the stock was taken from, in the order it was taken. */
  places: TStockPlace[];
};

const today = () => new Date().toISOString().slice(0, 10);

/**
 * The one way stock changes. Every document that moves stock calls in here
 * inside its own transaction, and each call does the three things that must
 * never come apart: writes the ledger row, moves the balance at that place,
 * and keeps the product's total and weighted average cost in step.
 */
@Injectable()
export class StockLedgerService {
  constructor(private readonly entityService: EntityService) {}

  /** One movement at one named place (warehouse + rack + batch). */
  async post(
    manager: EntityManager,
    input: TStockPosting,
  ): Promise<TStockPostingResult> {
    const quantity = roundQty(input.quantity);
    if (quantity.lte(0)) {
      throw new BadRequestException("A stock movement needs a quantity above zero");
    }

    // Locking the product row serialises every posting for that product, so
    // two documents cannot both read the same balance and average.
    const product = await this.lockProduct(manager, input.productId);
    const balance = await this.lockBalance(manager, input);
    const onHand = dec(product.quantityOnHand);
    const atPlace = dec(balance.quantity);
    const average = dec(product.averageCost);

    let unitCost = roundCost(average);
    let nextAverage = roundCost(average);

    if (input.direction === "in") {
      unitCost = roundCost(input.unitCost ?? average);
      nextAverage = averageCostAfterStockIn(onHand, average, quantity, unitCost);
    } else {
      if (!input.allowNegative && atPlace.lt(quantity)) {
        throw new BadRequestException(
          `Insufficient stock for "${product.name}" (have ${atPlace.toString()}, need ${quantity.toString()})`,
        );
      }
      if (input.reversal) {
        unitCost = roundCost(input.unitCost ?? average);
        nextAverage = averageCostAfterReversal(
          onHand,
          average,
          quantity,
          unitCost,
        );
      }
    }

    const signed = input.direction === "in" ? quantity : quantity.negated();
    const nextAtPlace = roundQty(atPlace.plus(signed));
    const nextOnHand = roundQty(onHand.plus(signed));
    const value = stockValue(quantity, unitCost);
    const userId = RequestContext.get("userId");

    balance.quantity = nextAtPlace.toNumber();
    if (userId) balance.updatedByUserId = userId;
    await manager.save(balance);

    product.quantityOnHand = nextOnHand.toNumber();
    product.averageCost = nextAverage.toNumber();
    if (userId) product.updatedByUserId = userId;
    await manager.save(product);

    await this.entityService.create(
      InventoryMovementEntity,
      {
        productId: product.id,
        type: input.type,
        quantity: quantity.toNumber(),
        warehouseId: input.warehouseId,
        locationId: input.locationId ?? null,
        batchId: input.batchId ?? null,
        documentType: input.documentType,
        documentNo: input.documentNo ?? null,
        qtyIn: input.direction === "in" ? quantity.toNumber() : 0,
        qtyOut: input.direction === "out" ? quantity.toNumber() : 0,
        unitCost: unitCost.toNumber(),
        value: value.toNumber(),
        balanceAfter: nextAtPlace.toNumber(),
        referenceType: input.documentType,
        referenceId: input.referenceId ?? null,
        notes: input.notes ?? null,
        occurredAt: input.occurredAt ?? new Date(),
      },
      undefined,
      manager,
    );

    return {
      unitCost: unitCost.toNumber(),
      value: value.toNumber(),
      balanceAfter: nextAtPlace.toNumber(),
      averageCost: nextAverage.toNumber(),
    };
  }

  /**
   * Takes a quantity out of a warehouse, choosing the racks and batches
   * itself — earliest expiry first, never an expired batch (see
   * `allocateStock`). One ledger row per place it draws from.
   *
   * Short of stock, it refuses — or, with `allowNegative`, sells the rest
   * anyway and reports it as `shortfall`; that remainder is booked against the
   * warehouse with no rack or batch, where the next stock-in will cover it.
   */
  async issue(
    manager: EntityManager,
    input: TStockIssue,
  ): Promise<TStockIssueResult> {
    const quantity = roundQty(input.quantity);
    const product = await this.lockProduct(manager, input.productId);
    const plan = await this.plan(
      manager,
      input.productId,
      input.warehouseId,
      quantity,
      input.expiredStock,
    );

    if (plan.shortfall.gt(0) && !input.allowNegative) {
      throw new BadRequestException(insufficientMessage(product.name, plan, quantity));
    }

    const places = [
      ...plan.allocations,
      ...(plan.shortfall.gt(0)
        ? [{ locationId: null, batchId: null, quantity: plan.shortfall }]
        : []),
    ];

    // A sale leaves at the average cost, which a stock-out does not move —
    // so every row of the issue carries the same cost. A return leaves at
    // the cost it names.
    const reversal = input.reversalUnitCost !== undefined;
    const unitCost = roundCost(
      reversal ? (input.reversalUnitCost as TDecimalInput) : product.averageCost,
    );
    let value = dec(0);
    for (const place of places) {
      const posted = await this.post(manager, {
        ...input,
        direction: "out",
        quantity: place.quantity,
        locationId: place.locationId,
        batchId: place.batchId,
        allowNegative: input.allowNegative,
        ...(reversal ? { reversal: true, unitCost } : {}),
      });
      value = value.plus(posted.value);
    }

    return {
      unitCost: unitCost.toNumber(),
      value: roundMoney(value).toNumber(),
      shortfall: plan.shortfall.toNumber(),
      places: places.map((place) => ({
        locationId: place.locationId,
        batchId: place.batchId,
        quantity: place.quantity.toNumber(),
      })),
    };
  }

  /**
   * Changes what a product's stock is worth without changing how much there
   * is — landed cost added to goods already received (or taken off again).
   * The value is spread over everything on hand, so the average cost moves by
   * `value ÷ on hand`.
   *
   * Only what is still in stock can carry the cost: `value` is scaled down to
   * the share of `forQuantity` that is on hand, and nothing at all is added
   * when the product is out of stock. Returns what was actually added.
   */
  async revalue(
    manager: EntityManager,
    input: TStockRevaluation,
  ): Promise<{ value: number; averageCost: number }> {
    const product = await this.lockProduct(manager, input.productId);
    const onHand = dec(product.quantityOnHand);
    const average = dec(product.averageCost);
    const forQuantity = roundQty(input.forQuantity);
    if (onHand.lte(0) || forQuantity.lte(0)) {
      return { value: 0, averageCost: average.toNumber() };
    }

    const share = onHand.lt(forQuantity) ? onHand.div(forQuantity) : dec(1);
    let value = roundMoney(dec(input.value).times(share));
    // Taking cost off cannot push what stock is worth below nothing.
    const worth = roundMoney(onHand.times(average));
    if (value.negated().gt(worth)) value = worth.negated();
    if (value.isZero()) return { value: 0, averageCost: average.toNumber() };

    const perUnit = value.div(onHand);
    const nextAverage = roundCost(average.plus(perUnit));
    const userId = RequestContext.get("userId");

    product.averageCost = nextAverage.toNumber();
    if (userId) product.updatedByUserId = userId;
    await manager.save(product);

    await this.entityService.create(
      InventoryMovementEntity,
      {
        productId: product.id,
        type: input.type,
        // No goods move: the row is here for its value.
        quantity: 0,
        warehouseId: input.warehouseId,
        locationId: null,
        batchId: null,
        documentType: input.documentType,
        documentNo: input.documentNo ?? null,
        qtyIn: 0,
        qtyOut: 0,
        unitCost: roundCost(perUnit).toNumber(),
        value: value.toNumber(),
        balanceAfter: onHand.toNumber(),
        referenceType: input.documentType,
        referenceId: input.referenceId ?? null,
        notes: input.notes ?? null,
        occurredAt: input.occurredAt ?? new Date(),
      },
      undefined,
      manager,
    );

    return { value: value.toNumber(), averageCost: nextAverage.toNumber() };
  }

  /**
   * What `issue` would do for this quantity, without doing it — for checking
   * stock before a document is written. `shortfall` above zero means there is
   * not enough sellable stock in the warehouse.
   */
  async plan(
    manager: EntityManager,
    productId: string,
    warehouseId: string,
    quantity: TDecimalInput,
    expiredStock: TExpiredStock = "skip",
  ): Promise<TAllocationResult> {
    const balances = await manager.getRepository(StockBalanceEntity).find({
      where: { productId, warehouseId },
    });
    const batchIds = [
      ...new Set(balances.map((row) => row.batchId).filter(Boolean)),
    ] as string[];
    const batches = batchIds.length
      ? await manager.getRepository(BatchEntity).find({
          where: { id: In(batchIds) },
        })
      : [];
    const expiryOf = new Map(batches.map((row) => [row.id, row.expiryDate]));

    const buckets: TStockBucket[] = balances.map((row) => ({
      locationId: row.locationId,
      batchId: row.batchId,
      quantity: row.quantity,
      expiryDate: row.batchId ? (expiryOf.get(row.batchId) ?? null) : null,
    }));
    return allocateStock(buckets, quantity, today(), expiredStock);
  }

  private async lockProduct(
    manager: EntityManager,
    productId: string,
  ): Promise<ProductEntity> {
    const tenantId = RequestContext.get("tenantId");
    const product = await manager.getRepository(ProductEntity).findOne({
      where: {
        id: productId,
        deletedAt: IsNull(),
        ...(tenantId ? { tenantId } : {}),
      },
      lock: { mode: "pessimistic_write" },
    });
    if (!product) throw new NotFoundException("Product not found");
    if (!product.trackInventory) {
      throw new BadRequestException(
        `"${product.name}" is not a stock item — inventory is not tracked for it`,
      );
    }
    return product;
  }

  /** The balance row for this place, created at zero the first time. */
  private async lockBalance(
    manager: EntityManager,
    input: Pick<
      TStockPosting,
      "productId" | "warehouseId" | "locationId" | "batchId"
    >,
  ): Promise<StockBalanceEntity> {
    const existing = await manager.getRepository(StockBalanceEntity).findOne({
      where: {
        productId: input.productId,
        warehouseId: input.warehouseId,
        locationId: input.locationId ?? IsNull(),
        batchId: input.batchId ?? IsNull(),
      },
      lock: { mode: "pessimistic_write" },
    });
    if (existing) return existing;

    return this.entityService.create(
      StockBalanceEntity,
      {
        productId: input.productId,
        warehouseId: input.warehouseId,
        locationId: input.locationId ?? null,
        batchId: input.batchId ?? null,
        quantity: 0,
      },
      undefined,
      manager,
    );
  }
}

/** Says how much there is, and whether expired stock is why it is not enough. */
export function insufficientMessage(
  productName: string,
  plan: Pick<TAllocationResult, "available" | "expired">,
  quantity: TDecimalInput,
): string {
  const expired = plan.expired.gt(0)
    ? `; ${plan.expired.toString()} more is in expired batches`
    : "";
  return `Insufficient stock for "${productName}" (have ${plan.available.toString()}, need ${dec(quantity).toString()}${expired})`;
}
