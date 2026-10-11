import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import {
  EPermissionExtraAction,
  EResource,
  EStockAdjustmentReason,
  EStockCountStatus,
  filtersFromListSchema,
  stockCountListQuerySchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type IStockCount,
  type TAddStockCountItemData,
  type TCancelStockCountData,
  type TCreateStockCountData,
  type TCreateStockCountResponse,
  type TPostStockCountResponse,
  type TStockCountListQuery,
  type TUpdateStockCountData,
} from "@payback-billing/contracts";
import { IsNull, Not, type EntityManager } from "typeorm";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import { RequestContext } from "../../common/context";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { countWhere, type EntityQueryConfig } from "../../common/query";
import { StockBalanceEntity, roundQty } from "../inventory-movements";
import { InventorySettingsService } from "../inventory-settings";
import { NUMBER_SERIES, NumberSeriesService } from "../number-series";
import { ProductsService } from "../products";
import { StockAdjustmentsService } from "../stock-adjustments";
import { WarehousesService } from "../warehouses";
import { StockCountEntity, StockCountItemEntity } from "./entities";
import { countDifferences } from "./lib/count-differences";

export const STOCK_COUNT_QUERY: EntityQueryConfig = {
  alias: "stockCount",
  searchable: ["documentNo", "notes"],
  sortable: ["createdAt", "updatedAt", "countDate", "documentNo"],
  defaultSort: { field: "countDate", order: "DESC" },
  filters: filtersFromListSchema(stockCountListQuerySchema),
};

@Injectable()
export class StockCountsService implements OnModuleInit {
  private readonly logger = new Logger(StockCountsService.name);
  private readonly entity: IBoundEntityService<StockCountEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly inventorySettings: InventorySettingsService,
    private readonly warehouses: WarehousesService,
    private readonly products: ProductsService,
    private readonly adjustments: StockAdjustmentsService,
    private readonly numbers: NumberSeriesService,
  ) {
    this.entity = this.entityService.bind(StockCountEntity, STOCK_COUNT_QUERY);
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.STOCK_COUNTS, {
      extraActions: [
        EPermissionExtraAction.POST,
        EPermissionExtraAction.CANCEL,
      ],
    });
    ActivityLogRegistry.register({
      module: "stock-counts",
      endpoints: ["/api/stock-counts"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  list(query: TStockCountListQuery): Promise<IPaginatedResponse<IStockCount>> {
    return this.entity.list(
      { ...query, _relations: query._relations ?? ["warehouse"] },
      { access: [] },
    ) as Promise<IPaginatedResponse<IStockCount>>;
  }

  /** The list page's figures, over the counts its filters match. */
  stats(query: TStockCountListQuery) {
    const status = (value: EStockCountStatus) =>
      countWhere(`"stockCount"."status" = '${value}'`);
    return this.entity.stats(
      query,
      {
        draft: status(EStockCountStatus.DRAFT),
        posted: status(EStockCountStatus.POSTED),
        cancelled: status(EStockCountStatus.CANCELLED),
      },
      { access: [] },
    );
  }

  get(id: string): Promise<IStockCount> {
    return this.entity.require(id, {
      access: [],
      _relations: [
        "warehouse",
        "items",
        "items.product",
        "items.location",
        "items.batch",
      ],
    }) as Promise<IStockCount>;
  }

  /**
   * Starts a count: a line for every place in the warehouse the system holds
   * stock of, with what it holds there now and nothing counted yet.
   */
  async create(input: TCreateStockCountData): Promise<TCreateStockCountResponse> {
    await this.inventorySettings.requireEnabled();
    const warehouse = await this.warehouses.resolve(input.warehouseId);

    // Two open counts of one warehouse would both correct the same shelves.
    const open = await this.entity.get(
      { warehouseId: warehouse.id, status: EStockCountStatus.DRAFT },
      { access: [] },
    );
    if (open) {
      throw new BadRequestException(
        `Count ${open.documentNo} of this warehouse is still open — post or cancel it first`,
      );
    }

    const row = await this.entityService
      .getManager(StockCountEntity)
      .transaction(async (manager) => {
        const created = await this.entity.create(
          {
            documentNo: await this.numbers.next(
              NUMBER_SERIES.STOCK_COUNT,
              manager,
            ),
            countDate: input.countDate ?? new Date(),
            warehouseId: warehouse.id,
            status: EStockCountStatus.DRAFT,
            notes: input.notes ?? null,
            stockAdjustmentId: null,
          },
          undefined,
          manager,
        );

        // The warehouse is this business's own, so its balances are too.
        const balances = await manager.getRepository(StockBalanceEntity).find({
          where: { warehouseId: warehouse.id, quantity: Not(0) },
          order: { productId: "ASC" },
        });
        for (const balance of balances) {
          await this.entityService.create(
            StockCountItemEntity,
            {
              stockCountId: created.id,
              productId: balance.productId,
              locationId: balance.locationId,
              batchId: balance.batchId,
              systemQty: balance.quantity,
              countedQty: null,
            },
            undefined,
            manager,
          );
        }
        return created;
      });

    this.logger.log(`Stock count started: ${row.id}`);
    return { message: "Stock count started", id: row.id };
  }

  /** Records what was counted. A line left out keeps what it had. */
  async update(
    id: string,
    input: TUpdateStockCountData,
  ): Promise<TCreateStockCountResponse> {
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "edited");

    await this.entityService
      .getManager(StockCountEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "edited");

        if (input.items?.length) {
          const items = await this.itemsOf(id, manager);
          const itemOf = new Map(items.map((item) => [item.id, item]));
          for (const counted of input.items) {
            const item = itemOf.get(counted.id);
            if (!item) {
              throw new BadRequestException(
                "One or more lines do not belong to this count",
              );
            }
            item.countedQty =
              counted.countedQty === null
                ? null
                : roundQty(counted.countedQty).toNumber();
            await manager.save(item);
          }
        }
        if (input.notes !== undefined) row.notes = input.notes ?? null;
        this.stampUpdate(row);
        await manager.save(row);
      });

    return { message: "Stock count saved", id };
  }

  /** A product found on the shelf that the system held none of here. */
  async addItem(
    id: string,
    input: TAddStockCountItemData,
  ): Promise<IMessageResponse> {
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "edited");
    const product = await this.products.get(input.productId);
    if (!product.trackInventory) {
      throw new BadRequestException(
        `"${product.name}" is not a stock item — there is nothing to count`,
      );
    }
    const countedQty = roundQty(input.countedQty).toNumber();

    await this.entityService
      .getManager(StockCountEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "edited");

        const repository = manager.getRepository(StockCountItemEntity);
        const unplaced = await repository.findOne({
          where: {
            stockCountId: id,
            productId: product.id,
            locationId: IsNull(),
            batchId: IsNull(),
          },
        });
        if (unplaced) {
          unplaced.countedQty = countedQty;
          await manager.save(unplaced);
          return;
        }
        await this.entityService.create(
          StockCountItemEntity,
          {
            stockCountId: id,
            productId: product.id,
            locationId: null,
            batchId: null,
            systemQty: 0,
            countedQty,
          },
          undefined,
          manager,
        );
      });

    return { message: `"${product.name}" added to the count` };
  }

  /**
   * Closes the count. Where the shelf and the system disagree it raises a
   * stock adjustment for the differences and posts it — or, above the
   * approval limit, leaves that adjustment waiting for approval.
   */
  async post(id: string): Promise<TPostStockCountResponse> {
    await this.inventorySettings.requireEnabled();
    await this.entity.require(id, { access: [] });

    const result = await this.entityService
      .getManager(StockCountEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "posted");

        const items = await this.itemsOf(id, manager);
        if (!items.some((item) => item.countedQty !== null)) {
          throw new BadRequestException(
            "Nothing has been counted yet — enter at least one counted quantity",
          );
        }

        const differences = countDifferences(items);
        let awaitingApproval = false;
        if (differences.length > 0) {
          const adjustment = await this.adjustments.createWithin(manager, {
            adjustmentDate: row.countDate,
            warehouseId: row.warehouseId,
            reason: EStockAdjustmentReason.COUNT_DIFFERENCE,
            notes: `Differences found by stock count ${row.documentNo}`,
            stockCountId: row.id,
            lines: differences.map((line) => ({ ...line, unitCost: null })),
          });
          awaitingApproval = await this.adjustments.postWithin(
            manager,
            adjustment,
          );
          row.stockAdjustmentId = adjustment.id;
        }

        row.status = EStockCountStatus.POSTED;
        row.postedAt = new Date();
        row.postedByUserId = RequestContext.get("userId") ?? null;
        this.stampUpdate(row);
        await manager.save(row);
        return { stockAdjustmentId: row.stockAdjustmentId, awaitingApproval };
      });

    this.logger.log(`Stock count posted: ${id}`);
    return {
      message: !result.stockAdjustmentId
        ? "Stock count posted — everything matched"
        : result.awaitingApproval
          ? "Stock count posted — its adjustment is waiting for approval"
          : "Stock count posted and stock corrected",
      ...result,
    };
  }

  /**
   * Abandons an open count. A posted count is not cancelled here: what it
   * changed is its adjustment, and cancelling that reverses the stock.
   */
  async cancel(id: string, input: TCancelStockCountData): Promise<IMessageResponse> {
    await this.entity.require(id, { access: [] });

    await this.entityService
      .getManager(StockCountEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        if (row.status !== EStockCountStatus.DRAFT) {
          throw new BadRequestException(
            "Only an open count can be cancelled — to undo a posted count, cancel the stock adjustment it raised",
          );
        }
        row.status = EStockCountStatus.CANCELLED;
        row.cancelledAt = new Date();
        row.cancelledByUserId = RequestContext.get("userId") ?? null;
        row.cancelReason = input.reason;
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Stock count cancelled: ${id}`);
    return { message: "Stock count cancelled" };
  }

  async remove(id: string): Promise<IMessageResponse> {
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "deleted");
    await this.entity.softDelete(id, undefined, { access: [] });
    return { message: "Stock count deleted successfully" };
  }

  // ── Internals ───────────────────────────────────────────────────────────

  private assertDraft(row: StockCountEntity, verb: string): void {
    if (row.status !== EStockCountStatus.DRAFT) {
      throw new BadRequestException(
        `Only an open stock count can be ${verb} — this one is ${row.status.toLowerCase()}`,
      );
    }
  }

  /** The count row, held until the transaction ends. */
  private lock(id: string, manager: EntityManager): Promise<StockCountEntity> {
    return manager.getRepository(StockCountEntity).findOneOrFail({
      where: { id },
      lock: { mode: "pessimistic_write" },
    });
  }

  private itemsOf(
    stockCountId: string,
    manager: EntityManager,
  ): Promise<StockCountItemEntity[]> {
    return manager.getRepository(StockCountItemEntity).find({
      where: { stockCountId },
      order: { createdAt: "ASC" },
    });
  }

  private stampUpdate(row: StockCountEntity): void {
    const userId = RequestContext.get("userId");
    if (userId) row.updatedByUserId = userId;
  }
}
