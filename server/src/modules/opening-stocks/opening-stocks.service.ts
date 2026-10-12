import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import {
  EInventoryMovementType,
  EOpeningStockStatus,
  EPermissionExtraAction,
  EProductTrackingType,
  EResource,
  filtersFromListSchema,
  openingStockListQuerySchema,
  type IMessageResponse,
  type IOpeningStock,
  type IPaginatedResponse,
  type TCancelOpeningStockData,
  type TCreateOpeningStockData,
  type TCreateOpeningStockResponse,
  type TOpeningStockItemInput,
  type TOpeningStockListQuery,
  type TUpdateOpeningStockData,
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
import {
  BatchEntity,
  StockLedgerService,
  dec,
  roundCost,
  roundMoney,
  roundQty,
  stockValue,
} from "../inventory-movements";
import { InventorySettingsService } from "../inventory-settings";
import { NUMBER_SERIES, NumberSeriesService } from "../number-series";
import {
  ProductsService,
  toBaseQuantity,
  toBaseUnitCost,
  unitFactor,
} from "../products";
import { WarehousesService, type WarehouseEntity } from "../warehouses";
import { OpeningStockEntity, OpeningStockItemEntity } from "./entities";

export const OPENING_STOCK_QUERY: EntityQueryConfig = {
  alias: "openingStock",
  searchable: ["documentNo", "notes"],
  sortable: ["createdAt", "updatedAt", "documentDate", "documentNo", "totalValue"],
  defaultSort: { field: "documentDate", order: "DESC" },
  filters: filtersFromListSchema(openingStockListQuerySchema),
};

/** The ledger's name for this kind of document. */
const DOCUMENT_TYPE = NUMBER_SERIES.OPENING_STOCK.documentType;

/** A line as it is stored — worked out from what was typed in. */
type TLine = Pick<
  OpeningStockItemEntity,
  | "productId"
  | "locationId"
  | "unit"
  | "unitFactor"
  | "quantity"
  | "unitCost"
  | "baseQuantity"
  | "lineValue"
  | "batchNo"
  | "mfgDate"
  | "expiryDate"
>;

/** A `date` column takes the day, not the moment. */
const toDateOnly = (value: Date | null | undefined): string | null =>
  value ? value.toISOString().slice(0, 10) : null;

@Injectable()
export class OpeningStocksService implements OnModuleInit {
  private readonly logger = new Logger(OpeningStocksService.name);
  private readonly entity: IBoundEntityService<OpeningStockEntity>;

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
      OpeningStockEntity,
      OPENING_STOCK_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.OPENING_STOCKS, {
      extraActions: [
        EPermissionExtraAction.POST,
        EPermissionExtraAction.CANCEL,
      ],
    });
    ActivityLogRegistry.register({
      module: "opening-stocks",
      endpoints: ["/api/opening-stocks"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  list(
    query: TOpeningStockListQuery,
  ): Promise<IPaginatedResponse<IOpeningStock>> {
    return this.entity.list(
      { ...query, _relations: query._relations ?? ["warehouse"] },
      { access: [] },
    );
  }

  /** The list page's figures, over the documents its filters match. */
  stats(query: TOpeningStockListQuery) {
    const status = (value: EOpeningStockStatus) =>
      countWhere(`"openingStock"."status" = '${value}'`);
    return this.entity.stats(
      query,
      {
        draft: status(EOpeningStockStatus.DRAFT),
        posted: status(EOpeningStockStatus.POSTED),
        cancelled: status(EOpeningStockStatus.CANCELLED),
      },
      { access: [] },
    );
  }

  get(id: string): Promise<IOpeningStock> {
    return this.entity.require(id, {
      access: [],
      _relations: ["warehouse", "items", "items.product"],
    }) as Promise<IOpeningStock>;
  }

  /** Saved as a draft — nothing moves until `post`. */
  async create(
    input: TCreateOpeningStockData,
  ): Promise<TCreateOpeningStockResponse> {
    await this.inventorySettings.requireEnabled();
    const warehouse = await this.warehouses.resolve();
    const lines = await this.buildLines(input.items, warehouse);

    const row = await this.entityService
      .getManager(OpeningStockEntity)
      .transaction(async (manager) => {
        const created = await this.entity.create(
          {
            documentNo: await this.numbers.next(
              NUMBER_SERIES.OPENING_STOCK,
              manager,
            ),
            documentDate: input.documentDate ?? new Date(),
            warehouseId: warehouse.id,
            status: EOpeningStockStatus.DRAFT,
            totalValue: this.totalOf(lines),
            notes: input.notes ?? null,
          },
          undefined,
          manager,
        );
        await this.saveLines(created.id, lines, manager);
        return created;
      });

    this.logger.log(`Opening stock created: ${row.id}`);
    return { message: "Opening stock saved as a draft", id: row.id };
  }

  /** A draft only — a posted document is changed by cancelling it. */
  async update(
    id: string,
    input: TUpdateOpeningStockData,
  ): Promise<TCreateOpeningStockResponse> {
    await this.inventorySettings.requireEnabled();
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "edited");

    const warehouse = await this.warehouses.resolve();
    const lines = input.items
      ? await this.buildLines(input.items, warehouse)
      : undefined;

    await this.entityService
      .getManager(OpeningStockEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "edited");

        row.warehouseId = warehouse.id;
        if (input.documentDate !== undefined) {
          row.documentDate = input.documentDate;
        }
        if (input.notes !== undefined) row.notes = input.notes ?? null;
        if (lines) {
          await manager
            .getRepository(OpeningStockItemEntity)
            .delete({ openingStockId: id });
          await this.saveLines(id, lines, manager);
          row.totalValue = this.totalOf(lines);
        }
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Opening stock updated: ${id}`);
    return { message: "Opening stock updated successfully", id };
  }

  /** Puts every line into stock and closes the document to editing. */
  async post(id: string): Promise<IMessageResponse> {
    await this.inventorySettings.requireEnabled();
    await this.entity.require(id, { access: [] });

    await this.entityService
      .getManager(OpeningStockEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "posted");

        const items = await this.itemsOf(id, manager);
        if (items.length === 0) {
          throw new BadRequestException("Add at least one item before posting");
        }

        for (const item of items) {
          const batchId = await this.resolveBatch(item, manager);
          await this.ledger.post(manager, {
            productId: item.productId,
            warehouseId: row.warehouseId,
            locationId: item.locationId,
            batchId,
            type: EInventoryMovementType.OPENING_STOCK,
            direction: "in",
            quantity: item.baseQuantity,
            unitCost: toBaseUnitCost(item.unitCost, item.unitFactor),
            documentType: DOCUMENT_TYPE,
            documentNo: row.documentNo,
            referenceId: row.id,
            occurredAt: row.documentDate,
          });
          if (batchId !== item.batchId) {
            item.batchId = batchId;
            await manager.save(item);
          }
        }

        row.status = EOpeningStockStatus.POSTED;
        row.postedAt = new Date();
        row.postedByUserId = RequestContext.get("userId") ?? null;
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Opening stock posted: ${id}`);
    return { message: "Opening stock posted successfully" };
  }

  /**
   * Reverses a posted document: each line leaves stock again, at the cost it
   * came in at, as new ledger rows. The document and its original rows stay.
   */
  async cancel(
    id: string,
    input: TCancelOpeningStockData,
  ): Promise<IMessageResponse> {
    await this.entity.require(id, { access: [] });

    await this.entityService
      .getManager(OpeningStockEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        if (row.status !== EOpeningStockStatus.POSTED) {
          throw new BadRequestException(
            "Only a posted opening stock can be cancelled",
          );
        }

        for (const item of await this.itemsOf(id, manager)) {
          await this.ledger.post(manager, {
            productId: item.productId,
            warehouseId: row.warehouseId,
            locationId: item.locationId,
            batchId: item.batchId,
            type: EInventoryMovementType.OPENING_STOCK,
            direction: "out",
            reversal: true,
            quantity: item.baseQuantity,
            unitCost: toBaseUnitCost(item.unitCost, item.unitFactor),
            documentType: DOCUMENT_TYPE,
            documentNo: row.documentNo,
            referenceId: row.id,
            notes: `Cancelled: ${input.reason}`,
          });
        }

        row.status = EOpeningStockStatus.CANCELLED;
        row.cancelledAt = new Date();
        row.cancelledByUserId = RequestContext.get("userId") ?? null;
        row.cancelReason = input.reason;
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Opening stock cancelled: ${id}`);
    return { message: "Opening stock cancelled and its stock reversed" };
  }

  /** Drafts only — a posted or cancelled document is part of the record. */
  async remove(id: string): Promise<IMessageResponse> {
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "deleted");
    await this.entity.softDelete(id, undefined, { access: [] });
    return { message: "Opening stock deleted successfully" };
  }

  // ── Internals ───────────────────────────────────────────────────────────

  private assertDraft(row: OpeningStockEntity, verb: string): void {
    if (row.status !== EOpeningStockStatus.DRAFT) {
      throw new BadRequestException(
        `Only a draft opening stock can be ${verb} — this one is ${row.status.toLowerCase()}`,
      );
    }
  }

  /** The document row, held until the transaction ends. */
  private async lock(
    id: string,
    manager: EntityManager,
  ): Promise<OpeningStockEntity> {
    return manager.getRepository(OpeningStockEntity).findOneOrFail({
      where: { id },
      lock: { mode: "pessimistic_write" },
    });
  }

  private itemsOf(
    openingStockId: string,
    manager: EntityManager,
  ): Promise<OpeningStockItemEntity[]> {
    return manager.getRepository(OpeningStockItemEntity).find({
      where: { openingStockId },
      order: { createdAt: "ASC" },
    });
  }

  private stampUpdate(row: OpeningStockEntity): void {
    const userId = RequestContext.get("userId");
    if (userId) row.updatedByUserId = userId;
  }

  private totalOf(lines: TLine[]): number {
    return roundMoney(
      lines.reduce((sum, line) => sum.plus(line.lineValue), dec(0)),
    ).toNumber();
  }

  private async saveLines(
    openingStockId: string,
    lines: TLine[],
    manager: EntityManager,
  ): Promise<void> {
    for (const line of lines) {
      await this.entityService.create(
        OpeningStockItemEntity,
        { ...line, openingStockId, batchId: null },
        undefined,
        manager,
      );
    }
  }

  private async buildLines(
    items: TOpeningStockItemInput[],
    warehouse: WarehouseEntity,
  ): Promise<TLine[]> {
    const lines: TLine[] = [];
    for (const item of items) {
      lines.push(await this.buildLine(item));
    }
    return lines;
  }

  /** Checks one line against its product and works out what it puts in stock. */
  private async buildLine(
    item: TOpeningStockItemInput,
  ): Promise<TLine> {
    const product = await this.products.get(item.productId);
    if (!product.isActive) {
      throw new BadRequestException(`"${product.name}" is not active`);
    }
    if (!product.trackInventory) {
      throw new BadRequestException(
        `"${product.name}" is not a stock item — inventory is not tracked for it`,
      );
    }
    const batchTracked = product.trackingType === EProductTrackingType.BATCH;
    if (batchTracked && !item.batchNo?.trim()) {
      throw new BadRequestException(
        `"${product.name}" is tracked by batch — give its batch number`,
      );
    }

    const factor = unitFactor(product, item.unit);
    const baseQuantity = toBaseQuantity(item.quantity, factor);
    if (baseQuantity.lte(0)) {
      throw new BadRequestException(
        `The quantity of "${product.name}" is too small to count`,
      );
    }

    return {
      productId: product.id,
      locationId: null,
      unit: factor.eq(1) ? null : (item.unit?.trim() ?? null),
      unitFactor: factor.toNumber(),
      quantity: roundQty(item.quantity).toNumber(),
      unitCost: roundCost(item.unitCost).toNumber(),
      baseQuantity: baseQuantity.toNumber(),
      lineValue: stockValue(item.quantity, item.unitCost).toNumber(),
      batchNo: batchTracked ? (item.batchNo?.trim() ?? null) : null,
      mfgDate: batchTracked ? toDateOnly(item.mfgDate) : null,
      expiryDate: batchTracked ? toDateOnly(item.expiryDate) : null,
    };
  }

  /** The batch a line goes into, created the first time its number is seen. */
  private async resolveBatch(
    item: OpeningStockItemEntity,
    manager: EntityManager,
  ): Promise<string | null> {
    if (!item.batchNo) return null;

    const repo = manager.getRepository(BatchEntity);
    const existing = await repo.findOne({
      where: { productId: item.productId, batchNo: item.batchNo },
    });
    if (existing) return existing.id;

    const created = await this.entityService.create(
      BatchEntity,
      {
        productId: item.productId,
        batchNo: item.batchNo,
        mfgDate: item.mfgDate,
        expiryDate: item.expiryDate,
      },
      undefined,
      manager,
    );
    return created.id;
  }
}
