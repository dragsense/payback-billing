import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import {
  EInventoryMovementType,
  EPermissionExtraAction,
  EPurchaseReturnStatus,
  EResource,
  filtersFromListSchema,
  purchaseReturnListQuerySchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type IPurchaseReturn,
  type TApplyPurchaseReturnCreditData,
  type TCancelPurchaseReturnData,
  type TCreatePurchaseReturnData,
  type TCreatePurchaseReturnResponse,
  type TPurchaseReturnItemInput,
  type TPurchaseReturnListQuery,
  type TUpdatePurchaseReturnData,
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
  StockLedgerService,
  dec,
  roundCost,
  roundMoney,
  roundQty,
} from "../inventory-movements";
import { InventorySettingsService } from "../inventory-settings";
import { NUMBER_SERIES, NumberSeriesService } from "../number-series";
import {
  ProductsService,
  toBaseQuantity,
  toBaseUnitCost,
  unitFactor,
} from "../products";
import { InputTaxRecordEntity, PurchasesService } from "../purchases";
import {
  documentCurrency,
  mergeDocumentCurrency,
  requireBaseRate,
} from "../purchases/lib/document-currency";
import { purchaseLineAmounts } from "../purchases/lib/purchase-totals";
import { SuppliersService } from "../suppliers";
import { WarehousesService } from "../warehouses";
import { PurchaseReturnEntity, PurchaseReturnItemEntity } from "./entities";

export const PURCHASE_RETURN_QUERY: EntityQueryConfig = {
  alias: "purchaseReturn",
  searchable: ["documentNo", "reason", "notes"],
  sortable: ["createdAt", "updatedAt", "returnDate", "documentNo", "totalAmount"],
  defaultSort: { field: "returnDate", order: "DESC" },
  filters: filtersFromListSchema(purchaseReturnListQuerySchema),
};

/** The ledger's name for this kind of document. */
const DOCUMENT_TYPE = NUMBER_SERIES.PURCHASE_RETURN.documentType;

type TLine = Pick<
  PurchaseReturnItemEntity,
  | "productId"
  | "unit"
  | "unitFactor"
  | "quantity"
  | "unitCost"
  | "taxRate"
  | "lineSubtotal"
  | "taxAmount"
  | "lineTotal"
>;

@Injectable()
export class PurchaseReturnsService implements OnModuleInit {
  private readonly logger = new Logger(PurchaseReturnsService.name);
  private readonly entity: IBoundEntityService<PurchaseReturnEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly inventorySettings: InventorySettingsService,
    private readonly warehouses: WarehousesService,
    private readonly suppliers: SuppliersService,
    private readonly products: ProductsService,
    private readonly purchases: PurchasesService,
    private readonly numbers: NumberSeriesService,
    private readonly ledger: StockLedgerService,
  ) {
    this.entity = this.entityService.bind(
      PurchaseReturnEntity,
      PURCHASE_RETURN_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.PURCHASE_RETURNS, {
      extraActions: [
        EPermissionExtraAction.POST,
        EPermissionExtraAction.CANCEL,
      ],
    });
    ActivityLogRegistry.register({
      module: "purchase-returns",
      endpoints: ["/api/purchase-returns"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  list(
    query: TPurchaseReturnListQuery,
  ): Promise<IPaginatedResponse<IPurchaseReturn>> {
    return this.entity.list(
      { ...query, _relations: query._relations ?? ["supplier", "warehouse"] },
      { access: [] },
    ) as Promise<IPaginatedResponse<IPurchaseReturn>>;
  }

  /** The list page's figures, over the returns its filters match. */
  stats(query: TPurchaseReturnListQuery) {
    const posted = `"purchaseReturn"."status" = '${EPurchaseReturnStatus.POSTED}'`;
    return this.entity.stats(
      query,
      {
        draft: countWhere(
          `"purchaseReturn"."status" = '${EPurchaseReturnStatus.DRAFT}'`,
        ),
        posted: countWhere(posted),
        returnedValue: `COALESCE(SUM(CASE WHEN ${posted} THEN "purchaseReturn"."totalAmount" ELSE 0 END), 0)`,
      },
      { access: [] },
    );
  }

  get(id: string): Promise<IPurchaseReturn> {
    return this.entity.require(id, {
      access: [],
      _relations: ["supplier", "warehouse", "purchase", "items", "items.product"],
    }) as Promise<IPurchaseReturn>;
  }

  /** Saved as a draft — nothing leaves stock until `post`. */
  async create(
    input: TCreatePurchaseReturnData,
  ): Promise<TCreatePurchaseReturnResponse> {
    await this.inventorySettings.requireEnabled();
    await this.suppliers.get(input.supplierId);
    const warehouse = await this.warehouses.resolve(input.warehouseId);
    const lines = await this.buildLines(input.items);
    const money = documentCurrency(input);

    const row = await this.entityService
      .getManager(PurchaseReturnEntity)
      .transaction(async (manager) => {
        // The credit comes off the invoice, so the two share a currency.
        if (input.purchaseId) {
          await this.purchases.lockForPayment(
            manager,
            input.supplierId,
            [input.purchaseId],
            money.currency,
          );
        }
        const created = await this.entity.create(
          {
            documentNo: await this.numbers.next(
              NUMBER_SERIES.PURCHASE_RETURN,
              manager,
            ),
            supplierId: input.supplierId,
            ...money,
            purchaseId: input.purchaseId ?? null,
            returnDate: input.returnDate ?? new Date(),
            warehouseId: warehouse.id,
            reason: input.reason,
            status: EPurchaseReturnStatus.DRAFT,
            ...this.totalsOf(lines),
            appliedAmount: 0,
            unappliedAmount: 0,
            notes: input.notes ?? null,
          },
          undefined,
          manager,
        );
        await this.saveLines(created.id, lines, manager);
        return created;
      });

    this.logger.log(`Purchase return created: ${row.id}`);
    return { message: "Purchase return saved as a draft", id: row.id };
  }

  /** A draft only — a posted return is changed by cancelling it. */
  async update(
    id: string,
    input: TUpdatePurchaseReturnData,
  ): Promise<TCreatePurchaseReturnResponse> {
    await this.inventorySettings.requireEnabled();
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "edited");
    if (input.supplierId && input.supplierId !== existing.supplierId) {
      await this.suppliers.get(input.supplierId);
    }
    const warehouse =
      input.warehouseId === undefined
        ? null
        : await this.warehouses.resolve(input.warehouseId);
    const lines = input.items ? await this.buildLines(input.items) : undefined;

    await this.entityService
      .getManager(PurchaseReturnEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "edited");

        if (input.supplierId) row.supplierId = input.supplierId;
        Object.assign(row, mergeDocumentCurrency(row, input));
        if (input.purchaseId !== undefined) {
          row.purchaseId = input.purchaseId ?? null;
        }
        // The invoice has to be this supplier's and in this currency,
        // whichever of the three changed.
        if (row.purchaseId) {
          await this.purchases.lockForPayment(
            manager,
            row.supplierId,
            [row.purchaseId],
            row.currency,
          );
        }
        if (warehouse) row.warehouseId = warehouse.id;
        if (input.returnDate !== undefined) row.returnDate = input.returnDate;
        if (input.reason !== undefined) row.reason = input.reason;
        if (input.notes !== undefined) row.notes = input.notes ?? null;
        if (lines) {
          await manager
            .getRepository(PurchaseReturnItemEntity)
            .delete({ purchaseReturnId: id });
          await this.saveLines(id, lines, manager);
          Object.assign(row, this.totalsOf(lines));
        }
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Purchase return updated: ${id}`);
    return { message: "Purchase return updated successfully", id };
  }

  /**
   * Sends the goods back: they leave stock at the rate the supplier credits,
   * and what is owed drops — first on the invoice the return names, the rest
   * staying as a credit with the supplier. The tax on it comes off the input
   * tax register.
   */
  async post(id: string): Promise<IMessageResponse> {
    await this.inventorySettings.requireEnabled();
    const existing = await this.entity.require(id, { access: [] });
    const supplier = await this.suppliers.get(existing.supplierId);

    await this.entityService
      .getManager(PurchaseReturnEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "posted");

        const items = await this.itemsOf(id, manager);
        if (items.length === 0) {
          throw new BadRequestException("Add at least one item before posting");
        }
        // Stock is valued, and tax filed, in the base currency.
        const toBase = requireBaseRate(row);

        for (const item of items) {
          const issued = await this.ledger.issue(manager, {
            productId: item.productId,
            warehouseId: row.warehouseId,
            type: EInventoryMovementType.PURCHASE_RETURN,
            quantity: toBaseQuantity(item.quantity, item.unitFactor),
            // Expired goods are exactly what often goes back.
            expiredStock: "any",
            reversalUnitCost: toBaseUnitCost(
              item.unitCost,
              item.unitFactor,
            ).times(toBase),
            documentType: DOCUMENT_TYPE,
            documentNo: row.documentNo,
            referenceId: row.id,
            occurredAt: row.returnDate,
          });
          item.places = issued.places;
          await manager.save(item);
        }

        let applied = dec(0);
        if (row.purchaseId) {
          const purchase = (
            await this.purchases.lockForPayment(
              manager,
              row.supplierId,
              [row.purchaseId],
              row.currency,
            )
          ).get(row.purchaseId)!;
          const outstanding = dec(purchase.totalAmount).minus(purchase.paidAmount);
          applied = roundMoney(
            outstanding.lt(row.totalAmount)
              ? outstanding.lt(0)
                ? 0
                : outstanding
              : row.totalAmount,
          );
          if (applied.gt(0)) {
            await this.purchases.addPaid(manager, purchase, applied);
          }
        }

        row.appliedAmount = applied.toNumber();
        row.unappliedAmount = roundMoney(
          dec(row.totalAmount).minus(applied),
        ).toNumber();
        row.status = EPurchaseReturnStatus.POSTED;
        row.postedAt = new Date();
        row.postedByUserId = RequestContext.get("userId") ?? null;
        this.stampUpdate(row);
        await manager.save(row);

        // A debit note: the register carries it as a negative line.
        await this.entityService.create(
          InputTaxRecordEntity,
          {
            purchaseId: row.purchaseId,
            purchaseReturnId: row.id,
            supplierId: supplier.id,
            supplierNtn: supplier.ntn ?? supplier.cnic ?? null,
            supplierStrn: supplier.strn ?? null,
            supplierInvoiceNo: row.documentNo,
            supplierInvoiceDate: row.returnDate.toISOString().slice(0, 10),
            value: -roundMoney(toBase.times(row.subtotal)).toNumber(),
            salesTaxAmount: -roundMoney(toBase.times(row.taxAmount)).toNumber(),
            furtherTaxAmount: 0,
            taxPeriod: row.returnDate.toISOString().slice(0, 7),
            isClaimed: false,
            isFbrMatched: false,
          },
          undefined,
          manager,
        );
      });

    this.logger.log(`Purchase return posted: ${id}`);
    return { message: "Purchase return posted successfully" };
  }

  /**
   * Sets the credit a posted return is holding against an unpaid invoice of
   * the same supplier and currency — as much of it as the invoice still owes.
   *
   * A return's credit sits against one invoice, so this is for a return that
   * has none of it applied yet: one posted without an invoice, or whose
   * invoice was already paid in full.
   */
  async applyCredit(
    id: string,
    input: TApplyPurchaseReturnCreditData,
  ): Promise<IMessageResponse> {
    await this.entity.require(id, { access: [] });

    const applied = await this.entityService
      .getManager(PurchaseReturnEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        if (row.status !== EPurchaseReturnStatus.POSTED) {
          throw new BadRequestException(
            "Only a posted purchase return holds a credit",
          );
        }
        if (dec(row.appliedAmount).gt(0) || dec(row.unappliedAmount).lte(0)) {
          throw new BadRequestException(
            dec(row.unappliedAmount).lte(0)
              ? "This return has no credit left to apply"
              : "Part of this return is already set against an invoice — its credit stays with that one",
          );
        }

        const purchase = (
          await this.purchases.lockForPayment(
            manager,
            row.supplierId,
            [input.purchaseId],
            row.currency,
          )
        ).get(input.purchaseId)!;
        const outstanding = dec(purchase.totalAmount).minus(purchase.paidAmount);
        if (outstanding.lte(0)) {
          throw new BadRequestException(
            `Invoice ${purchase.documentNo} is already paid in full`,
          );
        }
        const amount = roundMoney(
          outstanding.lt(row.unappliedAmount) ? outstanding : row.unappliedAmount,
        );
        await this.purchases.addPaid(manager, purchase, amount);

        row.purchaseId = purchase.id;
        row.appliedAmount = amount.toNumber();
        row.unappliedAmount = roundMoney(
          dec(row.unappliedAmount).minus(amount),
        ).toNumber();
        this.stampUpdate(row);
        await manager.save(row);
        return { amount: amount.toNumber(), documentNo: purchase.documentNo };
      });

    this.logger.log(`Purchase return credit applied: ${id}`);
    return {
      message: `${applied.amount.toLocaleString()} set against invoice ${applied.documentNo}`,
    };
  }

  /**
   * Undoes a posted return: the goods come back to the racks and batches they
   * left, at the same cost, and the invoice is owed in full again.
   */
  async cancel(
    id: string,
    input: TCancelPurchaseReturnData,
  ): Promise<IMessageResponse> {
    await this.entity.require(id, { access: [] });

    await this.entityService
      .getManager(PurchaseReturnEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        if (row.status !== EPurchaseReturnStatus.POSTED) {
          throw new BadRequestException(
            "Only a posted purchase return can be cancelled",
          );
        }

        for (const item of await this.itemsOf(id, manager)) {
          for (const place of item.places ?? []) {
            await this.ledger.post(manager, {
              productId: item.productId,
              warehouseId: row.warehouseId,
              locationId: place.locationId,
              batchId: place.batchId,
              type: EInventoryMovementType.PURCHASE_RETURN,
              direction: "in",
              quantity: place.quantity,
              unitCost: toBaseUnitCost(item.unitCost, item.unitFactor).times(
                requireBaseRate(row),
              ),
              documentType: DOCUMENT_TYPE,
              documentNo: row.documentNo,
              referenceId: row.id,
              notes: `Cancelled: ${input.reason}`,
            });
          }
        }

        if (row.purchaseId && dec(row.appliedAmount).gt(0)) {
          const purchase = (
            await this.purchases.lockForPayment(manager, row.supplierId, [
              row.purchaseId,
            ])
          ).get(row.purchaseId)!;
          await this.purchases.addPaid(manager, purchase, -row.appliedAmount);
        }

        await manager
          .getRepository(InputTaxRecordEntity)
          .update({ purchaseReturnId: row.id }, { deletedAt: new Date() });

        row.appliedAmount = 0;
        row.unappliedAmount = 0;
        row.status = EPurchaseReturnStatus.CANCELLED;
        row.cancelledAt = new Date();
        row.cancelledByUserId = RequestContext.get("userId") ?? null;
        row.cancelReason = input.reason;
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Purchase return cancelled: ${id}`);
    return { message: "Purchase return cancelled and its stock put back" };
  }

  /** Drafts only — a posted or cancelled return is part of the record. */
  async remove(id: string): Promise<IMessageResponse> {
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "deleted");
    await this.entity.softDelete(id, undefined, { access: [] });
    return { message: "Purchase return deleted successfully" };
  }

  // ── Internals ───────────────────────────────────────────────────────────

  private assertDraft(row: PurchaseReturnEntity, verb: string): void {
    if (row.status !== EPurchaseReturnStatus.DRAFT) {
      throw new BadRequestException(
        `Only a draft purchase return can be ${verb} — this one is ${row.status.toLowerCase()}`,
      );
    }
  }

  /** The return row, held until the transaction ends. */
  private lock(id: string, manager: EntityManager): Promise<PurchaseReturnEntity> {
    return manager.getRepository(PurchaseReturnEntity).findOneOrFail({
      where: { id },
      lock: { mode: "pessimistic_write" },
    });
  }

  private itemsOf(
    purchaseReturnId: string,
    manager: EntityManager,
  ): Promise<PurchaseReturnItemEntity[]> {
    return manager.getRepository(PurchaseReturnItemEntity).find({
      where: { purchaseReturnId },
      order: { createdAt: "ASC" },
    });
  }

  private stampUpdate(row: PurchaseReturnEntity): void {
    const userId = RequestContext.get("userId");
    if (userId) row.updatedByUserId = userId;
  }

  private totalsOf(lines: TLine[]) {
    const sum = (key: "lineSubtotal" | "taxAmount" | "lineTotal") =>
      roundMoney(
        lines.reduce((total, line) => total.plus(line[key]), dec(0)),
      ).toNumber();
    return {
      subtotal: sum("lineSubtotal"),
      taxAmount: sum("taxAmount"),
      totalAmount: sum("lineTotal"),
    };
  }

  private async saveLines(
    purchaseReturnId: string,
    lines: TLine[],
    manager: EntityManager,
  ): Promise<void> {
    for (const line of lines) {
      await this.entityService.create(
        PurchaseReturnItemEntity,
        { ...line, purchaseReturnId, places: null },
        undefined,
        manager,
      );
    }
  }

  private async buildLines(items: TPurchaseReturnItemInput[]): Promise<TLine[]> {
    const lines: TLine[] = [];
    for (const item of items) {
      const product = await this.products.get(item.productId);
      if (!product.trackInventory) {
        throw new BadRequestException(
          `"${product.name}" is not a stock item — there is nothing to send back`,
        );
      }
      const factor = unitFactor(product, item.unit);
      const amounts = purchaseLineAmounts(item);
      lines.push({
        productId: product.id,
        unit: factor.eq(1) ? null : (item.unit?.trim() ?? null),
        unitFactor: factor.toNumber(),
        quantity: roundQty(item.quantity).toNumber(),
        unitCost: roundCost(item.unitCost).toNumber(),
        taxRate: item.taxRate ?? 0,
        lineSubtotal: amounts.lineSubtotal.toNumber(),
        taxAmount: amounts.taxAmount.toNumber(),
        lineTotal: amounts.lineTotal.toNumber(),
      });
    }
    return lines;
  }
}
