import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import {
  EGoodsReceiptStatus,
  EInventoryMovementType,
  ELandedCostMethod,
  ELandedCostStatus,
  EPermissionExtraAction,
  EPurchaseStatus,
  EResource,
  filtersFromListSchema,
  landedCostListQuerySchema,
  type ILandedCost,
  type ILandedCostTarget,
  type IMessageResponse,
  type IPaginatedResponse,
  type TCancelLandedCostData,
  type TCreateLandedCostData,
  type TCreateLandedCostResponse,
  type TLandedCostChargeInput,
  type TLandedCostListQuery,
  type TUpdateLandedCostData,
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
import { GoodsReceiptsService } from "../goods-receipts";
import {
  StockLedgerService,
  dec,
  roundMoney,
} from "../inventory-movements";
import { InventorySettingsService } from "../inventory-settings";
import { NUMBER_SERIES, NumberSeriesService } from "../number-series";
import { toBaseQuantity } from "../products";
import { PurchasesService } from "../purchases";
import {
  documentCurrency,
  mergeDocumentCurrency,
  requireBaseRate,
} from "../purchases/lib/document-currency";
import {
  LandedCostAllocationEntity,
  LandedCostChargeEntity,
  LandedCostEntity,
} from "./entities";
import { distributeCharges, type TChargeLine } from "./lib/distribute-charges";

export const LANDED_COST_QUERY: EntityQueryConfig = {
  alias: "landedCost",
  searchable: ["documentNo", "notes"],
  sortable: ["createdAt", "updatedAt", "costDate", "documentNo", "totalAmount"],
  defaultSort: { field: "costDate", order: "DESC" },
  filters: filtersFromListSchema(landedCostListQuerySchema),
};

/** The ledger's name for this kind of document. */
const DOCUMENT_TYPE = NUMBER_SERIES.LANDED_COST.documentType;

/** A received line, with where its stock is. */
type TTargetLine = TChargeLine & { warehouseId: string };

type TTarget = { goodsReceiptId: string | null; purchaseId: string | null };

@Injectable()
export class LandedCostsService implements OnModuleInit {
  private readonly logger = new Logger(LandedCostsService.name);
  private readonly entity: IBoundEntityService<LandedCostEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly inventorySettings: InventorySettingsService,
    private readonly goodsReceipts: GoodsReceiptsService,
    private readonly purchases: PurchasesService,
    private readonly numbers: NumberSeriesService,
    private readonly ledger: StockLedgerService,
  ) {
    this.entity = this.entityService.bind(LandedCostEntity, LANDED_COST_QUERY);
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.LANDED_COSTS, {
      extraActions: [
        EPermissionExtraAction.POST,
        EPermissionExtraAction.CANCEL,
      ],
    });
    ActivityLogRegistry.register({
      module: "landed-costs",
      endpoints: ["/api/landed-costs"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  list(query: TLandedCostListQuery): Promise<IPaginatedResponse<ILandedCost>> {
    return this.entity.list(
      {
        ...query,
        _relations: query._relations ?? ["goodsReceipt", "purchase"],
      },
      { access: [] },
    ) as Promise<IPaginatedResponse<ILandedCost>>;
  }

  /** The list page's figures, over the documents its filters match. */
  stats(query: TLandedCostListQuery) {
    const status = (value: ELandedCostStatus) =>
      countWhere(`"landedCost"."status" = '${value}'`);
    return this.entity.stats(
      query,
      {
        draft: status(ELandedCostStatus.DRAFT),
        posted: status(ELandedCostStatus.POSTED),
        cancelled: status(ELandedCostStatus.CANCELLED),
      },
      { access: [] },
    );
  }

  get(id: string): Promise<ILandedCost> {
    return this.entity.require(id, {
      access: [],
      _relations: [
        "goodsReceipt",
        "purchase",
        "charges",
        "allocations",
        "allocations.product",
      ],
    }) as Promise<ILandedCost>;
  }

  /**
   * The posted documents charges can be put on: goods receipts, and purchase
   * bills that received their own goods. The latest hundred of each.
   */
  async targets(): Promise<ILandedCostTarget[]> {
    const page = { page: 1, limit: 100 } as const;
    const [receipts, bills] = await Promise.all([
      this.goodsReceipts.list({
        ...page,
        status: EGoodsReceiptStatus.POSTED,
      } as Parameters<GoodsReceiptsService["list"]>[0]),
      this.purchases.list({
        ...page,
        status: EPurchaseStatus.POSTED,
      } as Parameters<PurchasesService["list"]>[0]),
    ]);
    return [
      ...receipts.data.map(
        (row): ILandedCostTarget => ({
          id: row.id,
          kind: "goodsReceipt",
          documentNo: row.documentNo,
          date: row.documentDate,
          supplierName: row.supplier?.name ?? null,
        }),
      ),
      ...bills.data
        .filter((row) => row.receivesStock)
        .map(
          (row): ILandedCostTarget => ({
            id: row.id,
            kind: "purchase",
            documentNo: row.documentNo,
            date: row.purchaseDate,
            supplierName: row.supplier?.name ?? null,
          }),
        ),
    ];
  }

  /** Saved as a draft — nothing is added to cost until `post`. */
  async create(input: TCreateLandedCostData): Promise<TCreateLandedCostResponse> {
    await this.requireLandedCost();
    const target = this.targetOf(input.goodsReceiptId, input.purchaseId);
    await this.targetLines(target);

    const row = await this.entityService
      .getManager(LandedCostEntity)
      .transaction(async (manager) => {
        const created = await this.entity.create(
          {
            documentNo: await this.numbers.next(
              NUMBER_SERIES.LANDED_COST,
              manager,
            ),
            costDate: input.costDate ?? new Date(),
            ...target,
            method: input.method ?? ELandedCostMethod.VALUE,
            ...documentCurrency(input),
            totalAmount: this.totalOf(input.charges),
            status: ELandedCostStatus.DRAFT,
            notes: input.notes ?? null,
          },
          undefined,
          manager,
        );
        await this.saveCharges(created.id, input.charges, manager);
        return created;
      });

    this.logger.log(`Landed cost created: ${row.id}`);
    return { message: "Landed cost saved as a draft", id: row.id };
  }

  /** A draft only — a posted one is changed by cancelling it. */
  async update(
    id: string,
    input: TUpdateLandedCostData,
  ): Promise<TCreateLandedCostResponse> {
    await this.requireLandedCost();
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "edited");

    // Naming either document replaces the pair — it is one or the other.
    const retargeted =
      input.goodsReceiptId !== undefined || input.purchaseId !== undefined;
    const target = retargeted
      ? this.targetOf(input.goodsReceiptId, input.purchaseId)
      : null;
    if (target) await this.targetLines(target);

    await this.entityService
      .getManager(LandedCostEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "edited");

        if (target) Object.assign(row, target);
        Object.assign(row, mergeDocumentCurrency(row, input));
        if (input.costDate !== undefined) row.costDate = input.costDate;
        if (input.method !== undefined) row.method = input.method;
        if (input.notes !== undefined) row.notes = input.notes ?? null;
        if (input.charges) {
          await manager
            .getRepository(LandedCostChargeEntity)
            .delete({ landedCostId: id });
          await this.saveCharges(id, input.charges, manager);
          row.totalAmount = this.totalOf(input.charges);
        }
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Landed cost updated: ${id}`);
    return { message: "Landed cost updated successfully", id };
  }

  /**
   * Shares the charges over the received lines and adds each share to what
   * that product's stock cost. Goods that have already left stock cannot
   * carry a cost, so only the part of a share that matches what is still on
   * hand is added — the allocation records both figures.
   */
  async post(id: string): Promise<IMessageResponse> {
    await this.requireLandedCost();
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "posted");
    const lines = await this.targetLines(existing);

    await this.entityService
      .getManager(LandedCostEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "posted");

        // Stock is valued in the base currency, whatever the charges are in.
        const total = roundMoney(requireBaseRate(row).times(row.totalAmount));
        const shares = distributeCharges(total, lines, row.method);

        for (const [index, line] of lines.entries()) {
          const share = shares[index] ?? 0;
          const added = await this.ledger.revalue(manager, {
            productId: line.productId,
            warehouseId: line.warehouseId,
            type: EInventoryMovementType.LANDED_COST,
            value: share,
            forQuantity: line.quantity,
            documentType: DOCUMENT_TYPE,
            documentNo: row.documentNo,
            referenceId: row.id,
            occurredAt: row.costDate,
          });
          await this.entityService.create(
            LandedCostAllocationEntity,
            {
              landedCostId: row.id,
              productId: line.productId,
              warehouseId: line.warehouseId,
              quantity: dec(line.quantity).toNumber(),
              allocatedAmount: share,
              capitalisedAmount: added.value,
            },
            undefined,
            manager,
          );
        }

        row.status = ELandedCostStatus.POSTED;
        row.postedAt = new Date();
        row.postedByUserId = RequestContext.get("userId") ?? null;
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Landed cost posted: ${id}`);
    return { message: "Landed cost posted and added to stock cost" };
  }

  /** Takes back off stock cost whatever posting added. */
  async cancel(id: string, input: TCancelLandedCostData): Promise<IMessageResponse> {
    await this.entity.require(id, { access: [] });

    await this.entityService
      .getManager(LandedCostEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        if (row.status !== ELandedCostStatus.POSTED) {
          throw new BadRequestException(
            "Only a posted landed cost can be cancelled",
          );
        }

        const allocations = await manager
          .getRepository(LandedCostAllocationEntity)
          .find({ where: { landedCostId: id }, order: { createdAt: "ASC" } });
        for (const allocation of allocations) {
          if (dec(allocation.capitalisedAmount).lte(0)) continue;
          await this.ledger.revalue(manager, {
            productId: allocation.productId,
            warehouseId: allocation.warehouseId,
            type: EInventoryMovementType.LANDED_COST,
            value: -allocation.capitalisedAmount,
            forQuantity: allocation.quantity,
            documentType: DOCUMENT_TYPE,
            documentNo: row.documentNo,
            referenceId: row.id,
            notes: `Cancelled: ${input.reason}`,
          });
        }

        row.status = ELandedCostStatus.CANCELLED;
        row.cancelledAt = new Date();
        row.cancelledByUserId = RequestContext.get("userId") ?? null;
        row.cancelReason = input.reason;
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Landed cost cancelled: ${id}`);
    return { message: "Landed cost cancelled and taken off stock cost" };
  }

  /** Drafts only — a posted or cancelled one is part of the record. */
  async remove(id: string): Promise<IMessageResponse> {
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "deleted");
    await this.entity.softDelete(id, undefined, { access: [] });
    return { message: "Landed cost deleted successfully" };
  }

  // ── Internals ───────────────────────────────────────────────────────────

  /** Landed cost is its own switch in the inventory settings. */
  private async requireLandedCost(): Promise<void> {
    const settings = await this.inventorySettings.requireEnabled();
    if (!settings.landedCost) {
      throw new BadRequestException(
        "Landed cost is off for this business — turn it on in the inventory settings to use it",
      );
    }
  }

  /** Exactly one of a goods receipt or a purchase bill. */
  private targetOf(
    goodsReceiptId: string | null | undefined,
    purchaseId: string | null | undefined,
  ): TTarget {
    if (Boolean(goodsReceiptId) === Boolean(purchaseId)) {
      throw new BadRequestException(
        "Choose the goods the charges are on — one goods receipt or one purchase bill",
      );
    }
    return {
      goodsReceiptId: goodsReceiptId ?? null,
      purchaseId: purchaseId ?? null,
    };
  }

  /**
   * The received lines of the document the charges are on — checked on the
   * way: it has to be posted, and to have actually received goods.
   */
  private async targetLines(target: TTarget): Promise<TTargetLine[]> {
    if (target.goodsReceiptId) {
      const receipt = await this.goodsReceipts.get(target.goodsReceiptId);
      if (receipt.status !== EGoodsReceiptStatus.POSTED) {
        throw new BadRequestException(
          `Goods receipt ${receipt.documentNo} is not posted — charges go on goods that are in stock`,
        );
      }
      return (receipt.items ?? [])
        .filter((item) => item.acceptedQty > 0)
        .map((item) => ({
          productId: item.productId,
          productName: item.product?.name ?? item.productId,
          warehouseId: receipt.warehouseId,
          quantity: toBaseQuantity(item.acceptedQty, item.unitFactor),
          // A receipt's rate is already in the base currency.
          value: roundMoney(dec(item.acceptedQty).times(item.unitCost)),
          unitWeight: item.product?.weight ?? null,
        }));
    }

    const bill = await this.purchases.get(target.purchaseId as string);
    if (bill.status !== EPurchaseStatus.POSTED) {
      throw new BadRequestException(
        `Purchase ${bill.documentNo} is not posted — charges go on goods that are in stock`,
      );
    }
    if (!bill.receivesStock || !bill.warehouseId) {
      throw new BadRequestException(
        `Purchase invoice ${bill.documentNo} did not receive goods itself — put the charges on its goods receipt`,
      );
    }
    const toBase = requireBaseRate(bill);
    return (bill.items ?? []).map((item) => ({
      productId: item.productId,
      productName: item.product?.name ?? item.productId,
      warehouseId: bill.warehouseId as string,
      quantity: toBaseQuantity(item.quantity, item.unitFactor),
      value: roundMoney(toBase.times(item.lineSubtotal)),
      unitWeight: item.product?.weight ?? null,
    }));
  }

  private totalOf(charges: TLandedCostChargeInput[]): number {
    return roundMoney(
      charges.reduce((sum, charge) => sum.plus(charge.amount), dec(0)),
    ).toNumber();
  }

  private assertDraft(row: LandedCostEntity, verb: string): void {
    if (row.status !== ELandedCostStatus.DRAFT) {
      throw new BadRequestException(
        `Only a draft landed cost can be ${verb} — this one is ${row.status.toLowerCase()}`,
      );
    }
  }

  /** The document row, held until the transaction ends. */
  private lock(id: string, manager: EntityManager): Promise<LandedCostEntity> {
    return manager.getRepository(LandedCostEntity).findOneOrFail({
      where: { id },
      lock: { mode: "pessimistic_write" },
    });
  }

  private stampUpdate(row: LandedCostEntity): void {
    const userId = RequestContext.get("userId");
    if (userId) row.updatedByUserId = userId;
  }

  private async saveCharges(
    landedCostId: string,
    charges: TLandedCostChargeInput[],
    manager: EntityManager,
  ): Promise<void> {
    for (const charge of charges) {
      await this.entityService.create(
        LandedCostChargeEntity,
        {
          landedCostId,
          type: charge.type,
          description: charge.description ?? null,
          amount: roundMoney(charge.amount).toNumber(),
        },
        undefined,
        manager,
      );
    }
  }
}
