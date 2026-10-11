import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import {
  EInventoryMovementType,
  EPermissionExtraAction,
  EResource,
  EStockTransferStatus,
  filtersFromListSchema,
  stockTransferListQuerySchema,
  type IInventorySettings,
  type IMessageResponse,
  type IPaginatedResponse,
  type IStockTransfer,
  type TCancelStockTransferData,
  type TCreateStockTransferData,
  type TCreateStockTransferResponse,
  type TDispatchStockTransferData,
  type TStockTransferItemInput,
  type TStockTransferListQuery,
  type TUpdateStockTransferData,
} from "@payback-billing/contracts";
import type { EntityManager } from "typeorm";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import { RequestContext } from "../../common/context";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { countWhere, type EntityQueryConfig } from "../../common/query";
import { StockLedgerService, roundQty } from "../inventory-movements";
import { InventorySettingsService } from "../inventory-settings";
import { NUMBER_SERIES, NumberSeriesService } from "../number-series";
import { ProductsService, toBaseQuantity, unitFactor } from "../products";
import { WarehousesService } from "../warehouses";
import { StockTransferEntity, StockTransferItemEntity } from "./entities";

export const STOCK_TRANSFER_QUERY: EntityQueryConfig = {
  alias: "stockTransfer",
  searchable: ["documentNo", "notes"],
  sortable: ["createdAt", "updatedAt", "transferDate", "documentNo"],
  defaultSort: { field: "transferDate", order: "DESC" },
  filters: filtersFromListSchema(stockTransferListQuerySchema),
};

/** The ledger's name for this kind of document. */
const DOCUMENT_TYPE = NUMBER_SERIES.STOCK_TRANSFER.documentType;

type TLine = Pick<
  StockTransferItemEntity,
  "productId" | "unit" | "unitFactor" | "quantity" | "toLocationId"
>;

@Injectable()
export class StockTransfersService implements OnModuleInit {
  private readonly logger = new Logger(StockTransfersService.name);
  private readonly entity: IBoundEntityService<StockTransferEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly inventorySettings: InventorySettingsService,
    private readonly warehouses: WarehousesService,
    private readonly products: ProductsService,
    private readonly numbers: NumberSeriesService,
    private readonly ledger: StockLedgerService,
  ) {
    this.entity = this.entityService.bind(
      StockTransferEntity,
      STOCK_TRANSFER_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.STOCK_TRANSFERS, {
      extraActions: [
        EPermissionExtraAction.POST,
        EPermissionExtraAction.RECEIVE,
        EPermissionExtraAction.CANCEL,
      ],
    });
    ActivityLogRegistry.register({
      module: "stock-transfers",
      endpoints: ["/api/stock-transfers"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  list(
    query: TStockTransferListQuery,
  ): Promise<IPaginatedResponse<IStockTransfer>> {
    return this.entity.list(
      {
        ...query,
        _relations: query._relations ?? ["fromWarehouse", "toWarehouse"],
      },
      { access: [] },
    ) as Promise<IPaginatedResponse<IStockTransfer>>;
  }

  /** The list page's figures, over the transfers its filters match. */
  stats(query: TStockTransferListQuery) {
    const status = (value: EStockTransferStatus) =>
      countWhere(`"stockTransfer"."status" = '${value}'`);
    return this.entity.stats(
      query,
      {
        draft: status(EStockTransferStatus.DRAFT),
        inTransit: status(EStockTransferStatus.IN_TRANSIT),
        received: status(EStockTransferStatus.RECEIVED),
      },
      { access: [] },
    );
  }

  get(id: string): Promise<IStockTransfer> {
    return this.entity.require(id, {
      access: [],
      _relations: ["fromWarehouse", "toWarehouse", "items", "items.product"],
    }) as Promise<IStockTransfer>;
  }

  /** Saved as a draft — nothing moves until it is dispatched. */
  async create(
    input: TCreateStockTransferData,
  ): Promise<TCreateStockTransferResponse> {
    const settings = await this.requireWarehouses();
    const { from, to } = await this.resolveWarehouses(
      input.fromWarehouseId,
      input.toWarehouseId,
    );
    const lines = await this.buildLines(input.items, to, settings);

    const row = await this.entityService
      .getManager(StockTransferEntity)
      .transaction(async (manager) => {
        const created = await this.entity.create(
          {
            documentNo: await this.numbers.next(
              NUMBER_SERIES.STOCK_TRANSFER,
              manager,
            ),
            transferDate: input.transferDate ?? new Date(),
            fromWarehouseId: from,
            toWarehouseId: to,
            status: EStockTransferStatus.DRAFT,
            notes: input.notes ?? null,
          },
          undefined,
          manager,
        );
        await this.saveLines(created.id, lines, manager);
        return created;
      });

    this.logger.log(`Stock transfer created: ${row.id}`);
    return { message: "Stock transfer saved as a draft", id: row.id };
  }

  /** A draft only — once goods have left, the transfer is cancelled instead. */
  async update(
    id: string,
    input: TUpdateStockTransferData,
  ): Promise<TCreateStockTransferResponse> {
    const settings = await this.requireWarehouses();
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "edited");

    const { from, to } = await this.resolveWarehouses(
      input.fromWarehouseId ?? existing.fromWarehouseId,
      input.toWarehouseId ?? existing.toWarehouseId,
    );
    // Lines name racks of the destination, so moving it needs them again.
    if (to !== existing.toWarehouseId && !input.items) {
      throw new BadRequestException(
        "Send the items again when changing the destination warehouse",
      );
    }
    const lines = input.items
      ? await this.buildLines(input.items, to, settings)
      : undefined;

    await this.entityService
      .getManager(StockTransferEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "edited");

        row.fromWarehouseId = from;
        row.toWarehouseId = to;
        if (input.transferDate !== undefined) {
          row.transferDate = input.transferDate;
        }
        if (input.notes !== undefined) row.notes = input.notes ?? null;
        if (lines) {
          await manager
            .getRepository(StockTransferItemEntity)
            .delete({ stockTransferId: id });
          await this.saveLines(id, lines, manager);
        }
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Stock transfer updated: ${id}`);
    return { message: "Stock transfer updated successfully", id };
  }

  /**
   * Takes the goods out of the source warehouse. Unless they are to stay in
   * transit, they go into the destination in the same step.
   */
  async dispatch(
    id: string,
    input: TDispatchStockTransferData,
  ): Promise<IMessageResponse> {
    await this.requireWarehouses();
    await this.entity.require(id, { access: [] });

    await this.entityService
      .getManager(StockTransferEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "dispatched");

        const items = await this.itemsOf(id, manager);
        if (items.length === 0) {
          throw new BadRequestException(
            "Add at least one item before dispatching",
          );
        }

        for (const item of items) {
          const issued = await this.ledger.issue(manager, {
            productId: item.productId,
            warehouseId: row.fromWarehouseId,
            type: EInventoryMovementType.TRANSFER_OUT,
            quantity: toBaseQuantity(item.quantity, item.unitFactor),
            // Moving stock is not selling it — an expired batch can be moved.
            expiredStock: "any",
            documentType: DOCUMENT_TYPE,
            documentNo: row.documentNo,
            referenceId: row.id,
            occurredAt: row.transferDate,
          });
          item.places = issued.places;
          item.unitCost = issued.unitCost;
          await manager.save(item);
        }

        row.status = EStockTransferStatus.IN_TRANSIT;
        row.dispatchedAt = new Date();
        row.dispatchedByUserId = RequestContext.get("userId") ?? null;
        if (!input.inTransit) await this.receiveInto(manager, row, items);
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Stock transfer dispatched: ${id}`);
    return {
      message: input.inTransit
        ? "Stock transfer dispatched — the goods are in transit"
        : "Stock transferred successfully",
    };
  }

  /** The goods in transit arrive at the destination. */
  async receive(id: string): Promise<IMessageResponse> {
    await this.entity.require(id, { access: [] });

    await this.entityService
      .getManager(StockTransferEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        if (row.status !== EStockTransferStatus.IN_TRANSIT) {
          throw new BadRequestException(
            "Only a transfer in transit can be received",
          );
        }
        await this.receiveInto(manager, row, await this.itemsOf(id, manager));
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Stock transfer received: ${id}`);
    return { message: "Stock transfer received successfully" };
  }

  /**
   * Undoes a transfer with reversing entries: received goods leave the
   * destination again, and everything goes back to the racks and batches it
   * was taken from, at the cost it left at.
   */
  async cancel(
    id: string,
    input: TCancelStockTransferData,
  ): Promise<IMessageResponse> {
    await this.entity.require(id, { access: [] });

    await this.entityService
      .getManager(StockTransferEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        if (
          row.status !== EStockTransferStatus.IN_TRANSIT &&
          row.status !== EStockTransferStatus.RECEIVED
        ) {
          throw new BadRequestException(
            "Only a dispatched or received transfer can be cancelled — delete a draft instead",
          );
        }
        const received = row.status === EStockTransferStatus.RECEIVED;
        const document = {
          documentType: DOCUMENT_TYPE,
          documentNo: row.documentNo,
          referenceId: row.id,
          notes: `Cancelled: ${input.reason}`,
        };

        for (const item of await this.itemsOf(id, manager)) {
          for (const place of item.places ?? []) {
            const unitCost = item.unitCost ?? 0;
            if (received) {
              await this.ledger.post(manager, {
                ...document,
                productId: item.productId,
                warehouseId: row.toWarehouseId,
                locationId: item.toLocationId,
                batchId: place.batchId,
                type: EInventoryMovementType.TRANSFER_IN,
                direction: "out",
                reversal: true,
                quantity: place.quantity,
                unitCost,
              });
            }
            await this.ledger.post(manager, {
              ...document,
              productId: item.productId,
              warehouseId: row.fromWarehouseId,
              locationId: place.locationId,
              batchId: place.batchId,
              type: EInventoryMovementType.TRANSFER_OUT,
              direction: "in",
              quantity: place.quantity,
              unitCost,
            });
          }
        }

        row.status = EStockTransferStatus.CANCELLED;
        row.cancelledAt = new Date();
        row.cancelledByUserId = RequestContext.get("userId") ?? null;
        row.cancelReason = input.reason;
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Stock transfer cancelled: ${id}`);
    return { message: "Stock transfer cancelled and its stock put back" };
  }

  /** Drafts only — a dispatched transfer is part of the record. */
  async remove(id: string): Promise<IMessageResponse> {
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "deleted");
    await this.entity.softDelete(id, undefined, { access: [] });
    return { message: "Stock transfer deleted successfully" };
  }

  // ── Internals ───────────────────────────────────────────────────────────

  /** Transfers need somewhere to transfer to. */
  private async requireWarehouses(): Promise<IInventorySettings> {
    const settings = await this.inventorySettings.requireEnabled();
    if (!settings.multiWarehouse) {
      throw new BadRequestException(
        "Stock transfers need more than one warehouse — turn on multiple warehouses in the inventory settings",
      );
    }
    return settings;
  }

  private async resolveWarehouses(
    fromWarehouseId: string,
    toWarehouseId: string,
  ): Promise<{ from: string; to: string }> {
    if (fromWarehouseId === toWarehouseId) {
      throw new BadRequestException(
        "Choose two different warehouses — stock cannot be transferred to where it already is",
      );
    }
    const from = await this.warehouses.resolve(fromWarehouseId);
    const to = await this.warehouses.resolve(toWarehouseId);
    return { from: from.id, to: to.id };
  }

  /** Puts every dispatched quantity into the destination, batch by batch. */
  private async receiveInto(
    manager: EntityManager,
    row: StockTransferEntity,
    items: StockTransferItemEntity[],
  ): Promise<void> {
    for (const item of items) {
      for (const place of item.places ?? []) {
        await this.ledger.post(manager, {
          productId: item.productId,
          warehouseId: row.toWarehouseId,
          locationId: item.toLocationId,
          batchId: place.batchId,
          type: EInventoryMovementType.TRANSFER_IN,
          direction: "in",
          quantity: place.quantity,
          unitCost: item.unitCost ?? 0,
          documentType: DOCUMENT_TYPE,
          documentNo: row.documentNo,
          referenceId: row.id,
        });
      }
    }
    row.status = EStockTransferStatus.RECEIVED;
    row.receivedAt = new Date();
    row.receivedByUserId = RequestContext.get("userId") ?? null;
  }

  private assertDraft(row: StockTransferEntity, verb: string): void {
    if (row.status !== EStockTransferStatus.DRAFT) {
      throw new BadRequestException(
        `Only a draft stock transfer can be ${verb} — this one is ${row.status.toLowerCase().replace("_", " ")}`,
      );
    }
  }

  /** The transfer row, held until the transaction ends. */
  private lock(id: string, manager: EntityManager): Promise<StockTransferEntity> {
    return manager.getRepository(StockTransferEntity).findOneOrFail({
      where: { id },
      lock: { mode: "pessimistic_write" },
    });
  }

  private itemsOf(
    stockTransferId: string,
    manager: EntityManager,
  ): Promise<StockTransferItemEntity[]> {
    return manager.getRepository(StockTransferItemEntity).find({
      where: { stockTransferId },
      order: { createdAt: "ASC" },
    });
  }

  private stampUpdate(row: StockTransferEntity): void {
    const userId = RequestContext.get("userId");
    if (userId) row.updatedByUserId = userId;
  }

  private async saveLines(
    stockTransferId: string,
    lines: TLine[],
    manager: EntityManager,
  ): Promise<void> {
    for (const line of lines) {
      await this.entityService.create(
        StockTransferItemEntity,
        { ...line, stockTransferId, unitCost: null, places: null },
        undefined,
        manager,
      );
    }
  }

  private async buildLines(
    items: TStockTransferItemInput[],
    toWarehouseId: string,
    settings: IInventorySettings,
  ): Promise<TLine[]> {
    const lines: TLine[] = [];
    for (const item of items) {
      const product = await this.products.get(item.productId);
      if (!product.trackInventory) {
        throw new BadRequestException(
          `"${product.name}" is not a stock item — there is nothing to transfer`,
        );
      }
      const factor = unitFactor(product, item.unit);
      // Racks only where the business uses them, and only the destination's.
      const toLocationId =
        settings.binLocations && item.toLocationId
          ? (await this.warehouses.requireLocation(toWarehouseId, item.toLocationId))
              .id
          : null;
      lines.push({
        productId: product.id,
        unit: factor.eq(1) ? null : (item.unit?.trim() ?? null),
        unitFactor: factor.toNumber(),
        quantity: roundQty(item.quantity).toNumber(),
        toLocationId,
      });
    }
    return lines;
  }
}
