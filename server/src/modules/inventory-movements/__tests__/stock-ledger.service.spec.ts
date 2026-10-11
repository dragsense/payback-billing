import "reflect-metadata";
import { EInventoryMovementType } from "@payback-billing/contracts";
import { FindOperator, type EntityManager } from "typeorm";
import { beforeEach, describe, expect, it } from "vitest";
import type { EntityService } from "../../../common/database";
import { ProductEntity } from "../../products/entities/product.entity";
import {
  BatchEntity,
  InventoryMovementEntity,
  StockBalanceEntity,
} from "../entities";
import { StockLedgerService } from "../stock-ledger.service";

type Row = Record<string, unknown>;
type EntityClass = new () => object;

/**
 * Just enough of TypeORM for the ledger: tables held in memory, `findOne` /
 * `find` by a `where` map (with `IsNull()` and `In()`), `save`, and the
 * `EntityService.create` the ledger inserts through. Locks mean nothing here —
 * there is only ever one caller.
 */
class FakeDb {
  private readonly tables = new Map<EntityClass, Row[]>();
  private nextId = 1;

  table<T>(entity: new () => T): T[] {
    const key = entity as EntityClass;
    if (!this.tables.has(key)) this.tables.set(key, []);
    return this.tables.get(key) as T[];
  }

  private matches(row: Row, where: Row): boolean {
    return Object.entries(where).every(([key, expected]) => {
      if (expected === undefined) return true;
      const actual = row[key] ?? null;
      if (expected instanceof FindOperator) {
        if (expected.type === "isNull") return actual === null;
        if (expected.type === "in") {
          return (expected.value as unknown[]).includes(actual);
        }
        throw new Error(`FakeDb: unsupported operator "${expected.type}"`);
      }
      return actual === expected;
    });
  }

  readonly manager = {
    getRepository: (entity: EntityClass) => ({
      findOne: async ({ where }: { where: Row }) =>
        (this.table(entity) as Row[]).find((row) => this.matches(row, where)) ??
        null,
      find: async ({ where }: { where: Row }) =>
        (this.table(entity) as Row[]).filter((row) => this.matches(row, where)),
    }),
    // Rows are held by reference, so a saved row is already up to date.
    save: async <T>(row: T) => row,
  } as unknown as EntityManager;

  readonly entityService = {
    create: async (entity: EntityClass, data: Row) => {
      const row = Object.assign(new entity(), data, {
        id: `${entity.name}-${this.nextId++}`,
      });
      (this.table(entity) as Row[]).push(row as Row);
      return row;
    },
  } as unknown as EntityService;
}

const WAREHOUSE = "warehouse-1";
const day = (offset: number) =>
  new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

describe("StockLedgerService", () => {
  let db: FakeDb;
  let ledger: StockLedgerService;
  let product: ProductEntity;

  const addProduct = (patch: Partial<ProductEntity> = {}) => {
    const row = Object.assign(new ProductEntity(), {
      id: `product-${db.table(ProductEntity).length + 1}`,
      name: "Biscuits",
      trackInventory: true,
      quantityOnHand: 0,
      averageCost: 0,
      deletedAt: null,
      ...patch,
    });
    db.table(ProductEntity).push(row);
    return row;
  };

  const addBatch = (batchNo: string, expiryDate: string | null) => {
    const row = Object.assign(new BatchEntity(), {
      id: `batch-${batchNo}`,
      productId: product.id,
      batchNo,
      expiryDate,
    });
    db.table(BatchEntity).push(row);
    return row;
  };

  /** Stock in from a document — opening stock unless told otherwise. */
  const stockIn = (
    quantity: number,
    unitCost: number,
    extra: { batchId?: string; referenceId?: string } = {},
  ) =>
    ledger.post(db.manager, {
      productId: product.id,
      warehouseId: WAREHOUSE,
      type: EInventoryMovementType.OPENING_STOCK,
      direction: "in",
      quantity,
      unitCost,
      documentType: "opening_stock",
      documentNo: "OS-00001",
      ...extra,
    });

  const sell = (quantity: number, allowNegative = false) =>
    ledger.issue(db.manager, {
      productId: product.id,
      warehouseId: WAREHOUSE,
      type: EInventoryMovementType.SALE_OUT,
      quantity,
      allowNegative,
      documentType: "billing",
      documentNo: "INV-00001",
      referenceId: "billing-1",
    });

  const movements = () => db.table(InventoryMovementEntity);
  const balances = () => db.table(StockBalanceEntity);
  const sum = (values: number[]) =>
    Math.round(values.reduce((total, value) => total + value, 0) * 10_000) /
    10_000;

  /** The three figures that must always agree. */
  const expectInStep = () => {
    const ledgerTotal = sum(movements().map((row) => row.qtyIn - row.qtyOut));
    const balanceTotal = sum(balances().map((row) => row.quantity));
    expect(ledgerTotal).toBe(product.quantityOnHand);
    expect(balanceTotal).toBe(product.quantityOnHand);
  };

  beforeEach(() => {
    db = new FakeDb();
    ledger = new StockLedgerService(db.entityService);
    product = addProduct();
  });

  describe("stock in (opening stock)", () => {
    it("writes a ledger row, the balance and the average cost", async () => {
      const result = await stockIn(10, 100);

      expect(result).toMatchObject({
        unitCost: 100,
        value: 1000,
        balanceAfter: 10,
        averageCost: 100,
      });
      expect(product.quantityOnHand).toBe(10);
      expect(movements()).toHaveLength(1);
      expect(movements()[0]).toMatchObject({
        qtyIn: 10,
        qtyOut: 0,
        unitCost: 100,
        value: 1000,
        balanceAfter: 10,
        documentNo: "OS-00001",
      });
      expectInStep();
    });

    it("re-averages the cost on every stock-in", async () => {
      await stockIn(10, 100);
      await stockIn(30, 120);

      expect(product.quantityOnHand).toBe(40);
      expect(product.averageCost).toBe(115);
      expect(movements()[1].balanceAfter).toBe(40);
      expectInStep();
    });

    it("refuses a product that is not a stock item", async () => {
      product.trackInventory = false;
      await expect(stockIn(1, 10)).rejects.toThrow(/not a stock item/);
      expect(movements()).toHaveLength(0);
    });

    it("refuses a quantity of zero", async () => {
      await expect(stockIn(0, 10)).rejects.toThrow(/above zero/);
    });
  });

  describe("stock out (sales invoice)", () => {
    beforeEach(async () => {
      await stockIn(10, 100);
      await stockIn(30, 120);
    });

    it("leaves at the average cost and does not move it", async () => {
      const sale = await sell(5);

      expect(sale).toEqual({
        unitCost: 115,
        value: 575,
        shortfall: 0,
        places: [{ locationId: null, batchId: null, quantity: 5 }],
      });
      expect(product.quantityOnHand).toBe(35);
      expect(product.averageCost).toBe(115);
      expect(movements().at(-1)).toMatchObject({
        type: EInventoryMovementType.SALE_OUT,
        qtyOut: 5,
        balanceAfter: 35,
        referenceId: "billing-1",
      });
      expectInStep();
    });

    it("blocks a sale of more than is in stock", async () => {
      await expect(sell(41)).rejects.toThrow(
        /Insufficient stock for "Biscuits" \(have 40, need 41\)/,
      );
      // Refused before anything moved.
      expect(product.quantityOnHand).toBe(40);
      expect(movements()).toHaveLength(2);
    });

    it("oversells under the warn policy and reports the shortfall", async () => {
      const sale = await sell(45, true);

      expect(sale.shortfall).toBe(5);
      expect(product.quantityOnHand).toBe(-5);
      expectInStep();
    });
  });

  describe("sales return", () => {
    it("comes back in at the cost it was sold at", async () => {
      await stockIn(40, 115);
      const sale = await sell(5);

      await ledger.post(db.manager, {
        productId: product.id,
        warehouseId: WAREHOUSE,
        type: EInventoryMovementType.SALE_RETURN,
        direction: "in",
        quantity: 5,
        unitCost: sale.unitCost,
        documentType: "billing",
        documentNo: "INV-00001",
        referenceId: "billing-1",
      });

      expect(product.quantityOnHand).toBe(40);
      expect(product.averageCost).toBe(115);
      expectInStep();
    });
  });

  describe("cancelling a posted document", () => {
    it("reverses with new rows and restores the earlier average", async () => {
      await stockIn(10, 100);
      await stockIn(30, 120);

      await ledger.post(db.manager, {
        productId: product.id,
        warehouseId: WAREHOUSE,
        type: EInventoryMovementType.OPENING_STOCK,
        direction: "out",
        reversal: true,
        quantity: 30,
        unitCost: 120,
        documentType: "opening_stock",
        documentNo: "OS-00002",
        notes: "Cancelled: entered twice",
      });

      expect(product.quantityOnHand).toBe(10);
      expect(product.averageCost).toBe(100);
      // Nothing was edited or deleted: the two originals plus the reversal.
      expect(movements()).toHaveLength(3);
      expect(movements().at(-1)).toMatchObject({
        qtyOut: 30,
        unitCost: 120,
        value: 3600,
      });
      expectInStep();
    });

    it("cannot reverse stock that has already been sold", async () => {
      await stockIn(10, 100);
      await sell(8);

      await expect(
        ledger.post(db.manager, {
          productId: product.id,
          warehouseId: WAREHOUSE,
          type: EInventoryMovementType.OPENING_STOCK,
          direction: "out",
          reversal: true,
          quantity: 10,
          unitCost: 100,
          documentType: "opening_stock",
        }),
      ).rejects.toThrow(/Insufficient stock/);
      expect(product.quantityOnHand).toBe(2);
    });
  });

  describe("batches (first expiry, first out)", () => {
    it("sells the earliest expiry first and never an expired batch", async () => {
      const later = addBatch("B-LATER", day(60));
      const sooner = addBatch("B-SOONER", day(30));
      const expired = addBatch("B-EXPIRED", day(-1));
      await stockIn(5, 100, { batchId: later.id });
      await stockIn(5, 100, { batchId: sooner.id });
      await stockIn(5, 100, { batchId: expired.id });

      await sell(7);

      const at = (batchId: string) =>
        balances().find((row) => row.batchId === batchId)?.quantity;
      expect(at(sooner.id)).toBe(0);
      expect(at(later.id)).toBe(3);
      expect(at(expired.id)).toBe(5);
      expectInStep();
    });

    it("blocks a sale that only expired stock could cover", async () => {
      const good = addBatch("B-GOOD", day(30));
      const expired = addBatch("B-EXPIRED", day(-1));
      await stockIn(2, 100, { batchId: good.id });
      await stockIn(10, 100, { batchId: expired.id });

      await expect(sell(5)).rejects.toThrow(
        /have 2, need 5; 10 more is in expired batches/,
      );
    });
  });

  describe("purchase return", () => {
    const sendBack = (quantity: number, unitCost: number) =>
      ledger.issue(db.manager, {
        productId: product.id,
        warehouseId: WAREHOUSE,
        type: EInventoryMovementType.PURCHASE_RETURN,
        quantity,
        expiredStock: "any",
        reversalUnitCost: unitCost,
        documentType: "purchase_return",
        documentNo: "PR-00001",
        referenceId: "return-1",
      });

    it("leaves at the supplier's rate and works the average back", async () => {
      await stockIn(10, 100);
      await stockIn(30, 120);

      const returned = await sendBack(30, 120);

      expect(returned.unitCost).toBe(120);
      expect(returned.value).toBe(3600);
      expect(product.quantityOnHand).toBe(10);
      expect(product.averageCost).toBe(100);
      expectInStep();
    });

    it("can send back an expired batch, which a sale cannot touch", async () => {
      const expired = addBatch("B-EXPIRED", day(-1));
      await stockIn(5, 100, { batchId: expired.id });

      await expect(sell(1)).rejects.toThrow(/Insufficient stock/);
      const returned = await sendBack(5, 100);

      expect(returned.places).toEqual([
        { locationId: null, batchId: expired.id, quantity: 5 },
      ]);
      expect(product.quantityOnHand).toBe(0);
    });

    it("comes back to the same batches when the return is cancelled", async () => {
      const batch = addBatch("B-1", day(30));
      await stockIn(10, 100, { batchId: batch.id });
      const returned = await sendBack(4, 100);

      for (const place of returned.places) {
        await ledger.post(db.manager, {
          productId: product.id,
          warehouseId: WAREHOUSE,
          batchId: place.batchId,
          locationId: place.locationId,
          type: EInventoryMovementType.PURCHASE_RETURN,
          direction: "in",
          quantity: place.quantity,
          unitCost: 100,
          documentType: "purchase_return",
        });
      }

      expect(balances().find((row) => row.batchId === batch.id)?.quantity).toBe(10);
      expect(product.averageCost).toBe(100);
      expectInStep();
    });
  });

  describe("stock transfer", () => {
    const OTHER = "warehouse-2";

    it("moves stock between warehouses without changing its total or cost", async () => {
      const batch = addBatch("B-1", day(30));
      await stockIn(10, 100, { batchId: batch.id });
      await stockIn(10, 140);

      const out = await ledger.issue(db.manager, {
        productId: product.id,
        warehouseId: WAREHOUSE,
        type: EInventoryMovementType.TRANSFER_OUT,
        quantity: 6,
        expiredStock: "any",
        documentType: "stock_transfer",
      });
      // In transit: in neither warehouse.
      expect(product.quantityOnHand).toBe(14);

      for (const place of out.places) {
        await ledger.post(db.manager, {
          productId: product.id,
          warehouseId: OTHER,
          batchId: place.batchId,
          type: EInventoryMovementType.TRANSFER_IN,
          direction: "in",
          quantity: place.quantity,
          unitCost: out.unitCost,
          documentType: "stock_transfer",
        });
      }

      const inWarehouse = (warehouseId: string) =>
        sum(
          balances()
            .filter((row) => row.warehouseId === warehouseId)
            .map((row) => row.quantity),
        );
      expect(inWarehouse(WAREHOUSE)).toBe(14);
      expect(inWarehouse(OTHER)).toBe(6);
      expect(product.quantityOnHand).toBe(20);
      expect(product.averageCost).toBe(120);
      expectInStep();
    });
  });

  describe("writing off expired stock", () => {
    it("takes only expired batches", async () => {
      const good = addBatch("B-GOOD", day(30));
      const expired = addBatch("B-EXPIRED", day(-1));
      await stockIn(5, 100, { batchId: good.id });
      await stockIn(3, 100, { batchId: expired.id });

      const writeOff = (quantity: number) =>
        ledger.issue(db.manager, {
          productId: product.id,
          warehouseId: WAREHOUSE,
          type: EInventoryMovementType.ADJUSTMENT,
          quantity,
          expiredStock: "only",
          documentType: "stock_adjustment",
        });

      await expect(writeOff(4)).rejects.toThrow(/Insufficient stock/);
      await writeOff(3);

      const at = (batchId: string) =>
        balances().find((row) => row.batchId === batchId)?.quantity;
      expect(at(expired.id)).toBe(0);
      expect(at(good.id)).toBe(5);
      expectInStep();
    });
  });

  describe("landed cost", () => {
    const addCost = (value: number, forQuantity: number) =>
      ledger.revalue(db.manager, {
        productId: product.id,
        warehouseId: WAREHOUSE,
        type: EInventoryMovementType.LANDED_COST,
        value,
        forQuantity,
        documentType: "landed_cost",
        documentNo: "LC-00001",
      });

    it("raises the average cost without changing the quantity", async () => {
      await stockIn(10, 100);

      const added = await addCost(250, 10);

      expect(added).toEqual({ value: 250, averageCost: 125 });
      expect(product.quantityOnHand).toBe(10);
      expect(product.averageCost).toBe(125);
      expect(movements().at(-1)).toMatchObject({
        type: EInventoryMovementType.LANDED_COST,
        qtyIn: 0,
        qtyOut: 0,
        value: 250,
      });
      expectInStep();
    });

    it("adds only the share of goods still in stock", async () => {
      await stockIn(10, 100);
      await sell(6);

      // 4 of the 10 received are left, so 40% of the charge can be carried.
      const added = await addCost(250, 10);

      expect(added.value).toBe(100);
      expect(product.averageCost).toBe(125);
    });

    it("adds nothing when the product is out of stock", async () => {
      await stockIn(5, 100);
      await sell(5);

      expect((await addCost(250, 5)).value).toBe(0);
      expect(movements().some((row) => row.type === EInventoryMovementType.LANDED_COST)).toBe(false);
    });

    it("comes off again when the landed cost is cancelled", async () => {
      await stockIn(10, 100);
      const added = await addCost(250, 10);

      await addCost(-added.value, 10);

      expect(product.averageCost).toBe(100);
      expect(product.quantityOnHand).toBe(10);
    });
  });

  it("keeps ledger, balances and product total in step over a mixed run", async () => {
    await stockIn(12.5, 80.25);
    await sell(2.25);
    await stockIn(7.75, 91.4);
    await sell(10);
    await sell(1.5);

    expect(product.quantityOnHand).toBe(6.5);
    expectInStep();
  });
});
