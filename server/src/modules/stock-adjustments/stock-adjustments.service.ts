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
  EStockAdjustmentReason,
  EStockAdjustmentStatus,
  filtersFromListSchema,
  stockAdjustmentListQuerySchema,
  type IInventorySettings,
  type IMessageResponse,
  type IPaginatedResponse,
  type IStockAdjustment,
  type TCancelStockAdjustmentData,
  type TCreateStockAdjustmentData,
  type TCreateStockAdjustmentResponse,
  type TPostStockAdjustmentResponse,
  type TStockAdjustmentItemInput,
  type TStockAdjustmentListQuery,
  type TUpdateStockAdjustmentData,
} from "@payback-billing/contracts";
import { In, type EntityManager } from "typeorm";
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
} from "../inventory-movements";
import { InventorySettingsService } from "../inventory-settings";
import { NUMBER_SERIES, NumberSeriesService } from "../number-series";
import { ProductEntity, ProductsService } from "../products";
import { WarehousesService } from "../warehouses";
import { StockAdjustmentEntity, StockAdjustmentItemEntity } from "./entities";

export const STOCK_ADJUSTMENT_QUERY: EntityQueryConfig = {
  alias: "stockAdjustment",
  searchable: ["documentNo", "notes"],
  sortable: ["createdAt", "updatedAt", "adjustmentDate", "documentNo"],
  defaultSort: { field: "adjustmentDate", order: "DESC" },
  filters: filtersFromListSchema(stockAdjustmentListQuerySchema),
};

/** The ledger's name for this kind of document. */
const DOCUMENT_TYPE = NUMBER_SERIES.STOCK_ADJUSTMENT.documentType;

/** A line as it is stored before posting. */
export type TStockAdjustmentLine = Pick<
  StockAdjustmentItemEntity,
  "productId" | "locationId" | "batchId" | "quantityChange" | "unitCost"
>;

/**
 * An adjustment as a reader without `products:view_cost` gets it: what
 * changed and why, but not what it was worth. A draft keeps the cost its
 * author typed — that is their own input, and the edit form sends it back.
 */
function withoutCost(row: IStockAdjustment): IStockAdjustment {
  const posted = row.status !== EStockAdjustmentStatus.DRAFT;
  return {
    ...row,
    totalValue: null,
    items: row.items?.map((item) => ({
      ...item,
      value: null,
      unitCost: posted ? null : item.unitCost,
    })),
  };
}

@Injectable()
export class StockAdjustmentsService implements OnModuleInit {
  private readonly logger = new Logger(StockAdjustmentsService.name);
  private readonly entity: IBoundEntityService<StockAdjustmentEntity>;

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
      StockAdjustmentEntity,
      STOCK_ADJUSTMENT_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.STOCK_ADJUSTMENTS, {
      extraActions: [
        EPermissionExtraAction.POST,
        EPermissionExtraAction.APPROVE,
        EPermissionExtraAction.CANCEL,
      ],
    });
    ActivityLogRegistry.register({
      module: "stock-adjustments",
      endpoints: ["/api/stock-adjustments"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  async list(
    query: TStockAdjustmentListQuery,
  ): Promise<IPaginatedResponse<IStockAdjustment>> {
    const page = (await this.entity.list(
      { ...query, _relations: query._relations ?? ["warehouse"] },
      { access: [] },
    )) as IPaginatedResponse<IStockAdjustment>;
    if (await this.inventorySettings.canViewCost()) return page;
    return { ...page, data: page.data.map(withoutCost) };
  }

  /** The list page's figures, over the adjustments its filters match. */
  stats(query: TStockAdjustmentListQuery) {
    const status = (value: EStockAdjustmentStatus) =>
      countWhere(`"stockAdjustment"."status" = '${value}'`);
    return this.entity.stats(
      query,
      {
        draft: status(EStockAdjustmentStatus.DRAFT),
        pendingApproval: status(EStockAdjustmentStatus.PENDING_APPROVAL),
        posted: status(EStockAdjustmentStatus.POSTED),
      },
      { access: [] },
    );
  }

  async get(id: string): Promise<IStockAdjustment> {
    const row = (await this.entity.require(id, {
      access: [],
      _relations: ["warehouse", "items", "items.product"],
    })) as IStockAdjustment;
    return (await this.inventorySettings.canViewCost()) ? row : withoutCost(row);
  }

  /** Saved as a draft — nothing changes until it is posted. */
  async create(
    input: TCreateStockAdjustmentData,
  ): Promise<TCreateStockAdjustmentResponse> {
    const settings = await this.inventorySettings.requireEnabled();
    const warehouse = await this.warehouses.resolve(input.warehouseId);
    const lines = await this.buildLines(input.items, warehouse.id, settings);

    const row = await this.entityService
      .getManager(StockAdjustmentEntity)
      .transaction((manager) =>
        this.createWithin(manager, {
          adjustmentDate: input.adjustmentDate ?? new Date(),
          warehouseId: warehouse.id,
          reason: input.reason,
          notes: input.notes,
          stockCountId: null,
          lines,
        }),
      );

    this.logger.log(`Stock adjustment created: ${row.id}`);
    return { message: "Stock adjustment saved as a draft", id: row.id };
  }

  /** A draft only — a posted adjustment is changed by cancelling it. */
  async update(
    id: string,
    input: TUpdateStockAdjustmentData,
  ): Promise<TCreateStockAdjustmentResponse> {
    const settings = await this.inventorySettings.requireEnabled();
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "edited");

    const warehouse = await this.warehouses.resolve(
      input.warehouseId === undefined ? existing.warehouseId : input.warehouseId,
    );
    // Lines name racks of the warehouse, so moving it needs them again.
    if (warehouse.id !== existing.warehouseId && !input.items) {
      throw new BadRequestException(
        "Send the items again when changing the warehouse",
      );
    }
    const lines = input.items
      ? await this.buildLines(input.items, warehouse.id, settings)
      : undefined;

    await this.entityService
      .getManager(StockAdjustmentEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "edited");

        row.warehouseId = warehouse.id;
        if (input.adjustmentDate !== undefined) {
          row.adjustmentDate = input.adjustmentDate;
        }
        if (input.reason !== undefined) row.reason = input.reason;
        if (input.notes !== undefined) row.notes = input.notes;
        if (lines) {
          await manager
            .getRepository(StockAdjustmentItemEntity)
            .delete({ stockAdjustmentId: id });
          await this.saveLines(id, lines, manager);
        }
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Stock adjustment updated: ${id}`);
    return { message: "Stock adjustment updated successfully", id };
  }

  /**
   * Makes the correction. Where the business uses approvals and this one is
   * above the limit, someone without approval rights only sends it for
   * approval — stock does not change until it is approved.
   */
  async post(id: string): Promise<TPostStockAdjustmentResponse> {
    await this.inventorySettings.requireEnabled();
    await this.entity.require(id, { access: [] });

    const awaitingApproval = await this.entityService
      .getManager(StockAdjustmentEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "posted");
        return this.postWithin(manager, row);
      });

    this.logger.log(
      `Stock adjustment ${awaitingApproval ? "sent for approval" : "posted"}: ${id}`,
    );
    return {
      message: awaitingApproval
        ? "Stock adjustment sent for approval — stock changes once it is approved"
        : "Stock adjustment posted successfully",
      awaitingApproval,
    };
  }

  /** Signs off an adjustment that was waiting, and posts it. */
  async approve(id: string): Promise<IMessageResponse> {
    await this.inventorySettings.requireEnabled();
    await this.entity.require(id, { access: [] });

    await this.entityService
      .getManager(StockAdjustmentEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        if (row.status !== EStockAdjustmentStatus.PENDING_APPROVAL) {
          throw new BadRequestException(
            "Only an adjustment waiting for approval can be approved",
          );
        }
        const items = await this.itemsOf(id, manager);
        await this.inventorySettings.assertMayApprove(
          EResource.STOCK_ADJUSTMENTS,
          await this.estimateValue(manager, items),
        );
        row.approvedByUserId = RequestContext.get("userId") ?? null;
        await this.apply(manager, row, items);
      });

    this.logger.log(`Stock adjustment approved: ${id}`);
    return { message: "Stock adjustment approved and posted" };
  }

  /**
   * A posted adjustment is undone with reversing entries, at the cost it was
   * made at. One still waiting for approval is simply withdrawn.
   */
  async cancel(
    id: string,
    input: TCancelStockAdjustmentData,
  ): Promise<IMessageResponse> {
    await this.entity.require(id, { access: [] });

    await this.entityService
      .getManager(StockAdjustmentEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        if (
          row.status !== EStockAdjustmentStatus.POSTED &&
          row.status !== EStockAdjustmentStatus.PENDING_APPROVAL
        ) {
          throw new BadRequestException(
            "Only a posted or pending adjustment can be cancelled — delete a draft instead",
          );
        }

        if (row.status === EStockAdjustmentStatus.POSTED) {
          for (const item of await this.itemsOf(id, manager)) {
            const added = dec(item.quantityChange).gt(0);
            for (const place of item.places ?? []) {
              await this.ledger.post(manager, {
                productId: item.productId,
                warehouseId: row.warehouseId,
                locationId: place.locationId,
                batchId: place.batchId,
                type: EInventoryMovementType.ADJUSTMENT,
                // What was added leaves again; what was removed comes back.
                direction: added ? "out" : "in",
                ...(added ? { reversal: true } : {}),
                quantity: place.quantity,
                unitCost: item.unitCost ?? undefined,
                documentType: DOCUMENT_TYPE,
                documentNo: row.documentNo,
                referenceId: row.id,
                notes: `Cancelled: ${input.reason}`,
              });
            }
          }
        }

        row.status = EStockAdjustmentStatus.CANCELLED;
        row.cancelledAt = new Date();
        row.cancelledByUserId = RequestContext.get("userId") ?? null;
        row.cancelReason = input.reason;
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Stock adjustment cancelled: ${id}`);
    return { message: "Stock adjustment cancelled" };
  }

  /** Drafts only — a posted or cancelled adjustment is part of the record. */
  async remove(id: string): Promise<IMessageResponse> {
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "deleted");
    await this.entity.softDelete(id, undefined, { access: [] });
    return { message: "Stock adjustment deleted successfully" };
  }

  // ── For stock counts ────────────────────────────────────────────────────

  /** A draft adjustment written inside another document's transaction. */
  async createWithin(
    manager: EntityManager,
    input: Pick<
      StockAdjustmentEntity,
      "adjustmentDate" | "warehouseId" | "reason" | "notes" | "stockCountId"
    > & { lines: TStockAdjustmentLine[] },
  ): Promise<StockAdjustmentEntity> {
    const { lines, ...header } = input;
    const created = await this.entity.create(
      {
        ...header,
        documentNo: await this.numbers.next(
          NUMBER_SERIES.STOCK_ADJUSTMENT,
          manager,
        ),
        status: EStockAdjustmentStatus.DRAFT,
        totalValue: null,
      },
      undefined,
      manager,
    );
    await this.saveLines(created.id, lines, manager);
    return created;
  }

  /**
   * Posts a draft the caller holds locked — or, above the approval limit for
   * someone who may not approve, leaves it waiting. Returns whether it is
   * waiting.
   */
  async postWithin(
    manager: EntityManager,
    row: StockAdjustmentEntity,
  ): Promise<boolean> {
    const items = await this.itemsOf(row.id, manager);
    if (items.length === 0) {
      throw new BadRequestException("Add at least one item before posting");
    }

    const value = await this.estimateValue(manager, items);
    const mayApprove = await this.inventorySettings.mayApprove(
      EResource.STOCK_ADJUSTMENTS,
      value,
    );
    if (!mayApprove) {
      row.status = EStockAdjustmentStatus.PENDING_APPROVAL;
      this.stampUpdate(row);
      await manager.save(row);
      return true;
    }
    if (await this.inventorySettings.needsApproval(value)) {
      row.approvedByUserId = RequestContext.get("userId") ?? null;
    }
    await this.apply(manager, row, items);
    return false;
  }

  // ── Internals ───────────────────────────────────────────────────────────

  /**
   * What the adjustment is worth before it is posted: every line at the cost
   * it names, or the product's average. Losses and gains both count — the
   * approval limit is about how much stock is being touched.
   */
  private async estimateValue(
    manager: EntityManager,
    items: StockAdjustmentItemEntity[],
  ): Promise<number> {
    const products = await manager.getRepository(ProductEntity).find({
      where: { id: In([...new Set(items.map((item) => item.productId))]) },
    });
    const costOf = new Map(products.map((p) => [p.id, p.averageCost]));
    return roundMoney(
      items.reduce(
        (sum, item) =>
          sum.plus(
            dec(item.quantityChange)
              .abs()
              .times(item.unitCost ?? costOf.get(item.productId) ?? 0),
          ),
        dec(0),
      ),
    ).toNumber();
  }

  /** Writes the ledger rows and marks the adjustment posted. */
  private async apply(
    manager: EntityManager,
    row: StockAdjustmentEntity,
    items: StockAdjustmentItemEntity[],
  ): Promise<void> {
    let total = dec(0);
    for (const item of items) {
      const quantity = dec(item.quantityChange).abs();
      const document = {
        productId: item.productId,
        warehouseId: row.warehouseId,
        type: EInventoryMovementType.ADJUSTMENT,
        documentType: DOCUMENT_TYPE,
        documentNo: row.documentNo,
        referenceId: row.id,
        notes: row.notes,
        occurredAt: row.adjustmentDate,
      };
      // A count's lines are about one exact place, even the unnamed one.
      const pinned =
        row.stockCountId !== null ||
        item.locationId !== null ||
        item.batchId !== null;
      const place = {
        locationId: item.locationId,
        batchId: item.batchId,
        quantity: quantity.toNumber(),
      };

      if (dec(item.quantityChange).gt(0)) {
        const posted = await this.ledger.post(manager, {
          ...document,
          ...place,
          direction: "in",
          // Blank takes the product's average cost.
          unitCost: item.unitCost ?? undefined,
        });
        item.unitCost = posted.unitCost;
        item.value = posted.value;
        item.places = [place];
      } else if (pinned) {
        const posted = await this.ledger.post(manager, {
          ...document,
          ...place,
          direction: "out",
        });
        item.unitCost = posted.unitCost;
        item.value = -posted.value;
        item.places = [place];
      } else {
        const issued = await this.ledger.issue(manager, {
          ...document,
          quantity,
          // Writing off expiry takes expired batches; anything else, any stock.
          expiredStock:
            row.reason === EStockAdjustmentReason.EXPIRY ? "only" : "any",
        });
        item.unitCost = issued.unitCost;
        item.value = -issued.value;
        item.places = issued.places;
      }
      total = total.plus(item.value);
      await manager.save(item);
    }

    row.totalValue = roundMoney(total).toNumber();
    row.status = EStockAdjustmentStatus.POSTED;
    row.postedAt = new Date();
    row.postedByUserId = RequestContext.get("userId") ?? null;
    this.stampUpdate(row);
    await manager.save(row);
  }

  private assertDraft(row: StockAdjustmentEntity, verb: string): void {
    if (row.status !== EStockAdjustmentStatus.DRAFT) {
      throw new BadRequestException(
        `Only a draft stock adjustment can be ${verb} — this one is ${row.status.toLowerCase().replace("_", " ")}`,
      );
    }
  }

  /** The adjustment row, held until the transaction ends. */
  private lock(
    id: string,
    manager: EntityManager,
  ): Promise<StockAdjustmentEntity> {
    return manager.getRepository(StockAdjustmentEntity).findOneOrFail({
      where: { id },
      lock: { mode: "pessimistic_write" },
    });
  }

  private itemsOf(
    stockAdjustmentId: string,
    manager: EntityManager,
  ): Promise<StockAdjustmentItemEntity[]> {
    return manager.getRepository(StockAdjustmentItemEntity).find({
      where: { stockAdjustmentId },
      order: { createdAt: "ASC" },
    });
  }

  private stampUpdate(row: StockAdjustmentEntity): void {
    const userId = RequestContext.get("userId");
    if (userId) row.updatedByUserId = userId;
  }

  private async saveLines(
    stockAdjustmentId: string,
    lines: TStockAdjustmentLine[],
    manager: EntityManager,
  ): Promise<void> {
    for (const line of lines) {
      await this.entityService.create(
        StockAdjustmentItemEntity,
        { ...line, stockAdjustmentId, value: null, places: null },
        undefined,
        manager,
      );
    }
  }

  private async buildLines(
    items: TStockAdjustmentItemInput[],
    warehouseId: string,
    settings: IInventorySettings,
  ): Promise<TStockAdjustmentLine[]> {
    const lines: TStockAdjustmentLine[] = [];
    for (const item of items) {
      const product = await this.products.get(item.productId);
      if (!product.trackInventory) {
        throw new BadRequestException(
          `"${product.name}" is not a stock item — there is nothing to adjust`,
        );
      }
      const locationId =
        settings.binLocations && item.locationId
          ? (await this.warehouses.requireLocation(warehouseId, item.locationId))
              .id
          : null;
      if (item.batchId) {
        const batch = await this.entityService
          .getManager(BatchEntity)
          .getRepository(BatchEntity)
          .findOne({ where: { id: item.batchId, productId: product.id } });
        if (!batch) {
          throw new BadRequestException(
            `That batch is not one of "${product.name}"`,
          );
        }
      }
      const change = roundQty(item.quantityChange);
      lines.push({
        productId: product.id,
        locationId,
        batchId: item.batchId ?? null,
        quantityChange: change.toNumber(),
        // A cost only means something for stock coming in.
        unitCost:
          change.gt(0) && item.unitCost != null
            ? roundCost(item.unitCost).toNumber()
            : null,
      });
    }
    return lines;
  }
}
