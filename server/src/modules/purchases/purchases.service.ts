import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import {
  EInventoryMovementType,
  EPermissionExtraAction,
  EPurchaseStatus,
  EResource,
  ESupplierStatus,
  describePayment,
  filtersFromListSchema,
  purchaseListQuerySchema,
  type IInventorySettings,
  type IMessageResponse,
  type IOutstandingPurchase,
  type IPaginatedResponse,
  type IPurchase,
  type ISupplier,
  type TCancelPurchaseData,
  type TCreatePurchaseData,
  type TCreatePurchaseItemData,
  type TCreatePurchaseResponse,
  type TPostPurchaseResponse,
  type TPurchaseListQuery,
  type TUpdatePurchaseData,
} from "@payback-billing/contracts";
import { In, IsNull, type EntityManager } from "typeorm";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import { RequestContext } from "../../common/context";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { countWhere, type EntityQueryConfig } from "../../common/query";
import {
  InventoryMovementEntity,
  StockLedgerService,
  dec,
  roundCost,
  roundMoney,
  roundQty,
  type TDecimalInput,
} from "../inventory-movements";
import { InventorySettingsService } from "../inventory-settings";
import { NUMBER_SERIES, NumberSeriesService } from "../number-series";
import {
  ProductEntity,
  StockIntakeService,
  toBaseQuantity,
  toBaseUnitCost,
} from "../products";
import { SuppliersService } from "../suppliers";
import { WarehousesService } from "../warehouses";
import {
  InputTaxRecordEntity,
  PurchaseEntity,
  PurchaseItemEntity,
} from "./entities";
import {
  documentCurrency,
  mergeDocumentCurrency,
  requireBaseRate,
} from "./lib/document-currency";
import {
  purchaseLineAmounts,
  purchaseTotals,
  stockUnitCost,
} from "./lib/purchase-totals";

export const PURCHASE_QUERY: EntityQueryConfig = {
  alias: "purchase",
  searchable: ["documentNo", "supplierInvoiceNo", "notes"],
  sortable: [
    "createdAt",
    "updatedAt",
    "purchaseDate",
    "documentNo",
    "totalAmount",
    "dueDate",
  ],
  defaultSort: { field: "purchaseDate", order: "DESC" },
  filters: filtersFromListSchema(purchaseListQuerySchema),
};

/** The ledger's name for this kind of document. */
const DOCUMENT_TYPE = NUMBER_SERIES.PURCHASE.documentType;

/** A line as it is stored — worked out from what was typed in. */
type TLine = Pick<
  PurchaseItemEntity,
  | "productId"
  | "unit"
  | "unitFactor"
  | "quantity"
  | "unitCost"
  | "discountPercent"
  | "taxRate"
  | "retailPrice"
  | "lineSubtotal"
  | "taxAmount"
  | "lineTotal"
  | "batchNo"
  | "mfgDate"
  | "expiryDate"
>;

/** A `date` column takes the day, not the moment. */
const toDateOnly = (value: Date | null | undefined): string | null =>
  value ? value.toISOString().slice(0, 10) : null;

const addDays = (date: Date, days: number): Date =>
  new Date(date.getTime() + days * 86_400_000);

/** What one unit of a stored line costs after discount, before tax. */
const netUnitCost = (line: Pick<TLine, "lineSubtotal" | "quantity">) =>
  dec(line.quantity).gt(0)
    ? roundCost(dec(line.lineSubtotal).div(line.quantity))
    : roundCost(0);

@Injectable()
export class PurchasesService implements OnModuleInit {
  private readonly logger = new Logger(PurchasesService.name);
  private readonly entity: IBoundEntityService<PurchaseEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly inventorySettings: InventorySettingsService,
    private readonly warehouses: WarehousesService,
    private readonly suppliers: SuppliersService,
    private readonly intake: StockIntakeService,
    private readonly numbers: NumberSeriesService,
    private readonly ledger: StockLedgerService,
  ) {
    this.entity = this.entityService.bind(PurchaseEntity, PURCHASE_QUERY);
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.PURCHASES, {
      extraActions: [
        EPermissionExtraAction.POST,
        EPermissionExtraAction.CANCEL,
      ],
    });
    ActivityLogRegistry.register({
      module: "purchases",
      endpoints: ["/api/purchases"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  async list(query: TPurchaseListQuery): Promise<IPaginatedResponse<IPurchase>> {
    const page = await this.entity.list(
      { ...query, _relations: query._relations ?? ["supplier", "warehouse"] },
      { access: [] },
    );
    return {
      ...page,
      data: page.data.map((row) => this.withPayment(row)),
    } as IPaginatedResponse<IPurchase>;
  }

  /** A bill with what its money says about it: paid or not, and overdue or not. */
  private withPayment<
    T extends Pick<
      PurchaseEntity,
      "totalAmount" | "paidAmount" | "dueDate" | "status"
    >,
  >(row: T) {
    return {
      ...row,
      ...describePayment({
        amount: row.totalAmount,
        settled: row.paidAmount,
        dueDate: row.dueDate,
        stands: row.status === EPurchaseStatus.POSTED,
      }),
    };
  }

  /** The list page's figures, over the invoices its filters match. */
  stats(query: TPurchaseListQuery) {
    const status = (value: EPurchaseStatus) =>
      countWhere(`"purchase"."status" = '${value}'`);
    return this.entity.stats(
      query,
      {
        draft: status(EPurchaseStatus.DRAFT),
        posted: status(EPurchaseStatus.POSTED),
        cancelled: status(EPurchaseStatus.CANCELLED),
      },
      { access: [] },
    );
  }

  async get(id: string): Promise<IPurchase> {
    const row = await this.entity.require(id, {
      access: [],
      _relations: ["supplier", "warehouse", "items", "items.product"],
    });
    return this.withPayment(row) as unknown as IPurchase;
  }

  /** Saved as a draft — nothing is owed or received until `post`. */
  async create(input: TCreatePurchaseData): Promise<TCreatePurchaseResponse> {
    const settings = await this.inventorySettings.requireEnabled();
    const supplier = await this.requireActiveSupplier(input.supplierId);
    const warehouse = await this.warehouses.resolve();
    const lines = await this.buildLines(input.items);

    const purchaseDate = input.purchaseDate ?? new Date();
    const furtherTaxRate = this.furtherTaxRateFor(
      input.furtherTaxRate,
      supplier,
      settings,
    );
    const rates = {
      furtherTaxRate,
      extraTaxRate: input.extraTaxRate ?? 0,
      fedRate: input.fedRate ?? 0,
      salesTaxWithheldRate: input.salesTaxWithheldRate ?? 0,
    };
    const totals = purchaseTotals(lines.map(toDecimals), rates);

    const row = await this.entityService
      .getManager(PurchaseEntity)
      .transaction(async (manager) => {
        const created = await this.entity.create(
          {
            documentNo: await this.numbers.next(NUMBER_SERIES.PURCHASE, manager),
            purchaseDate,
            ...documentCurrency(input),
            supplierId: supplier.id,
            supplierInvoiceNo: input.supplierInvoiceNo ?? null,
            supplierInvoiceDate: toDateOnly(input.supplierInvoiceDate),
            dueDate: toDateOnly(
              input.dueDate ??
                addDays(purchaseDate, supplier.paymentTermsDays ?? 0),
            ),
            warehouseId: warehouse.id,
            status: EPurchaseStatus.DRAFT,
            subtotal: totals.subtotal.toNumber(),
            salesTaxAmount: totals.salesTaxAmount.toNumber(),
            ...rates,
            furtherTaxAmount: totals.furtherTaxAmount.toNumber(),
            extraTaxAmount: totals.extraTaxAmount.toNumber(),
            fedAmount: totals.fedAmount.toNumber(),
            salesTaxWithheldAmount: totals.salesTaxWithheldAmount.toNumber(),
            totalAmount: totals.totalAmount.toNumber(),
            paidAmount: 0,
            notes: input.notes ?? null,
          },
          undefined,
          manager,
        );
        await this.saveLines(created.id, lines, manager);
        return created;
      });

    this.logger.log(`Purchase invoice created: ${row.id}`);
    return { message: "Purchase invoice saved as a draft", id: row.id };
  }

  /** A draft only — a posted invoice is changed by cancelling it. */
  async update(
    id: string,
    input: TUpdatePurchaseData,
  ): Promise<TCreatePurchaseResponse> {
    const settings = await this.inventorySettings.requireEnabled();
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "edited");

    const supplier = await this.requireActiveSupplier(
      input.supplierId ?? (existing.supplierId as string),
    );
    const lines = input.items ? await this.buildLines(input.items) : undefined;

    await this.entityService
      .getManager(PurchaseEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "edited");

        row.supplierId = supplier.id;
        Object.assign(row, mergeDocumentCurrency(row, input));
        if (input.purchaseDate !== undefined) row.purchaseDate = input.purchaseDate;
        if (input.supplierInvoiceNo !== undefined) {
          row.supplierInvoiceNo = input.supplierInvoiceNo ?? null;
        }
        if (input.supplierInvoiceDate !== undefined) {
          row.supplierInvoiceDate = toDateOnly(input.supplierInvoiceDate);
        }
        if (input.dueDate !== undefined) row.dueDate = toDateOnly(input.dueDate);
        if (input.notes !== undefined) row.notes = input.notes ?? null;
        if (input.furtherTaxRate !== undefined) {
          row.furtherTaxRate = this.furtherTaxRateFor(
            input.furtherTaxRate,
            supplier,
            settings,
          );
        }

        const stored = lines ?? (await this.itemsOf(id, manager));
        if (lines) {
          await manager.getRepository(PurchaseItemEntity).delete({ purchaseId: id });
          await this.saveLines(id, lines, manager);
        }
        if (input.extraTaxRate !== undefined) {
          row.extraTaxRate = input.extraTaxRate ?? 0;
        }
        if (input.fedRate !== undefined) row.fedRate = input.fedRate ?? 0;
        if (input.salesTaxWithheldRate !== undefined) {
          row.salesTaxWithheldRate = input.salesTaxWithheldRate ?? 0;
        }
        const totals = purchaseTotals(stored.map(toDecimals), row);
        row.subtotal = totals.subtotal.toNumber();
        row.salesTaxAmount = totals.salesTaxAmount.toNumber();
        row.furtherTaxAmount = totals.furtherTaxAmount.toNumber();
        row.extraTaxAmount = totals.extraTaxAmount.toNumber();
        row.fedAmount = totals.fedAmount.toNumber();
        row.salesTaxWithheldAmount = totals.salesTaxWithheldAmount.toNumber();
        row.totalAmount = totals.totalAmount.toNumber();
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Purchase invoice updated: ${id}`);
    return { message: "Purchase invoice updated successfully", id };
  }

  /**
   * Makes the bill final: it puts its lines into stock and becomes a payable
   * and an input tax record.
   */
  async post(id: string): Promise<TPostPurchaseResponse> {
    await this.inventorySettings.requireEnabled();
    const existing = await this.entity.require(id, { access: [] });
    const supplier = await this.requireActiveSupplier(
      existing.supplierId as string,
    );

    await this.entityService
      .getManager(PurchaseEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "posted");

        const items = await this.itemsOf(id, manager);
        if (items.length === 0) {
          throw new BadRequestException("Add at least one item before posting");
        }
        // Stock is valued, and tax filed, in the base currency.
        const toBase = requireBaseRate(row);

        await this.receiveStock(manager, row, items, supplier);

        for (const item of items) {
          const rate = toBaseUnitCost(netUnitCost(item), item.unitFactor)
            .times(toBase)
            .toNumber();
          await manager
            .getRepository(ProductEntity)
            .update({ id: item.productId }, { lastPurchaseRate: rate });
          await this.suppliers.recordPurchase(
            manager,
            supplier.id,
            item.productId,
            rate,
            row.purchaseDate,
          );
        }

        row.supplierNtn = supplier.ntn ?? supplier.cnic ?? null;
        row.supplierStrn = supplier.strn ?? null;
        row.status = EPurchaseStatus.POSTED;
        row.postedAt = new Date();
        row.postedByUserId = RequestContext.get("userId") ?? null;
        this.stampUpdate(row);
        await manager.save(row);

        await this.entityService.create(
          InputTaxRecordEntity,
          {
            purchaseId: row.id,
            purchaseReturnId: null,
            supplierId: supplier.id,
            supplierNtn: row.supplierNtn,
            supplierStrn: row.supplierStrn,
            supplierInvoiceNo: row.supplierInvoiceNo,
            supplierInvoiceDate: row.supplierInvoiceDate,
            value: roundMoney(toBase.times(row.subtotal)).toNumber(),
            salesTaxAmount: roundMoney(
              toBase.times(row.salesTaxAmount),
            ).toNumber(),
            furtherTaxAmount: roundMoney(
              toBase.times(row.furtherTaxAmount),
            ).toNumber(),
            extraTaxAmount: roundMoney(
              toBase.times(row.extraTaxAmount),
            ).toNumber(),
            fedAmount: roundMoney(toBase.times(row.fedAmount)).toNumber(),
            salesTaxWithheldAmount: roundMoney(
              toBase.times(row.salesTaxWithheldAmount),
            ).toNumber(),
            // The supplier's invoice date decides the tax month it is claimed in.
            taxPeriod: (
              row.supplierInvoiceDate ?? row.purchaseDate.toISOString()
            ).slice(0, 7),
            isClaimed: false,
            isMatchedWithTaxAuthority: false,
          },
          undefined,
          manager,
        );
      });

    this.logger.log(`Purchase invoice posted: ${id}`);
    return { message: "Purchase invoice posted successfully" };
  }

  /**
   * Reverses a posted bill. Its stock leaves again at the cost it came in at.
   * Refused once anything has been paid against it.
   */
  async cancel(id: string, input: TCancelPurchaseData): Promise<IMessageResponse> {
    await this.entity.require(id, { access: [] });

    await this.entityService
      .getManager(PurchaseEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        if (row.status !== EPurchaseStatus.POSTED) {
          throw new BadRequestException(
            "Only a posted purchase invoice can be cancelled",
          );
        }
        if (dec(row.paidAmount).gt(0)) {
          throw new BadRequestException(
            "A payment or a return has been set against this invoice — reverse that first",
          );
        }

        await this.reverseStock(manager, row, input.reason);

        // The tax on a cancelled invoice is no longer there to claim.
        await manager
          .getRepository(InputTaxRecordEntity)
          .update(
            { purchaseId: row.id, purchaseReturnId: IsNull() },
            { deletedAt: new Date() },
          );

        row.status = EPurchaseStatus.CANCELLED;
        row.cancelledAt = new Date();
        row.cancelledByUserId = RequestContext.get("userId") ?? null;
        row.cancelReason = input.reason;
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Purchase invoice cancelled: ${id}`);
    return { message: "Purchase invoice cancelled and reversed" };
  }

  /** Drafts only — a posted or cancelled invoice is part of the record. */
  async remove(id: string): Promise<IMessageResponse> {
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "deleted");
    await this.entity.softDelete(id, undefined, { access: [] });
    return { message: "Purchase invoice deleted successfully" };
  }

  // ── For supplier payments ───────────────────────────────────────────────

  /** A supplier's posted invoices that are not fully paid, oldest first. */
  async outstanding(
    supplierId: string,
    /** Only invoices in this currency — a payment settles its own. */
    currency?: string,
  ): Promise<IOutstandingPurchase[]> {
    const page = await this.entity.list(
      { page: 1, limit: 100, sortBy: "purchaseDate", sortOrder: "ASC" },
      {
        access: [
          { type: "eq", column: "supplierId", value: supplierId },
          { type: "eq", column: "status", value: EPurchaseStatus.POSTED },
          ...(currency
            ? [{ type: "eq" as const, column: "currency", value: currency }]
            : []),
          {
            type: "custom",
            apply: (qb, alias) =>
              qb.andWhere(`${alias}.totalAmount > ${alias}.paidAmount`),
          },
        ],
        skipPagination: true,
      },
    );
    return page.data.map((row) => ({
      id: row.id,
      documentNo: row.documentNo,
      supplierInvoiceNo: row.supplierInvoiceNo,
      purchaseDate: row.purchaseDate,
      dueDate: row.dueDate,
      totalAmount: row.totalAmount,
      paidAmount: row.paidAmount,
      outstandingAmount: roundMoney(
        dec(row.totalAmount).minus(row.paidAmount),
      ).toNumber(),
      currency: row.currency,
    }));
  }

  /**
   * The invoices a payment names, locked for the payment's transaction and
   * checked: each must be a posted invoice of this supplier.
   */
  async lockForPayment(
    manager: EntityManager,
    supplierId: string,
    purchaseIds: string[],
    /** The currency of what is being set against them, when it has one. */
    currency?: string,
  ): Promise<Map<string, PurchaseEntity>> {
    const ids = [...new Set(purchaseIds)];
    const rows = ids.length
      ? await manager.getRepository(PurchaseEntity).find({
          where: { id: In(ids) },
          lock: { mode: "pessimistic_write" },
        })
      : [];
    const usable = rows.filter(
      (row) =>
        row.supplierId === supplierId &&
        row.status === EPurchaseStatus.POSTED &&
        !row.deletedAt,
    );
    if (usable.length !== ids.length) {
      throw new BadRequestException(
        "One or more invoices are not posted purchase invoices of this supplier",
      );
    }
    const foreign = currency
      ? usable.find((row) => row.currency !== currency)
      : undefined;
    if (foreign) {
      throw new BadRequestException(
        `Invoice ${foreign.documentNo} is in ${foreign.currency}, not ${currency} — amounts in different currencies cannot be set against each other`,
      );
    }
    return new Map(usable.map((row) => [row.id, row]));
  }

  /** Moves an invoice's paid amount — up when a payment posts, down when it is cancelled. */
  async addPaid(
    manager: EntityManager,
    purchase: PurchaseEntity,
    delta: TDecimalInput,
  ): Promise<void> {
    const next = roundMoney(dec(purchase.paidAmount).plus(delta));
    purchase.paidAmount = next.lt(0) ? 0 : next.toNumber();
    await manager.save(purchase);
  }

  // ── Posting ─────────────────────────────────────────────────────────────

  /**
   * Every line into stock. A supplier who is sales-tax registered charges tax
   * that is claimed back as input tax, so a unit costs its price excluding
   * tax; from an unregistered supplier the sales tax and further tax cannot
   * be claimed, so they are part of what the goods cost.
   */
  private async receiveStock(
    manager: EntityManager,
    row: PurchaseEntity,
    items: PurchaseItemEntity[],
    supplier: ISupplier,
  ): Promise<void> {
    const toBase = requireBaseRate(row);
    for (const item of items) {
      const batchId = await this.intake.resolveBatch(manager, item);
      await this.ledger.post(manager, {
        productId: item.productId,
        warehouseId: row.warehouseId as string,
        locationId: null,
        batchId,
        type: EInventoryMovementType.PURCHASE_IN,
        direction: "in",
        quantity: toBaseQuantity(item.quantity, item.unitFactor),
        // In the base currency, whatever the invoice is in.
        unitCost: toBaseUnitCost(
          stockUnitCost(item, {
            hasTaxAuthorityRegistration: supplier.registeredWith.length > 0,
            furtherTaxRate: row.furtherTaxRate,
          }),
          item.unitFactor,
        ).times(toBase),
        documentType: DOCUMENT_TYPE,
        documentNo: row.documentNo,
        referenceId: row.id,
        occurredAt: row.purchaseDate,
      });
      if (batchId !== item.batchId) {
        item.batchId = batchId;
        await manager.save(item);
      }
    }
  }

  /** Takes a posted bill's stock out again, at the cost each row came in at. */
  private async reverseStock(
    manager: EntityManager,
    row: PurchaseEntity,
    reason: string,
  ): Promise<void> {
    const received = await manager.getRepository(InventoryMovementEntity).find({
      where: {
        documentType: DOCUMENT_TYPE,
        referenceId: row.id,
        type: EInventoryMovementType.PURCHASE_IN,
        qtyOut: 0,
      },
      order: { createdAt: "ASC" },
    });
    for (const movement of received) {
      await this.ledger.post(manager, {
        productId: movement.productId,
        warehouseId: movement.warehouseId as string,
        locationId: movement.locationId,
        batchId: movement.batchId,
        type: EInventoryMovementType.PURCHASE_IN,
        direction: "out",
        reversal: true,
        quantity: movement.qtyIn,
        unitCost: movement.unitCost,
        documentType: DOCUMENT_TYPE,
        documentNo: row.documentNo,
        referenceId: row.id,
        notes: `Cancelled: ${reason}`,
      });
    }
  }

  // ── Internals ───────────────────────────────────────────────────────────

  private async requireActiveSupplier(supplierId: string): Promise<ISupplier> {
    const supplier = await this.suppliers.get(supplierId);
    if (supplier.status !== ESupplierStatus.ACTIVE) {
      throw new BadRequestException(
        `Supplier "${supplier.name}" is blocked — unblock it to buy from it`,
      );
    }
    return supplier;
  }

  /**
   * Further tax applies to a supplier registered with no tax authority; the
   * rate is the business's own setting unless the invoice gives one.
   */
  private furtherTaxRateFor(
    given: number | null | undefined,
    supplier: ISupplier,
    settings: IInventorySettings,
  ): number {
    if (given !== null && given !== undefined) return given;
    return supplier.registeredWith.length > 0 ? 0 : settings.furtherTaxRate;
  }

  private assertDraft(row: PurchaseEntity, verb: string): void {
    if (row.status !== EPurchaseStatus.DRAFT) {
      throw new BadRequestException(
        `Only a draft purchase invoice can be ${verb} — this one is ${row.status.toLowerCase()}`,
      );
    }
  }

  /** The invoice row, held until the transaction ends. */
  private lock(id: string, manager: EntityManager): Promise<PurchaseEntity> {
    return manager.getRepository(PurchaseEntity).findOneOrFail({
      where: { id },
      lock: { mode: "pessimistic_write" },
    });
  }

  private itemsOf(
    purchaseId: string,
    manager: EntityManager,
  ): Promise<PurchaseItemEntity[]> {
    return manager.getRepository(PurchaseItemEntity).find({
      where: { purchaseId },
      order: { createdAt: "ASC" },
    });
  }

  private stampUpdate(row: PurchaseEntity): void {
    const userId = RequestContext.get("userId");
    if (userId) row.updatedByUserId = userId;
  }

  private async saveLines(
    purchaseId: string,
    lines: TLine[],
    manager: EntityManager,
  ): Promise<void> {
    for (const line of lines) {
      await this.entityService.create(
        PurchaseItemEntity,
        { ...line, purchaseId, batchId: null },
        undefined,
        manager,
      );
    }
  }

  /** Checks the lines and works out their amounts. */
  private async buildLines(items: TCreatePurchaseItemData[]): Promise<TLine[]> {
    const lines: TLine[] = [];
    for (const item of items) {
      const amounts = purchaseLineAmounts(item);
      const line = await this.intake.resolveLine(item);
      lines.push({
        productId: line.product.id,
        unit: line.unit,
        unitFactor: line.factor.toNumber(),
        batchNo: line.batchNo,
        mfgDate: line.mfgDate,
        expiryDate: line.expiryDate,
        quantity: roundQty(item.quantity).toNumber(),
        unitCost: roundCost(item.unitCost).toNumber(),
        discountPercent: item.discountPercent ?? 0,
        taxRate: item.taxRate ?? 0,
        retailPrice:
          item.retailPrice != null ? roundCost(item.retailPrice).toNumber() : null,
        lineSubtotal: amounts.lineSubtotal.toNumber(),
        taxAmount: amounts.taxAmount.toNumber(),
        lineTotal: amounts.lineTotal.toNumber(),
      });
    }
    return lines;
  }
}

/** A stored line's two amounts, for `purchaseTotals`. */
function toDecimals(line: Pick<TLine, "lineSubtotal" | "taxAmount">) {
  return {
    lineSubtotal: dec(line.lineSubtotal),
    taxAmount: dec(line.taxAmount),
  };
}
