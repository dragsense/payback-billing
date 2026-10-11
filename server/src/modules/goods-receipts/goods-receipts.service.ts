import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import {
  EGoodsReceiptStatus,
  EInventoryMovementType,
  EPermissionExtraAction,
  EResource,
  ESupplierStatus,
  filtersFromListSchema,
  goodsReceiptListQuerySchema,
  type IGoodsReceipt,
  type IInventorySettings,
  type IMessageResponse,
  type IPaginatedResponse,
  type IPendingGoodsReceiptItem,
  type TCancelGoodsReceiptData,
  type TCreateGoodsReceiptData,
  type TCreateGoodsReceiptResponse,
  type TGoodsReceiptItemInput,
  type TGoodsReceiptListQuery,
  type TUpdateGoodsReceiptData,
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
  StockLedgerService,
  dec,
  roundCost,
  roundQty,
} from "../inventory-movements";
import { InventorySettingsService } from "../inventory-settings";
import { NUMBER_SERIES, NumberSeriesService } from "../number-series";
import { StockIntakeService, toBaseQuantity, toBaseUnitCost } from "../products";
import { ProductSerialsService } from "../product-serials";
import { PurchaseOrdersService } from "../purchase-orders";
import { SuppliersService } from "../suppliers";
import { WarehousesService } from "../warehouses";
import { GoodsReceiptEntity, GoodsReceiptItemEntity } from "./entities";

export const GOODS_RECEIPT_QUERY: EntityQueryConfig = {
  alias: "goodsReceipt",
  searchable: ["documentNo", "supplierChallanNo", "notes"],
  sortable: ["createdAt", "updatedAt", "documentDate", "documentNo"],
  defaultSort: { field: "documentDate", order: "DESC" },
  filters: filtersFromListSchema(goodsReceiptListQuerySchema),
};

/** The ledger's name for this kind of document. */
const DOCUMENT_TYPE = NUMBER_SERIES.GOODS_RECEIPT.documentType;

/** A line as it is stored — worked out from what was typed in. */
type TLine = Pick<
  GoodsReceiptItemEntity,
  | "productId"
  | "purchaseOrderItemId"
  | "orderedQty"
  | "locationId"
  | "unit"
  | "unitFactor"
  | "receivedQty"
  | "acceptedQty"
  | "rejectedQty"
  | "rejectReason"
  | "unitCost"
  | "batchNo"
  | "mfgDate"
  | "expiryDate"
  | "serials"
>;

@Injectable()
export class GoodsReceiptsService implements OnModuleInit {
  private readonly logger = new Logger(GoodsReceiptsService.name);
  private readonly entity: IBoundEntityService<GoodsReceiptEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly inventorySettings: InventorySettingsService,
    private readonly warehouses: WarehousesService,
    private readonly suppliers: SuppliersService,
    private readonly intake: StockIntakeService,
    private readonly numbers: NumberSeriesService,
    private readonly ledger: StockLedgerService,
    private readonly serials: ProductSerialsService,
    private readonly purchaseOrders: PurchaseOrdersService,
  ) {
    this.entity = this.entityService.bind(
      GoodsReceiptEntity,
      GOODS_RECEIPT_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.GOODS_RECEIPTS, {
      extraActions: [
        EPermissionExtraAction.POST,
        EPermissionExtraAction.CANCEL,
      ],
    });
    ActivityLogRegistry.register({
      module: "goods-receipts",
      endpoints: ["/api/goods-receipts"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  list(
    query: TGoodsReceiptListQuery,
  ): Promise<IPaginatedResponse<IGoodsReceipt>> {
    return this.entity.list(
      { ...query, _relations: query._relations ?? ["supplier", "warehouse"] },
      { access: [] },
    ) as Promise<IPaginatedResponse<IGoodsReceipt>>;
  }

  /** The list page's figures, over the receipts its filters match. */
  stats(query: TGoodsReceiptListQuery) {
    const status = (value: EGoodsReceiptStatus) =>
      countWhere(`"goodsReceipt"."status" = '${value}'`);
    return this.entity.stats(
      query,
      {
        draft: status(EGoodsReceiptStatus.DRAFT),
        posted: status(EGoodsReceiptStatus.POSTED),
        cancelled: status(EGoodsReceiptStatus.CANCELLED),
      },
      { access: [] },
    );
  }

  get(id: string): Promise<IGoodsReceipt> {
    return this.entity.require(id, {
      access: [],
      _relations: ["supplier", "warehouse", "items", "items.product"],
    }) as Promise<IGoodsReceipt>;
  }

  /**
   * Posted receipt lines of one supplier that no purchase invoice has fully
   * covered — what an invoice is raised against.
   */
  async pendingItems(supplierId: string): Promise<IPendingGoodsReceiptItem[]> {
    const receipts = await this.entity.list(
      { page: 1, limit: 100, sortBy: "documentDate", sortOrder: "ASC" },
      {
        access: [
          { type: "eq", column: "supplierId", value: supplierId },
          { type: "eq", column: "status", value: EGoodsReceiptStatus.POSTED },
        ],
        skipPagination: true,
        _relations: ["items", "items.product"],
      },
    );

    const pending: IPendingGoodsReceiptItem[] = [];
    for (const receipt of receipts.data) {
      for (const item of receipt.items ?? []) {
        const pendingQty = roundQty(
          dec(item.acceptedQty).minus(item.invoicedQty),
        );
        if (pendingQty.lte(0)) continue;
        pending.push({
          ...(item as unknown as IPendingGoodsReceiptItem),
          pendingQty: pendingQty.toNumber(),
          goodsReceipt: {
            id: receipt.id,
            documentNo: receipt.documentNo,
            documentDate: receipt.documentDate,
            supplierChallanNo: receipt.supplierChallanNo,
          },
        });
      }
    }
    return pending;
  }

  /** Saved as a draft — nothing enters stock until `post`. */
  async create(
    input: TCreateGoodsReceiptData,
  ): Promise<TCreateGoodsReceiptResponse> {
    const settings = await this.requireSeparateReceipts();
    await this.requireActiveSupplier(input.supplierId);
    const warehouse = await this.warehouses.resolve(input.warehouseId);
    const { lines, purchaseOrderId } = await this.buildLines(
      input.items,
      input.supplierId,
      warehouse.id,
      settings,
    );

    const row = await this.entityService
      .getManager(GoodsReceiptEntity)
      .transaction(async (manager) => {
        const created = await this.entity.create(
          {
            documentNo: await this.numbers.next(
              NUMBER_SERIES.GOODS_RECEIPT,
              manager,
            ),
            documentDate: input.documentDate ?? new Date(),
            supplierId: input.supplierId,
            warehouseId: warehouse.id,
            purchaseOrderId,
            supplierChallanNo: input.supplierChallanNo ?? null,
            receivedBy: input.receivedBy ?? null,
            status: EGoodsReceiptStatus.DRAFT,
            notes: input.notes ?? null,
          },
          undefined,
          manager,
        );
        await this.saveLines(created.id, lines, manager);
        return created;
      });

    this.logger.log(`Goods receipt created: ${row.id}`);
    return { message: "Goods receipt saved as a draft", id: row.id };
  }

  /** A draft only — a posted receipt is changed by cancelling it. */
  async update(
    id: string,
    input: TUpdateGoodsReceiptData,
  ): Promise<TCreateGoodsReceiptResponse> {
    const settings = await this.requireSeparateReceipts();
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "edited");
    if (input.supplierId && input.supplierId !== existing.supplierId) {
      await this.requireActiveSupplier(input.supplierId);
    }

    const warehouse = await this.warehouses.resolve(
      input.warehouseId === undefined ? existing.warehouseId : input.warehouseId,
    );
    // Lines belong to a warehouse (their racks do), so moving the receipt
    // needs its lines sent again.
    if (warehouse.id !== existing.warehouseId && !input.items) {
      throw new BadRequestException(
        "Send the items again when changing the warehouse",
      );
    }
    const supplierId = input.supplierId ?? existing.supplierId;
    // Order lines belong to a supplier, so changing it needs the lines again.
    if (supplierId !== existing.supplierId && !input.items) {
      throw new BadRequestException(
        "Send the items again when changing the supplier",
      );
    }
    const built = input.items
      ? await this.buildLines(input.items, supplierId, warehouse.id, settings)
      : undefined;

    await this.entityService
      .getManager(GoodsReceiptEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "edited");

        row.warehouseId = warehouse.id;
        if (input.supplierId) row.supplierId = input.supplierId;
        if (input.documentDate !== undefined) {
          row.documentDate = input.documentDate;
        }
        if (input.supplierChallanNo !== undefined) {
          row.supplierChallanNo = input.supplierChallanNo ?? null;
        }
        if (input.receivedBy !== undefined) {
          row.receivedBy = input.receivedBy ?? null;
        }
        if (input.notes !== undefined) row.notes = input.notes ?? null;
        if (built) {
          await manager
            .getRepository(GoodsReceiptItemEntity)
            .delete({ goodsReceiptId: id });
          await this.saveLines(id, built.lines, manager);
          row.purchaseOrderId = built.purchaseOrderId;
        }
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Goods receipt updated: ${id}`);
    return { message: "Goods receipt updated successfully", id };
  }

  /** Puts every accepted quantity into stock and closes the receipt to editing. */
  async post(id: string): Promise<IMessageResponse> {
    const settings = await this.requireSeparateReceipts();
    await this.entity.require(id, { access: [] });

    await this.entityService
      .getManager(GoodsReceiptEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "posted");

        const items = await this.itemsOf(id, manager);
        if (items.length === 0) {
          throw new BadRequestException("Add at least one item before posting");
        }

        for (const item of items) {
          // A fully rejected line is on the record but moves nothing.
          if (dec(item.acceptedQty).lte(0)) continue;
          const batchId = await this.intake.resolveBatch(manager, item, settings);
          await this.ledger.post(manager, {
            productId: item.productId,
            warehouseId: row.warehouseId,
            locationId: item.locationId,
            batchId,
            type: EInventoryMovementType.PURCHASE_IN,
            direction: "in",
            quantity: toBaseQuantity(item.acceptedQty, item.unitFactor),
            unitCost: toBaseUnitCost(item.unitCost, item.unitFactor),
            documentType: DOCUMENT_TYPE,
            documentNo: row.documentNo,
            referenceId: row.id,
            occurredAt: row.documentDate,
          });
          await this.serials.receive(manager, {
            productId: item.productId,
            serials: item.serials ?? [],
            warehouseId: row.warehouseId,
            locationId: item.locationId,
            unitCost: toBaseUnitCost(item.unitCost, item.unitFactor).toNumber(),
            sourceType: DOCUMENT_TYPE,
            sourceId: row.id,
            sourceNo: row.documentNo,
            receivedAt: row.documentDate,
          });
          if (batchId !== item.batchId) {
            item.batchId = batchId;
            await manager.save(item);
          }
        }

        await this.moveOrdered(manager, row, items, 1);

        row.status = EGoodsReceiptStatus.POSTED;
        row.postedAt = new Date();
        row.postedByUserId = RequestContext.get("userId") ?? null;
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Goods receipt posted: ${id}`);
    return { message: "Goods receipt posted successfully" };
  }

  /**
   * Reverses a posted receipt: each accepted quantity leaves stock again, at
   * the cost it came in at, as new ledger rows. Refused once any of it has
   * been invoiced — the invoice has to be cancelled first.
   */
  async cancel(
    id: string,
    input: TCancelGoodsReceiptData,
  ): Promise<IMessageResponse> {
    await this.entity.require(id, { access: [] });

    await this.entityService
      .getManager(GoodsReceiptEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        if (row.status !== EGoodsReceiptStatus.POSTED) {
          throw new BadRequestException(
            "Only a posted goods receipt can be cancelled",
          );
        }
        const items = await this.itemsOf(id, manager);
        if (items.some((item) => dec(item.invoicedQty).gt(0))) {
          throw new BadRequestException(
            "This goods receipt has been invoiced — cancel the purchase invoice first",
          );
        }
        await this.assertNoLandedCost(manager, row.id);
        // Its serial-numbered units come off the record — refused if any has
        // since been sold.
        await this.serials.unreceive(manager, DOCUMENT_TYPE, row.id);

        for (const item of items) {
          if (dec(item.acceptedQty).lte(0)) continue;
          await this.ledger.post(manager, {
            productId: item.productId,
            warehouseId: row.warehouseId,
            locationId: item.locationId,
            batchId: item.batchId,
            type: EInventoryMovementType.PURCHASE_IN,
            direction: "out",
            reversal: true,
            quantity: toBaseQuantity(item.acceptedQty, item.unitFactor),
            unitCost: toBaseUnitCost(item.unitCost, item.unitFactor),
            documentType: DOCUMENT_TYPE,
            documentNo: row.documentNo,
            referenceId: row.id,
            notes: `Cancelled: ${input.reason}`,
          });
        }

        await this.moveOrdered(manager, row, items, -1);

        row.status = EGoodsReceiptStatus.CANCELLED;
        row.cancelledAt = new Date();
        row.cancelledByUserId = RequestContext.get("userId") ?? null;
        row.cancelReason = input.reason;
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Goods receipt cancelled: ${id}`);
    return { message: "Goods receipt cancelled and its stock reversed" };
  }

  /** Drafts only — a posted or cancelled receipt is part of the record. */
  async remove(id: string): Promise<IMessageResponse> {
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "deleted");
    await this.entity.softDelete(id, undefined, { access: [] });
    return { message: "Goods receipt deleted successfully" };
  }

  // ── For the purchase invoice ────────────────────────────────────────────

  /**
   * The receipt lines an invoice names, locked for the invoice's transaction
   * and checked: each must be a posted receipt of this supplier.
   */
  async lockItemsForInvoice(
    manager: EntityManager,
    supplierId: string,
    itemIds: string[],
  ): Promise<Map<string, GoodsReceiptItemEntity & { receiptNo: string }>> {
    const ids = [...new Set(itemIds)];
    const items = ids.length
      ? await manager.getRepository(GoodsReceiptItemEntity).find({
          where: { id: In(ids) },
          lock: { mode: "pessimistic_write" },
        })
      : [];
    const receipts = items.length
      ? await manager.getRepository(GoodsReceiptEntity).find({
          where: { id: In([...new Set(items.map((i) => i.goodsReceiptId))]) },
        })
      : [];
    const receiptOf = new Map(receipts.map((row) => [row.id, row]));

    const result = new Map<
      string,
      GoodsReceiptItemEntity & { receiptNo: string }
    >();
    for (const item of items) {
      const receipt = receiptOf.get(item.goodsReceiptId);
      if (
        !receipt ||
        receipt.supplierId !== supplierId ||
        receipt.status !== EGoodsReceiptStatus.POSTED
      ) {
        continue;
      }
      result.set(item.id, Object.assign(item, { receiptNo: receipt.documentNo }));
    }
    const missing = ids.filter((itemId) => !result.has(itemId));
    if (missing.length > 0) {
      throw new BadRequestException(
        "One or more lines do not belong to a posted goods receipt of this supplier",
      );
    }
    return result;
  }

  /** Moves a receipt line's invoiced quantity — up on post, down on cancel. */
  async addInvoiced(
    manager: EntityManager,
    item: GoodsReceiptItemEntity,
    delta: number,
  ): Promise<void> {
    const next = roundQty(dec(item.invoicedQty).plus(delta));
    item.invoicedQty = next.lt(0) ? 0 : next.toNumber();
    await manager.save(item);
  }

  // ── Internals ───────────────────────────────────────────────────────────

  /**
   * Goods receipts are their own document only where the business chose that;
   * otherwise the purchase bill receives the goods.
   */
  private async requireSeparateReceipts(): Promise<IInventorySettings> {
    const settings = await this.inventorySettings.requireEnabled();
    if (!settings.separateGrn) {
      throw new BadRequestException(
        "Goods receipts are off for this business — a purchase bill receives the goods. Turn on separate goods receipts in the inventory settings to use them.",
      );
    }
    return settings;
  }

  private async requireActiveSupplier(supplierId: string): Promise<void> {
    const supplier = await this.suppliers.get(supplierId);
    if (supplier.status !== ESupplierStatus.ACTIVE) {
      throw new BadRequestException(
        `Supplier "${supplier.name}" is blocked — unblock it to receive goods from it`,
      );
    }
  }

/**
   * Charges added to these goods have to come off before the goods do —
   * otherwise they would stay in the average cost of stock that is gone.
   */
  private async assertNoLandedCost(
    manager: EntityManager,
    id: string,
  ): Promise<void> {
    const rows: unknown[] = await manager.query(
      `SELECT 1 FROM "landed_costs"
       WHERE "goodsReceiptId" = $1 AND "status" = 'POSTED' AND "deletedAt" IS NULL
       LIMIT 1`,
      [id],
    );
    if (rows.length > 0) {
      throw new BadRequestException(
        "Landed cost has been added to this goods receipt — cancel the landed cost first",
      );
    }
  }

  private assertDraft(row: GoodsReceiptEntity, verb: string): void {
    if (row.status !== EGoodsReceiptStatus.DRAFT) {
      throw new BadRequestException(
        `Only a draft goods receipt can be ${verb} — this one is ${row.status.toLowerCase()}`,
      );
    }
  }

  /** The receipt row, held until the transaction ends. */
  private lock(id: string, manager: EntityManager): Promise<GoodsReceiptEntity> {
    return manager.getRepository(GoodsReceiptEntity).findOneOrFail({
      where: { id },
      lock: { mode: "pessimistic_write" },
    });
  }

  private itemsOf(
    goodsReceiptId: string,
    manager: EntityManager,
  ): Promise<GoodsReceiptItemEntity[]> {
    return manager.getRepository(GoodsReceiptItemEntity).find({
      where: { goodsReceiptId },
      order: { createdAt: "ASC" },
    });
  }

  private stampUpdate(row: GoodsReceiptEntity): void {
    const userId = RequestContext.get("userId");
    if (userId) row.updatedByUserId = userId;
  }

  private async saveLines(
    goodsReceiptId: string,
    lines: TLine[],
    manager: EntityManager,
  ): Promise<void> {
    for (const line of lines) {
      await this.entityService.create(
        GoodsReceiptItemEntity,
        { ...line, goodsReceiptId, invoicedQty: 0, batchId: null },
        undefined,
        manager,
      );
    }
  }

  /**
   * Tells the orders what this receipt took in (`sign` 1) or, cancelled, gave
   * back (`sign` -1). Posting needs the order still open; cancelling reaches
   * an order whatever has happened to it since.
   */
  private async moveOrdered(
    manager: EntityManager,
    row: GoodsReceiptEntity,
    items: GoodsReceiptItemEntity[],
    sign: 1 | -1,
  ): Promise<void> {
    const against = items.filter(
      (item) => item.purchaseOrderItemId && dec(item.acceptedQty).gt(0),
    );
    if (against.length === 0) return;

    const orderLines = await this.purchaseOrders.lockItemsForReceipt(
      manager,
      row.supplierId,
      against.map((item) => item.purchaseOrderItemId as string),
      { anyStatus: sign === -1 },
    );
    await this.purchaseOrders.addReceived(
      manager,
      against.map((item) => ({
        item: orderLines.get(item.purchaseOrderItemId as string)!,
        delta: dec(item.acceptedQty).times(sign).toNumber(),
      })),
    );
  }

  /**
   * A line against an order takes its product, unit and rate from the order
   * line — the receipt only says how much arrived. Where the business insists
   * on orders, every line has to be against one.
   */
  private async buildLines(
    items: TGoodsReceiptItemInput[],
    supplierId: string,
    warehouseId: string,
    settings: IInventorySettings,
  ): Promise<{ lines: TLine[]; purchaseOrderId: string | null }> {
    if (settings.poRequired && items.some((item) => !item.purchaseOrderItemId)) {
      throw new BadRequestException(
        "This business receives goods only against a purchase order — pick the order lines being received",
      );
    }
    const orderLines = await this.purchaseOrders.lockItemsForReceipt(
      this.entityService.getManager(GoodsReceiptEntity),
      supplierId,
      items.flatMap((item) => item.purchaseOrderItemId ?? []),
      { lock: false },
    );

    const lines: TLine[] = [];
    for (const input of items) {
      const orderLine = input.purchaseOrderItemId
        ? orderLines.get(input.purchaseOrderItemId)
        : undefined;
      const item = orderLine
        ? {
            ...input,
            productId: orderLine.productId,
            unit: orderLine.unit,
            // The order's rate after its discount, in the base currency —
            // what the goods should cost.
            unitCost: dec(orderLine.unitCost)
              .times(dec(100).minus(orderLine.discountPercent))
              .div(100)
              .times(orderLine.baseRate)
              .toNumber(),
          }
        : input;
      const line = await this.intake.resolveLine(
        {
          ...item,
          quantity: item.receivedQty,
          // Only accepted units enter stock, so only they have serial numbers.
          serialQuantity: dec(item.receivedQty)
            .minus(item.rejectedQty ?? 0)
            .toNumber(),
        },
        warehouseId,
        settings,
      );
      const received = roundQty(item.receivedQty);
      const rejected = roundQty(item.rejectedQty ?? 0);
      lines.push({
        productId: line.product.id,
        purchaseOrderItemId: orderLine?.id ?? null,
        orderedQty: orderLine?.quantity ?? null,
        locationId: line.locationId,
        unit: line.unit,
        unitFactor: line.factor.toNumber(),
        receivedQty: received.toNumber(),
        acceptedQty: roundQty(received.minus(rejected)).toNumber(),
        rejectedQty: rejected.toNumber(),
        rejectReason: rejected.gt(0) ? (item.rejectReason ?? null) : null,
        unitCost: roundCost(item.unitCost).toNumber(),
        batchNo: line.batchNo,
        mfgDate: line.mfgDate,
        expiryDate: line.expiryDate,
        serials: line.serials,
      });
    }

    const orderIds = new Set(
      [...orderLines.values()].map((line) => line.purchaseOrderId),
    );
    const allAgainstOrders = lines.every((line) => line.purchaseOrderItemId);
    return {
      lines,
      purchaseOrderId:
        allAgainstOrders && orderIds.size === 1 ? [...orderIds][0]! : null,
    };
  }
}
