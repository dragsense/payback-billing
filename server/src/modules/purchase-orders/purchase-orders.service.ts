import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import {
  EPermissionExtraAction,
  EPurchaseOrderStatus,
  EResource,
  ESupplierStatus,
  filtersFromListSchema,
  purchaseOrderListQuerySchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type IPendingPurchaseOrderItem,
  type IPurchaseOrder,
  type TCancelPurchaseOrderData,
  type TCreatePurchaseOrderData,
  type TCreatePurchaseOrderResponse,
  type TPurchaseOrderItemInput,
  type TPurchaseOrderListQuery,
  type TUpdatePurchaseOrderData,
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
import { dec, roundCost, roundQty } from "../inventory-movements";
import { InventorySettingsService } from "../inventory-settings";
import { NUMBER_SERIES, NumberSeriesService } from "../number-series";
import { ProductsService, unitFactor } from "../products";
// The sums and the currency rules only — the purchases module itself sits
// above this one.
import {
  documentCurrency,
  mergeDocumentCurrency,
  requireBaseRate,
} from "../purchases/lib/document-currency";
import {
  purchaseLineAmounts,
  purchaseTotals,
} from "../purchases/lib/purchase-totals";
import { SuppliersService } from "../suppliers";
import { WarehousesService } from "../warehouses";
import { PurchaseOrderEntity, PurchaseOrderItemEntity } from "./entities";
import { orderStatusAfterReceipt } from "./lib/order-status";

export const PURCHASE_ORDER_QUERY: EntityQueryConfig = {
  alias: "purchaseOrder",
  searchable: ["documentNo", "notes"],
  sortable: ["createdAt", "updatedAt", "orderDate", "documentNo", "totalAmount"],
  defaultSort: { field: "orderDate", order: "DESC" },
  filters: filtersFromListSchema(purchaseOrderListQuerySchema),
};

/** Orders goods can still be received against. */
const OPEN_STATUSES = [
  EPurchaseOrderStatus.APPROVED,
  EPurchaseOrderStatus.PARTIALLY_RECEIVED,
];

type TLine = Pick<
  PurchaseOrderItemEntity,
  | "productId"
  | "unit"
  | "unitFactor"
  | "quantity"
  | "unitCost"
  | "discountPercent"
  | "taxRate"
  | "lineSubtotal"
  | "taxAmount"
  | "lineTotal"
>;

/** A `date` column takes the day, not the moment. */
const toDateOnly = (value: Date | null | undefined): string | null =>
  value ? value.toISOString().slice(0, 10) : null;

@Injectable()
export class PurchaseOrdersService implements OnModuleInit {
  private readonly logger = new Logger(PurchaseOrdersService.name);
  private readonly entity: IBoundEntityService<PurchaseOrderEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly inventorySettings: InventorySettingsService,
    private readonly warehouses: WarehousesService,
    private readonly suppliers: SuppliersService,
    private readonly products: ProductsService,
    private readonly numbers: NumberSeriesService,
  ) {
    this.entity = this.entityService.bind(
      PurchaseOrderEntity,
      PURCHASE_ORDER_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.PURCHASE_ORDERS, {
      extraActions: [
        EPermissionExtraAction.APPROVE,
        EPermissionExtraAction.CANCEL,
      ],
    });
    ActivityLogRegistry.register({
      module: "purchase-orders",
      endpoints: ["/api/purchase-orders"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  list(
    query: TPurchaseOrderListQuery,
  ): Promise<IPaginatedResponse<IPurchaseOrder>> {
    return this.entity.list(
      { ...query, _relations: query._relations ?? ["supplier", "warehouse"] },
      { access: [] },
    ) as Promise<IPaginatedResponse<IPurchaseOrder>>;
  }

  /** The list page's figures, over the orders its filters match. */
  stats(query: TPurchaseOrderListQuery) {
    const status = (...values: EPurchaseOrderStatus[]) =>
      countWhere(
        `"purchaseOrder"."status" IN (${values.map((v) => `'${v}'`).join(", ")})`,
      );
    return this.entity.stats(
      query,
      {
        draft: status(EPurchaseOrderStatus.DRAFT),
        open: status(...OPEN_STATUSES),
        received: status(EPurchaseOrderStatus.RECEIVED),
      },
      { access: [] },
    );
  }

  get(id: string): Promise<IPurchaseOrder> {
    return this.entity.require(id, {
      access: [],
      _relations: ["supplier", "warehouse", "items", "items.product"],
    }) as Promise<IPurchaseOrder>;
  }

  /** Open order lines of one supplier that have not been fully received. */
  async pendingItems(supplierId: string): Promise<IPendingPurchaseOrderItem[]> {
    const orders = await this.entity.list(
      { page: 1, limit: 100, sortBy: "orderDate", sortOrder: "ASC" },
      {
        access: [
          { type: "eq", column: "supplierId", value: supplierId },
          { type: "in", column: "status", values: OPEN_STATUSES },
        ],
        skipPagination: true,
        _relations: ["items", "items.product"],
      },
    );

    const pending: IPendingPurchaseOrderItem[] = [];
    for (const order of orders.data) {
      for (const item of order.items ?? []) {
        const pendingQty = roundQty(dec(item.quantity).minus(item.receivedQty));
        if (pendingQty.lte(0)) continue;
        pending.push({
          ...(item as unknown as IPendingPurchaseOrderItem),
          pendingQty: pendingQty.toNumber(),
          purchaseOrder: {
            id: order.id,
            documentNo: order.documentNo,
            orderDate: order.orderDate,
            expectedDate: order.expectedDate,
            currency: order.currency,
            conversionRate: order.conversionRate,
          },
        });
      }
    }
    return pending;
  }

  async create(
    input: TCreatePurchaseOrderData,
  ): Promise<TCreatePurchaseOrderResponse> {
    await this.inventorySettings.requireEnabled();
    await this.requireActiveSupplier(input.supplierId);
    const warehouse = await this.warehouses.resolve(input.warehouseId);
    const lines = await this.buildLines(input.items);
    const totals = this.totalsOf(lines);

    const row = await this.entityService
      .getManager(PurchaseOrderEntity)
      .transaction(async (manager) => {
        const created = await this.entity.create(
          {
            documentNo: await this.numbers.next(
              NUMBER_SERIES.PURCHASE_ORDER,
              manager,
            ),
            supplierId: input.supplierId,
            ...documentCurrency(input),
            orderDate: input.orderDate ?? new Date(),
            expectedDate: toDateOnly(input.expectedDate),
            warehouseId: warehouse.id,
            status: EPurchaseOrderStatus.DRAFT,
            ...totals,
            terms: input.terms ?? null,
            notes: input.notes ?? null,
          },
          undefined,
          manager,
        );
        await this.saveLines(created.id, lines, manager);
        return created;
      });

    this.logger.log(`Purchase order created: ${row.id}`);
    return { message: "Purchase order saved as a draft", id: row.id };
  }

  /** A draft only — an approved order is the supplier's copy too. */
  async update(
    id: string,
    input: TUpdatePurchaseOrderData,
  ): Promise<TCreatePurchaseOrderResponse> {
    await this.inventorySettings.requireEnabled();
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "edited");
    if (input.supplierId && input.supplierId !== existing.supplierId) {
      await this.requireActiveSupplier(input.supplierId);
    }
    const warehouse =
      input.warehouseId === undefined
        ? null
        : await this.warehouses.resolve(input.warehouseId);
    const lines = input.items ? await this.buildLines(input.items) : undefined;

    await this.entityService
      .getManager(PurchaseOrderEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "edited");

        if (input.supplierId) row.supplierId = input.supplierId;
        Object.assign(row, mergeDocumentCurrency(row, input));
        if (warehouse) row.warehouseId = warehouse.id;
        if (input.orderDate !== undefined) row.orderDate = input.orderDate;
        if (input.expectedDate !== undefined) {
          row.expectedDate = toDateOnly(input.expectedDate);
        }
        if (input.terms !== undefined) row.terms = input.terms ?? null;
        if (input.notes !== undefined) row.notes = input.notes ?? null;
        if (lines) {
          await manager
            .getRepository(PurchaseOrderItemEntity)
            .delete({ purchaseOrderId: id });
          await this.saveLines(id, lines, manager);
          Object.assign(row, this.totalsOf(lines));
        }
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Purchase order updated: ${id}`);
    return { message: "Purchase order updated successfully", id };
  }

  /**
   * Turns a draft into an order. Where the business uses approvals, an order
   * above its limit needs someone holding `purchase_orders:approve`.
   */
  async approve(id: string): Promise<IMessageResponse> {
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "approved");
    await this.inventorySettings.assertMayApprove(
      EResource.PURCHASE_ORDERS,
      existing.totalAmount,
    );

    await this.entityService
      .getManager(PurchaseOrderEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "approved");
        // Goods are received at the order's rate, valued in the base currency.
        requireBaseRate(row);
        row.status = EPurchaseOrderStatus.APPROVED;
        row.approvedAt = new Date();
        row.approvedByUserId = RequestContext.get("userId") ?? null;
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Purchase order approved: ${id}`);
    return { message: "Purchase order approved" };
  }

  /** Nothing more is coming on this order — stop offering it for receipt. */
  async close(id: string): Promise<IMessageResponse> {
    await this.entity.require(id, { access: [] });
    await this.entityService
      .getManager(PurchaseOrderEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        if (!OPEN_STATUSES.includes(row.status)) {
          throw new BadRequestException(
            "Only an approved or partially received order can be closed",
          );
        }
        row.status = EPurchaseOrderStatus.CLOSED;
        this.stampUpdate(row);
        await manager.save(row);
      });
    return { message: "Purchase order closed" };
  }

  /** An order nothing was received on. One with receipts is closed instead. */
  async cancel(
    id: string,
    input: TCancelPurchaseOrderData,
  ): Promise<IMessageResponse> {
    await this.entity.require(id, { access: [] });
    await this.entityService
      .getManager(PurchaseOrderEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        if (
          row.status !== EPurchaseOrderStatus.DRAFT &&
          row.status !== EPurchaseOrderStatus.APPROVED
        ) {
          throw new BadRequestException(
            "Goods have been received on this order — close it instead of cancelling",
          );
        }
        row.status = EPurchaseOrderStatus.CANCELLED;
        row.cancelledAt = new Date();
        row.cancelledByUserId = RequestContext.get("userId") ?? null;
        row.cancelReason = input.reason;
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Purchase order cancelled: ${id}`);
    return { message: "Purchase order cancelled" };
  }

  async remove(id: string): Promise<IMessageResponse> {
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "deleted");
    await this.entity.softDelete(id, undefined, { access: [] });
    return { message: "Purchase order deleted successfully" };
  }

  // ── For goods receipts ──────────────────────────────────────────────────

  /**
   * The order lines a goods receipt names, locked for its transaction and
   * checked: each must be on an open order of this supplier.
   */
  async lockItemsForReceipt(
    manager: EntityManager,
    supplierId: string,
    itemIds: string[],
    /**
     * `anyStatus`: cancelling a receipt reaches back to an order that may
     * since be complete. `lock: false`: only checking, outside a transaction.
     */
    options: { anyStatus?: boolean; lock?: boolean } = {},
  ): Promise<
    Map<
      string,
      PurchaseOrderItemEntity & {
        orderNo: string;
        /** One unit of the order's currency in the base currency. */
        baseRate: number;
      }
    >
  > {
    const ids = [...new Set(itemIds)];
    const items = ids.length
      ? await manager.getRepository(PurchaseOrderItemEntity).find({
          where: { id: In(ids) },
          ...(options.lock === false
            ? {}
            : { lock: { mode: "pessimistic_write" as const } }),
        })
      : [];
    const orders = items.length
      ? await manager.getRepository(PurchaseOrderEntity).find({
          where: { id: In([...new Set(items.map((i) => i.purchaseOrderId))]) },
        })
      : [];
    const orderOf = new Map(orders.map((row) => [row.id, row]));

    const result = new Map<
      string,
      PurchaseOrderItemEntity & { orderNo: string; baseRate: number }
    >();
    for (const item of items) {
      const order = orderOf.get(item.purchaseOrderId);
      if (!order || order.supplierId !== supplierId) continue;
      if (!options.anyStatus && !OPEN_STATUSES.includes(order.status)) continue;
      result.set(
        item.id,
        Object.assign(item, {
          orderNo: order.documentNo,
          baseRate: requireBaseRate(order).toNumber(),
        }),
      );
    }
    if (ids.some((itemId) => !result.has(itemId))) {
      throw new BadRequestException(
        "One or more lines do not belong to an open purchase order of this supplier",
      );
    }
    return result;
  }

  /**
   * Moves order lines' received quantities — up when a receipt posts, down
   * when one is cancelled — and brings each order's status into step.
   */
  async addReceived(
    manager: EntityManager,
    changes: { item: PurchaseOrderItemEntity; delta: number }[],
  ): Promise<void> {
    for (const { item, delta } of changes) {
      const next = roundQty(dec(item.receivedQty).plus(delta));
      item.receivedQty = next.lt(0) ? 0 : next.toNumber();
      await manager.save(item);
    }

    const orderIds = [...new Set(changes.map((c) => c.item.purchaseOrderId))];
    for (const orderId of orderIds) {
      const order = await this.lock(orderId, manager);
      // A closed or cancelled order stays that way whatever is received.
      if (
        order.status === EPurchaseOrderStatus.CLOSED ||
        order.status === EPurchaseOrderStatus.CANCELLED ||
        order.status === EPurchaseOrderStatus.DRAFT
      ) {
        continue;
      }
      const lines = await manager
        .getRepository(PurchaseOrderItemEntity)
        .find({ where: { purchaseOrderId: orderId } });
      order.status = orderStatusAfterReceipt(lines);
      this.stampUpdate(order);
      await manager.save(order);
    }
  }

  // ── Internals ───────────────────────────────────────────────────────────

  private async requireActiveSupplier(supplierId: string): Promise<void> {
    const supplier = await this.suppliers.get(supplierId);
    if (supplier.status !== ESupplierStatus.ACTIVE) {
      throw new BadRequestException(
        `Supplier "${supplier.name}" is blocked — unblock it to order from it`,
      );
    }
  }

  private assertDraft(row: PurchaseOrderEntity, verb: string): void {
    if (row.status !== EPurchaseOrderStatus.DRAFT) {
      throw new BadRequestException(
        `Only a draft purchase order can be ${verb} — this one is ${row.status.toLowerCase().replace("_", " ")}`,
      );
    }
  }

  /** The order row, held until the transaction ends. */
  private lock(id: string, manager: EntityManager): Promise<PurchaseOrderEntity> {
    return manager.getRepository(PurchaseOrderEntity).findOneOrFail({
      where: { id },
      lock: { mode: "pessimistic_write" },
    });
  }

  private stampUpdate(row: PurchaseOrderEntity): void {
    const userId = RequestContext.get("userId");
    if (userId) row.updatedByUserId = userId;
  }

  private totalsOf(lines: TLine[]) {
    const totals = purchaseTotals(
      lines.map((line) => ({
        lineSubtotal: dec(line.lineSubtotal),
        taxAmount: dec(line.taxAmount),
      })),
      0,
    );
    return {
      subtotal: totals.subtotal.toNumber(),
      taxAmount: totals.salesTaxAmount.toNumber(),
      totalAmount: totals.totalAmount.toNumber(),
    };
  }

  private async saveLines(
    purchaseOrderId: string,
    lines: TLine[],
    manager: EntityManager,
  ): Promise<void> {
    for (const line of lines) {
      await this.entityService.create(
        PurchaseOrderItemEntity,
        { ...line, purchaseOrderId, receivedQty: 0 },
        undefined,
        manager,
      );
    }
  }

  /**
   * An order names products, units and prices. Nothing is checked against the
   * supplier's linked products — anything can be ordered from anyone.
   */
  private async buildLines(items: TPurchaseOrderItemInput[]): Promise<TLine[]> {
    const lines: TLine[] = [];
    for (const item of items) {
      const product = await this.products.get(item.productId);
      if (!product.isActive) {
        throw new BadRequestException(`"${product.name}" is not active`);
      }
      const factor = unitFactor(product, item.unit);
      const amounts = purchaseLineAmounts(item);
      lines.push({
        productId: product.id,
        unit: factor.eq(1) ? null : (item.unit?.trim() ?? null),
        unitFactor: factor.toNumber(),
        quantity: roundQty(item.quantity).toNumber(),
        unitCost: roundCost(item.unitCost).toNumber(),
        discountPercent: item.discountPercent ?? 0,
        taxRate: item.taxRate ?? 0,
        lineSubtotal: amounts.lineSubtotal.toNumber(),
        taxAmount: amounts.taxAmount.toNumber(),
        lineTotal: amounts.lineTotal.toNumber(),
      });
    }
    return lines;
  }
}
