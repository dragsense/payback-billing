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
import { GoodsReceiptsService } from "../goods-receipts";
import {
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
import { ProductSerialsService } from "../product-serials";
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
  purchaseMatchWarnings,
  purchaseTotals,
  type TMatchLine,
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
  | "goodsReceiptItemId"
  | "locationId"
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
  | "serials"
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
    private readonly goodsReceipts: GoodsReceiptsService,
    private readonly intake: StockIntakeService,
    private readonly numbers: NumberSeriesService,
    private readonly ledger: StockLedgerService,
    private readonly serials: ProductSerialsService,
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

  list(query: TPurchaseListQuery): Promise<IPaginatedResponse<IPurchase>> {
    return this.entity.list(
      { ...query, _relations: query._relations ?? ["supplier", "warehouse"] },
      { access: [] },
    ) as Promise<IPaginatedResponse<IPurchase>>;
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

  get(id: string): Promise<IPurchase> {
    return this.entity.require(id, {
      access: [],
      _relations: ["supplier", "warehouse", "items", "items.product"],
    }) as Promise<IPurchase>;
  }

  /** Saved as a draft — nothing is owed or received until `post`. */
  async create(input: TCreatePurchaseData): Promise<TCreatePurchaseResponse> {
    const settings = await this.inventorySettings.requireEnabled();
    const supplier = await this.requireActiveSupplier(input.supplierId);
    // Decided once, when the document is created: a business that keeps goods
    // receipts invoices them; any other receives the goods on the bill itself.
    const receivesStock = !settings.separateGrn;
    const warehouse = receivesStock
      ? await this.warehouses.resolve(input.warehouseId)
      : null;
    const lines = await this.buildLines(
      input.items,
      supplier.id,
      warehouse?.id ?? null,
      settings,
    );

    const purchaseDate = input.purchaseDate ?? new Date();
    const furtherTaxRate = this.furtherTaxRateFor(
      input.furtherTaxRate,
      supplier,
      settings,
    );
    const totals = purchaseTotals(lines.map(toDecimals), furtherTaxRate);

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
            warehouseId: warehouse?.id ?? null,
            receivesStock,
            status: EPurchaseStatus.DRAFT,
            subtotal: totals.subtotal.toNumber(),
            salesTaxAmount: totals.salesTaxAmount.toNumber(),
            furtherTaxRate,
            furtherTaxAmount: totals.furtherTaxAmount.toNumber(),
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
    const warehouse = existing.receivesStock
      ? await this.warehouses.resolve(
          input.warehouseId === undefined
            ? existing.warehouseId
            : input.warehouseId,
        )
      : null;
    // The lines hang off the supplier (their receipts) and the warehouse
    // (their racks), so changing either needs the lines sent again.
    const moved =
      supplier.id !== existing.supplierId ||
      (warehouse?.id ?? null) !== existing.warehouseId;
    if (moved && !input.items) {
      throw new BadRequestException(
        "Send the items again when changing the supplier or the warehouse",
      );
    }
    const lines = input.items
      ? await this.buildLines(
          input.items,
          supplier.id,
          warehouse?.id ?? null,
          settings,
          existing.receivesStock,
        )
      : undefined;

    await this.entityService
      .getManager(PurchaseEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "edited");

        row.supplierId = supplier.id;
        row.warehouseId = warehouse?.id ?? null;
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
        const totals = purchaseTotals(stored.map(toDecimals), row.furtherTaxRate);
        row.subtotal = totals.subtotal.toNumber();
        row.salesTaxAmount = totals.salesTaxAmount.toNumber();
        row.furtherTaxAmount = totals.furtherTaxAmount.toNumber();
        row.totalAmount = totals.totalAmount.toNumber();
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Purchase invoice updated: ${id}`);
    return { message: "Purchase invoice updated successfully", id };
  }

  /**
   * Makes the invoice final: it becomes a payable and an input tax record. A
   * purchase bill also puts its lines into stock; an invoice against goods
   * receipts marks them invoiced, and reports where it disagrees with them.
   */
  async post(id: string): Promise<TPostPurchaseResponse> {
    const settings = await this.inventorySettings.requireEnabled();
    const existing = await this.entity.require(id, { access: [] });
    const supplier = await this.requireActiveSupplier(
      existing.supplierId as string,
    );
    const warnings: string[] = [];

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

        if (row.receivesStock) {
          await this.receiveStock(manager, row, items, settings);
        } else {
          warnings.push(...(await this.invoiceReceipts(manager, row, items)));
        }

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
            // The supplier's invoice date decides the tax month it is claimed in.
            taxPeriod: (
              row.supplierInvoiceDate ?? row.purchaseDate.toISOString()
            ).slice(0, 7),
            isClaimed: false,
            isFbrMatched: false,
          },
          undefined,
          manager,
        );
      });

    this.logger.log(`Purchase invoice posted: ${id}`);
    return {
      message: "Purchase invoice posted successfully",
      ...(warnings.length ? { warnings } : {}),
    };
  }

  /**
   * Reverses a posted invoice. A purchase bill's stock leaves again at the
   * cost it came in at; an invoice against receipts frees them to be invoiced
   * again. Refused once anything has been paid against it.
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

        const items = await this.itemsOf(id, manager);
        if (row.receivesStock) {
          await this.assertNoLandedCost(manager, row.id);
          // Its serial-numbered units come off the record — refused if any
          // has since been sold.
          await this.serials.unreceive(manager, DOCUMENT_TYPE, row.id);
          for (const item of items) {
            await this.ledger.post(manager, {
              productId: item.productId,
              warehouseId: row.warehouseId as string,
              locationId: item.locationId,
              batchId: item.batchId,
              type: EInventoryMovementType.PURCHASE_IN,
              direction: "out",
              reversal: true,
              quantity: toBaseQuantity(item.quantity, item.unitFactor),
              unitCost: toBaseUnitCost(netUnitCost(item), item.unitFactor).times(
                requireBaseRate(row),
              ),
              documentType: DOCUMENT_TYPE,
              documentNo: row.documentNo,
              referenceId: row.id,
              notes: `Cancelled: ${input.reason}`,
            });
          }
        } else {
          const receiptItems = await this.goodsReceipts.lockItemsForInvoice(
            manager,
            row.supplierId as string,
            items.map((item) => item.goodsReceiptItemId as string),
          );
          for (const item of items) {
            const receiptItem = receiptItems.get(item.goodsReceiptItemId as string);
            if (receiptItem) {
              await this.goodsReceipts.addInvoiced(
                manager,
                receiptItem,
                -item.quantity,
              );
            }
          }
        }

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

  /** A purchase bill: every line into stock, at its cost after discount. */
  private async receiveStock(
    manager: EntityManager,
    row: PurchaseEntity,
    items: PurchaseItemEntity[],
    settings: IInventorySettings,
  ): Promise<void> {
    for (const item of items) {
      const batchId = await this.intake.resolveBatch(manager, item, settings);
      await this.ledger.post(manager, {
        productId: item.productId,
        warehouseId: row.warehouseId as string,
        locationId: item.locationId,
        batchId,
        type: EInventoryMovementType.PURCHASE_IN,
        direction: "in",
        quantity: toBaseQuantity(item.quantity, item.unitFactor),
        // Before sales tax: that is claimed back as input tax, not a cost.
        // In the base currency, whatever the invoice is in.
        unitCost: toBaseUnitCost(netUnitCost(item), item.unitFactor).times(
          requireBaseRate(row),
        ),
        documentType: DOCUMENT_TYPE,
        documentNo: row.documentNo,
        referenceId: row.id,
        occurredAt: row.purchaseDate,
      });
      await this.serials.receive(manager, {
        productId: item.productId,
        serials: item.serials ?? [],
        warehouseId: row.warehouseId as string,
        locationId: item.locationId,
        unitCost: toBaseUnitCost(netUnitCost(item), item.unitFactor)
          .times(requireBaseRate(row))
          .toNumber(),
        sourceType: DOCUMENT_TYPE,
        sourceId: row.id,
        sourceNo: row.documentNo,
        receivedAt: row.purchaseDate,
      });
      if (batchId !== item.batchId) {
        item.batchId = batchId;
        await manager.save(item);
      }
    }
  }

  /**
   * An invoice against goods receipts: marks each receipt line invoiced and
   * returns where the invoice disagrees with it (rate, quantity).
   */
  private async invoiceReceipts(
    manager: EntityManager,
    row: PurchaseEntity,
    items: PurchaseItemEntity[],
  ): Promise<string[]> {
    const receiptItems = await this.goodsReceipts.lockItemsForInvoice(
      manager,
      row.supplierId as string,
      items.map((item) => item.goodsReceiptItemId as string),
    );
    const products = await manager.getRepository(ProductEntity).find({
      where: { id: In([...new Set(items.map((item) => item.productId))]) },
    });
    const nameOf = new Map(products.map((p) => [p.id, p.name]));

    const match: TMatchLine[] = [];
    for (const item of items) {
      const receiptItem = receiptItems.get(item.goodsReceiptItemId as string);
      if (!receiptItem) continue;
      match.push({
        productName: nameOf.get(item.productId) ?? item.productId,
        quantity: item.quantity,
        // A receipt is valued in the base currency, so the invoice's rate is
        // put into it before the two are compared.
        unitCost: requireBaseRate(row).times(item.unitCost),
        receivedUnitCost: receiptItem.unitCost,
        pendingQty: roundQty(
          dec(receiptItem.acceptedQty).minus(receiptItem.invoicedQty),
        ),
        receiptNo: receiptItem.receiptNo,
      });
      await this.goodsReceipts.addInvoiced(manager, receiptItem, item.quantity);
    }
    return purchaseMatchWarnings(match);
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
   * Further tax applies to a supplier who is not sales-tax registered; the
   * rate is the business's own setting unless the invoice gives one.
   */
  private furtherTaxRateFor(
    given: number | null | undefined,
    supplier: ISupplier,
    settings: IInventorySettings,
  ): number {
    if (given !== null && given !== undefined) return given;
    return supplier.isSalesTaxRegistered ? 0 : settings.furtherTaxRate;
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
       WHERE "purchaseId" = $1 AND "status" = 'POSTED' AND "deletedAt" IS NULL
       LIMIT 1`,
      [id],
    );
    if (rows.length > 0) {
      throw new BadRequestException(
        "Landed cost has been added to this purchase bill — cancel the landed cost first",
      );
    }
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

  /**
   * Checks the lines and works out their amounts. On a purchase bill
   * (`warehouseId` given) each line is a stock-in line like any other. On an
   * invoice against receipts each line must name the receipt line it bills,
   * and takes its product, unit and conversion from it.
   */
  private async buildLines(
    items: TCreatePurchaseItemData[],
    supplierId: string,
    warehouseId: string | null,
    settings: IInventorySettings,
    receivesStock = warehouseId !== null,
  ): Promise<TLine[]> {
    const receiptItems = receivesStock
      ? null
      : await this.receiptItemsFor(items, supplierId);

    const lines: TLine[] = [];
    for (const item of items) {
      const amounts = purchaseLineAmounts(item);
      const money = {
        quantity: roundQty(item.quantity).toNumber(),
        unitCost: roundCost(item.unitCost).toNumber(),
        discountPercent: item.discountPercent ?? 0,
        taxRate: item.taxRate ?? 0,
        retailPrice:
          item.retailPrice != null ? roundCost(item.retailPrice).toNumber() : null,
        lineSubtotal: amounts.lineSubtotal.toNumber(),
        taxAmount: amounts.taxAmount.toNumber(),
        lineTotal: amounts.lineTotal.toNumber(),
      };

      if (receiptItems) {
        const receiptItem = receiptItems.get(item.goodsReceiptItemId as string);
        if (!receiptItem || receiptItem.productId !== item.productId) {
          throw new BadRequestException(
            "An invoice line does not match the goods receipt line it bills",
          );
        }
        lines.push({
          ...money,
          productId: receiptItem.productId,
          goodsReceiptItemId: receiptItem.id,
          locationId: null,
          unit: receiptItem.unit,
          unitFactor: receiptItem.unitFactor,
          batchNo: null,
          mfgDate: null,
          expiryDate: null,
          // The receipt recorded the units; the invoice only bills them.
          serials: null,
        });
        continue;
      }

      const line = await this.intake.resolveLine(
        item,
        warehouseId as string,
        settings,
      );
      lines.push({
        ...money,
        productId: line.product.id,
        goodsReceiptItemId: null,
        locationId: line.locationId,
        unit: line.unit,
        unitFactor: line.factor.toNumber(),
        batchNo: line.batchNo,
        mfgDate: line.mfgDate,
        expiryDate: line.expiryDate,
        serials: line.serials,
      });
    }
    return lines;
  }

  /** The receipt lines a draft names — read (and checked) under a short lock. */
  private async receiptItemsFor(
    items: TCreatePurchaseItemData[],
    supplierId: string,
  ) {
    if (items.some((item) => !item.goodsReceiptItemId)) {
      throw new BadRequestException(
        "Goods are received separately for this business — every invoice line must come from a goods receipt",
      );
    }
    return this.entityService
      .getManager(PurchaseEntity)
      .transaction((manager) =>
        this.goodsReceipts.lockItemsForInvoice(
          manager,
          supplierId,
          items.map((item) => item.goodsReceiptItemId as string),
        ),
      );
  }
}

/** A stored line's two amounts, for `purchaseTotals`. */
function toDecimals(line: Pick<TLine, "lineSubtotal" | "taxAmount">) {
  return {
    lineSubtotal: dec(line.lineSubtotal),
    taxAmount: dec(line.taxAmount),
  };
}
