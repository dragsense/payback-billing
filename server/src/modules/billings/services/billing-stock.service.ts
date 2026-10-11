import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import {
  EBillingType,
  EInventoryMovementType,
  ENegativeStockPolicy,
  EProductTrackingType,
  type TCreateBillingLineItemData,
} from "@payback-billing/contracts";
import { IsNull, Not, type EntityManager } from "typeorm";
import { EntityService } from "../../../common/database";
import {
  InventoryMovementEntity,
  StockLedgerService,
  dec,
  insufficientMessage,
  roundQty,
  stockValue,
} from "../../inventory-movements";
import { InventorySettingsService } from "../../inventory-settings";
import { ProductSerialsService, assertSerialCount } from "../../product-serials";
import { ProductsService } from "../../products";
import { WarehousesService } from "../../warehouses";
import { BillingEntity, BillingLineItemEntity } from "../entities";

/** The ledger's name for a billing. */
const DOCUMENT_TYPE = "billing";

/** Which way a billing of this type moves stock, if it moves any. */
function directionOf(
  type: EBillingType | null | undefined,
): "in" | "out" | null {
  if (type === EBillingType.SALE_INVOICE) return "out";
  // Goods back from the customer.
  if (type === EBillingType.CREDIT_NOTE) return "in";
  // A debit note or a withholding statement changes money, not stock.
  return null;
}

/** A line that will move stock, by its position in the request. */
type TStockLine = {
  index: number;
  productId: string;
  productName: string;
  warehouseId: string;
  /** The units of a serial-tracked product the line moves; `null` otherwise. */
  serialIds: string[] | null;
};

/** What `prepare` worked out — handed to `post` once the billing exists. */
export type TPreparedBillingStock = {
  direction: "in" | "out" | null;
  lines: TStockLine[];
  allowNegative: boolean;
  /** Lines that go through although stock is short (the "warn" policy). */
  warnings: string[];
};

const NOTHING: TPreparedBillingStock = {
  direction: null,
  lines: [],
  allowNegative: false,
  warnings: [],
};

/**
 * Where billing meets the stock ledger.
 *
 * A sales invoice takes its product lines out of stock and records what they
 * cost (cost of goods sold); a credit note puts them back. Cancelling,
 * refunding or deleting the billing reverses that with new ledger rows.
 *
 * All of it is skipped until the business turns inventory on: an invoice from
 * before then never touches the ledger, and neither does a line whose product
 * is not a stock item.
 */
@Injectable()
export class BillingStockService {
  private readonly logger = new Logger(BillingStockService.name);

  constructor(
    private readonly entityService: EntityService,
    private readonly inventorySettings: InventorySettingsService,
    private readonly warehouses: WarehousesService,
    private readonly products: ProductsService,
    private readonly ledger: StockLedgerService,
    private readonly serials: ProductSerialsService,
  ) {}

  /**
   * Checks the lines against stock *before* the billing is written, so a sale
   * that is going to be refused is refused while there is still nothing to
   * undo. Under the "block" policy a short line throws; under "warn" it comes
   * back as a warning for the caller to show.
   */
  async prepare(
    type: EBillingType | null | undefined,
    lineItems: TCreateBillingLineItemData[],
    /**
     * `skipSerials`: a restored billing no longer knows which units it sold,
     * so its serial-tracked lines are left alone and reported.
     */
    options: { skipSerials?: boolean } = {},
  ): Promise<TPreparedBillingStock> {
    const direction = directionOf(type);
    if (!direction || !lineItems.some((item) => item.productId)) return NOTHING;

    const settings = await this.inventorySettings.get();
    if (!settings.inventoryEnabled) return NOTHING;

    const allowNegative =
      settings.negativeStockPolicy === ENegativeStockPolicy.WARN;
    const lines: TStockLine[] = [];
    const warnings: string[] = [];
    // Two lines of the same product draw on the same stock, so the check is
    // on what the whole invoice asks of each product in each warehouse.
    const asked = new Map<
      string,
      { name: string; productId: string; warehouseId: string; quantity: number }
    >();

    for (const [index, item] of lineItems.entries()) {
      if (!item.productId || !(Number(item.quantity ?? 1) > 0)) continue;
      const product = await this.products.get(item.productId);
      if (!product.trackInventory) continue;
      const serialTracked =
        product.trackingType === EProductTrackingType.SERIAL;
      if (serialTracked && (!settings.serialTracking || options.skipSerials)) {
        warnings.push(
          `"${product.name}" is tracked by serial number — its stock was not changed by this invoice`,
        );
        continue;
      }

      const warehouse = await this.warehouses.resolve(
        item.warehouseId ?? product.defaultWarehouseId,
      );
      // A serial-tracked line names its units: one per unit of quantity.
      let serialIds: string[] | null = null;
      if (serialTracked) {
        serialIds = [...new Set(item.serialIds ?? [])];
        assertSerialCount(serialIds.length, item.quantity ?? 1, product.name);
        if (direction === "out") {
          await this.serials.assertSellable(
            this.entityService.getManager(BillingLineItemEntity),
            {
              productId: product.id,
              productName: product.name,
              warehouseId: warehouse.id,
              serialIds,
            },
          );
        }
      }
      lines.push({
        index,
        productId: product.id,
        productName: product.name,
        warehouseId: warehouse.id,
        serialIds,
      });

      const key = `${product.id}:${warehouse.id}`;
      const entry = asked.get(key) ?? {
        name: product.name,
        productId: product.id,
        warehouseId: warehouse.id,
        quantity: 0,
      };
      entry.quantity = roundQty(
        dec(entry.quantity).plus(item.quantity ?? 1),
      ).toNumber();
      asked.set(key, entry);
    }

    if (direction === "out") {
      const manager = this.entityService.getManager(BillingLineItemEntity);
      for (const entry of asked.values()) {
        const plan = await this.ledger.plan(
          manager,
          entry.productId,
          entry.warehouseId,
          entry.quantity,
        );
        if (plan.shortfall.lte(0)) continue;
        const message = insufficientMessage(entry.name, plan, entry.quantity);
        if (!allowNegative) throw new BadRequestException(message);
        warnings.push(message);
      }
    }

    return { direction, lines, allowNegative, warnings };
  }

  /**
   * Moves the stock for a billing that has just been created and writes the
   * cost onto each line. One transaction: either every line moves or none.
   */
  async post(
    billing: Pick<BillingEntity, "id" | "invoiceRef" | "issueDate">,
    savedLines: BillingLineItemEntity[],
    prepared: TPreparedBillingStock,
  ): Promise<void> {
    const { direction } = prepared;
    if (!direction || prepared.lines.length === 0) return;

    await this.entityService
      .getManager(BillingLineItemEntity)
      .transaction(async (manager) => {
        for (const stockLine of prepared.lines) {
          const line = savedLines[stockLine.index];
          if (!line) continue;
          await this.moveLine(manager, billing, line, stockLine.warehouseId, {
            direction,
            allowNegative: prepared.allowNegative,
          });
          if (stockLine.serialIds?.length) {
            const units = {
              productId: stockLine.productId,
              productName: stockLine.productName,
              warehouseId: stockLine.warehouseId,
              serialIds: stockLine.serialIds,
            };
            // A sale marks its units sold; a credit note brings them back.
            if (direction === "out") {
              await this.serials.sell(manager, {
                ...units,
                billingId: billing.id,
                billingLineItemId: line.id,
                billingNo: billing.invoiceRef,
              });
            } else {
              await this.serials.restock(manager, units);
            }
          }
        }
      });
    this.logger.log(
      `Billing ${billing.id}: stock ${direction} for ${prepared.lines.length} line(s)`,
    );
  }

  /**
   * Puts back whatever the billing moved — it was cancelled, refunded or
   * deleted. Each product goes back to the racks and batches it came from, at
   * the cost it left at. Lines already returned are left alone, so calling
   * this twice (cancel, then delete) moves nothing the second time.
   */
  async returnStock(billingId: string, reason: string): Promise<void> {
    const billing = await this.entityService
      .getRepository(BillingEntity)
      .findOne({ where: { id: billingId }, withDeleted: true });
    const direction = billing ? directionOf(billing.type) : null;
    if (!billing || !direction) return;

    await this.entityService
      .getManager(BillingLineItemEntity)
      .transaction(async (manager) => {
        const lines = await manager.getRepository(BillingLineItemEntity).find({
          where: {
            billingId,
            warehouseId: Not(IsNull()),
            stockReturnedAt: IsNull(),
          },
        });
        if (lines.length === 0) return;

        const settings = await this.inventorySettings.get();
        const returnedAt = new Date();
        const done = new Set<string>();

        for (const line of lines) {
          // Every line of one product is undone together, from the ledger's
          // own record of where that product went.
          if (!line.productId || done.has(line.productId)) continue;
          done.add(line.productId);

          for (const place of await this.netPlaces(manager, billingId, line.productId)) {
            await this.ledger.post(manager, {
              productId: line.productId,
              warehouseId: place.warehouseId,
              locationId: place.locationId,
              batchId: place.batchId,
              type: EInventoryMovementType.SALE_RETURN,
              // A sale comes back in; a credit note's goods go back out.
              direction: direction === "out" ? "in" : "out",
              reversal: direction === "in",
              // Taking a credit note's goods back out must not strand the
              // billing if they have since been sold on.
              allowNegative:
                settings.negativeStockPolicy === ENegativeStockPolicy.WARN,
              quantity: place.quantity,
              unitCost: line.unitCost ?? undefined,
              documentType: DOCUMENT_TYPE,
              documentNo: billing.invoiceRef,
              referenceId: billing.id,
              notes: reason,
            });
          }
        }

        for (const line of lines) {
          line.stockReturnedAt = returnedAt;
          await manager.save(line);
        }
        // The units a sale named are in stock again with its goods.
        if (direction === "out") await this.serials.unsell(manager, billingId);
      });
    this.logger.log(`Billing ${billingId}: stock returned (${reason})`);
  }

  /**
   * A deleted billing was restored: its lines move stock again, as on the day
   * it was created — at today's stock and today's cost.
   */
  async reissue(billingId: string): Promise<string[]> {
    const billing = await this.entityService
      .getRepository(BillingEntity)
      .findOne({ where: { id: billingId } });
    const direction = billing ? directionOf(billing.type) : null;
    if (!billing || !direction) return [];

    const lines = await this.entityService
      .getRepository(BillingLineItemEntity)
      .find({
        where: {
          billingId,
          warehouseId: Not(IsNull()),
          stockReturnedAt: Not(IsNull()),
        },
        order: { createdAt: "ASC" },
      });
    if (lines.length === 0) return [];

    const prepared = await this.prepare(
      billing.type,
      lines.map((line) => ({
        description: line.description,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        isTaxable: line.isTaxable,
        productId: line.productId,
        warehouseId: line.warehouseId,
      })),
      { skipSerials: true },
    );
    await this.post(billing, lines, prepared);
    return prepared.warnings;
  }

  /** Moves one line and records where it went and what it cost. */
  private async moveLine(
    manager: EntityManager,
    billing: Pick<BillingEntity, "id" | "invoiceRef" | "issueDate">,
    line: BillingLineItemEntity,
    warehouseId: string,
    options: { direction: "in" | "out"; allowNegative: boolean },
  ): Promise<void> {
    if (!line.productId) return;
    const document = {
      documentType: DOCUMENT_TYPE,
      documentNo: billing.invoiceRef,
      referenceId: billing.id,
    };

    let unitCost: number;
    if (options.direction === "out") {
      ({ unitCost } = await this.ledger.issue(manager, {
        ...document,
        productId: line.productId,
        warehouseId,
        type: EInventoryMovementType.SALE_OUT,
        quantity: line.quantity,
        allowNegative: options.allowNegative,
      }));
    } else {
      // Returned goods come back at what the product costs now: the invoice
      // they were sold on is not named, so its cost is not known.
      const product = await this.products.get(line.productId);
      ({ unitCost } = await this.ledger.post(manager, {
        ...document,
        productId: line.productId,
        warehouseId,
        type: EInventoryMovementType.SALE_RETURN,
        direction: "in",
        quantity: line.quantity,
        unitCost: Number(product.averageCost) || Number(product.costPrice),
      }));
    }

    line.warehouseId = warehouseId;
    line.unitCost = unitCost;
    line.costAmount = stockValue(line.quantity, unitCost).toNumber();
    line.stockReturnedAt = null;
    await manager.save(line);
  }

  /**
   * Where a billing's stock of one product currently stands, net of anything
   * already put back: the quantity still out (or, for a credit note, still in)
   * at each warehouse, rack and batch.
   */
  private async netPlaces(
    manager: EntityManager,
    billingId: string,
    productId: string,
  ): Promise<
    {
      warehouseId: string;
      locationId: string | null;
      batchId: string | null;
      quantity: number;
    }[]
  > {
    const rows = await manager.getRepository(InventoryMovementEntity).find({
      where: { referenceId: billingId, documentType: DOCUMENT_TYPE, productId },
    });

    const net = new Map<string, { row: InventoryMovementEntity; quantity: number }>();
    for (const row of rows) {
      if (!row.warehouseId) continue;
      const key = `${row.warehouseId}:${row.locationId ?? ""}:${row.batchId ?? ""}`;
      const entry = net.get(key) ?? { row, quantity: 0 };
      entry.quantity = roundQty(
        dec(entry.quantity).plus(row.qtyOut).minus(row.qtyIn),
      ).toNumber();
      net.set(key, entry);
    }

    return [...net.values()]
      .filter((entry) => entry.quantity !== 0)
      .map((entry) => ({
        warehouseId: entry.row.warehouseId as string,
        locationId: entry.row.locationId,
        batchId: entry.row.batchId,
        // Out minus in is positive for a sale and negative for a credit note.
        quantity: Math.abs(entry.quantity),
      }));
  }
}
