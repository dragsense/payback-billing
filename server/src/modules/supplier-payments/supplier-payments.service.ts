import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import {
  EPermissionExtraAction,
  EResource,
  ESupplierPaymentMethod,
  ESupplierPaymentStatus,
  filtersFromListSchema,
  supplierPaymentListQuerySchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type ISupplierPayment,
  type TAllocateSupplierPaymentData,
  type TCancelSupplierPaymentData,
  type TCreateSupplierPaymentData,
  type TCreateSupplierPaymentResponse,
  type TSupplierPaymentAllocationInput,
  type TSupplierPaymentListQuery,
  type TUpdateSupplierPaymentData,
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
import { CashAccountsService } from "../cash-accounts";
import { dec, roundMoney } from "../inventory-movements";
import { NUMBER_SERIES, NumberSeriesService } from "../number-series";
import { PurchasesService } from "../purchases";
import {
  documentCurrency,
  mergeDocumentCurrency,
} from "../purchases/lib/document-currency";
import { SuppliersService } from "../suppliers";
import {
  SupplierPaymentAllocationEntity,
  SupplierPaymentEntity,
} from "./entities";
import { allocatePayment, settlementValue } from "./lib/payment-allocation";

export const SUPPLIER_PAYMENT_QUERY: EntityQueryConfig = {
  alias: "supplierPayment",
  searchable: ["documentNo", "chequeNo", "reference", "notes"],
  sortable: ["createdAt", "updatedAt", "paymentDate", "documentNo", "amount"],
  defaultSort: { field: "paymentDate", order: "DESC" },
  filters: filtersFromListSchema(supplierPaymentListQuerySchema),
};

/** A `date` column takes the day, not the moment. */
const toDateOnly = (value: Date | null | undefined): string | null =>
  value ? value.toISOString().slice(0, 10) : null;

@Injectable()
export class SupplierPaymentsService implements OnModuleInit {
  private readonly logger = new Logger(SupplierPaymentsService.name);
  private readonly entity: IBoundEntityService<SupplierPaymentEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly suppliers: SuppliersService,
    private readonly purchases: PurchasesService,
    private readonly numbers: NumberSeriesService,
    private readonly cashAccounts: CashAccountsService,
  ) {
    this.entity = this.entityService.bind(
      SupplierPaymentEntity,
      SUPPLIER_PAYMENT_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.SUPPLIER_PAYMENTS, {
      extraActions: [
        EPermissionExtraAction.POST,
        EPermissionExtraAction.CANCEL,
      ],
    });
    ActivityLogRegistry.register({
      module: "supplier-payments",
      endpoints: ["/api/supplier-payments"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  list(
    query: TSupplierPaymentListQuery,
  ): Promise<IPaginatedResponse<ISupplierPayment>> {
    return this.entity.list(
      { ...query, _relations: query._relations ?? ["supplier"] },
      { access: [] },
    ) as Promise<IPaginatedResponse<ISupplierPayment>>;
  }

  /** The list page's figures, over the payments its filters match. */
  stats(query: TSupplierPaymentListQuery) {
    const status = (value: ESupplierPaymentStatus) =>
      countWhere(`"supplierPayment"."status" = '${value}'`);
    return this.entity.stats(
      query,
      {
        draft: status(ESupplierPaymentStatus.DRAFT),
        posted: status(ESupplierPaymentStatus.POSTED),
        cancelled: status(ESupplierPaymentStatus.CANCELLED),
      },
      { access: [] },
    );
  }

  get(id: string): Promise<ISupplierPayment> {
    return this.entity.require(id, {
      access: [],
      _relations: ["supplier", "allocations", "allocations.purchase"],
    }) as Promise<ISupplierPayment>;
  }

  /** Saved as a draft — no invoice is settled until `post`. */
  async create(
    input: TCreateSupplierPaymentData,
  ): Promise<TCreateSupplierPaymentResponse> {
    // A blocked supplier can still be paid what it is owed.
    const supplier = await this.suppliers.get(input.supplierId);
    this.assertMethodDetails(input.method, input.chequeNo);
    const total = settlementValue(input.amount, input.withholdingTaxAmount ?? 0);
    this.assertSomethingPaid(total);
    const money = documentCurrency(input);
    await this.cashAccounts.requireFor(input.cashAccountId, money.currency);
    const split = await this.checkAllocations(
      supplier.id,
      total,
      input.allocations ?? [],
      money.currency,
    );

    const row = await this.entityService
      .getManager(SupplierPaymentEntity)
      .transaction(async (manager) => {
        const created = await this.entity.create(
          {
            documentNo: await this.numbers.next(
              NUMBER_SERIES.SUPPLIER_PAYMENT,
              manager,
            ),
            supplierId: supplier.id,
            ...money,
            paymentDate: input.paymentDate ?? new Date(),
            method: input.method ?? ESupplierPaymentMethod.CASH,
            chequeNo: input.chequeNo ?? null,
            chequeDate: toDateOnly(input.chequeDate),
            reference: input.reference ?? null,
            amount: roundMoney(input.amount).toNumber(),
            cashAccountId: input.cashAccountId ?? null,
            withholdingTaxRate: input.withholdingTaxRate ?? 0,
            withholdingTaxAmount: roundMoney(
              input.withholdingTaxAmount ?? 0,
            ).toNumber(),
            allocatedAmount: split.allocated,
            unallocatedAmount: split.unallocated,
            status: ESupplierPaymentStatus.DRAFT,
            notes: input.notes ?? null,
          },
          undefined,
          manager,
        );
        await this.saveAllocations(created.id, input.allocations ?? [], manager);
        return created;
      });

    this.logger.log(`Supplier payment created: ${row.id}`);
    return { message: "Payment saved as a draft", id: row.id };
  }

  /** A draft only — a posted payment is changed by cancelling it. */
  async update(
    id: string,
    input: TUpdateSupplierPaymentData,
  ): Promise<TCreateSupplierPaymentResponse> {
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "edited");
    const supplierId = input.supplierId ?? existing.supplierId;
    const money = mergeDocumentCurrency(existing, input);
    // Invoices in the old currency are not this payment's to settle either.
    if (money.currency !== existing.currency && !input.allocations) {
      throw new BadRequestException(
        "Send the allocations again when changing the currency",
      );
    }
    if (supplierId !== existing.supplierId) {
      await this.suppliers.get(supplierId);
      // Another supplier's invoices are not this payment's to settle.
      if (!input.allocations) {
        throw new BadRequestException(
          "Send the allocations again when changing the supplier",
        );
      }
    }

    const method = input.method ?? existing.method;
    this.assertMethodDetails(
      method,
      input.chequeNo === undefined ? existing.chequeNo : input.chequeNo,
    );
    const amount = input.amount ?? existing.amount;
    const withheld = input.withholdingTaxAmount ?? existing.withholdingTaxAmount;
    const cashAccountId =
      input.cashAccountId === undefined
        ? existing.cashAccountId
        : input.cashAccountId;
    if (!cashAccountId) {
      throw new BadRequestException(
        "Select a cash or bank account before saving the payment",
      );
    }
    await this.cashAccounts.requireFor(cashAccountId, money.currency);
    const total = settlementValue(amount, withheld);
    this.assertSomethingPaid(total);

    await this.entityService
      .getManager(SupplierPaymentEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "edited");

        const allocations: TSupplierPaymentAllocationInput[] =
          input.allocations ??
          (await this.allocationsOf(id, manager)).map((allocation) => ({
            purchaseId: allocation.purchaseId,
            amount: allocation.amount,
          }));
        const split = await this.checkAllocations(
          supplierId,
          total,
          allocations,
          money.currency,
        );

        row.supplierId = supplierId;
        Object.assign(row, money);
        row.method = method;
        row.amount = roundMoney(amount).toNumber();
        row.cashAccountId = cashAccountId;
        row.withholdingTaxAmount = roundMoney(withheld).toNumber();
        if (input.withholdingTaxRate !== undefined) {
          row.withholdingTaxRate = input.withholdingTaxRate;
        }
        if (input.paymentDate !== undefined) row.paymentDate = input.paymentDate;
        if (input.chequeNo !== undefined) row.chequeNo = input.chequeNo ?? null;
        if (input.chequeDate !== undefined) {
          row.chequeDate = toDateOnly(input.chequeDate);
        }
        if (input.reference !== undefined) row.reference = input.reference ?? null;
        if (input.notes !== undefined) row.notes = input.notes ?? null;
        row.allocatedAmount = split.allocated;
        row.unallocatedAmount = split.unallocated;

        if (input.allocations) {
          await manager
            .getRepository(SupplierPaymentAllocationEntity)
            .delete({ supplierPaymentId: id });
          await this.saveAllocations(id, input.allocations, manager);
        }
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Supplier payment updated: ${id}`);
    return { message: "Payment updated successfully", id };
  }

  /**
   * Makes the payment final: each invoice it names is paid by its allocation.
   * Checked again here, under lock — an invoice may have been paid by another
   * payment since the draft was saved.
   */
  async post(id: string): Promise<IMessageResponse> {
    await this.entity.require(id, { access: [] });

    await this.entityService
      .getManager(SupplierPaymentEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "posted");
        if (!row.cashAccountId) {
          throw new BadRequestException(
            "Select a cash or bank account before posting the payment",
          );
        }
        await this.cashAccounts.requireFor(row.cashAccountId, row.currency);

        const allocations = await this.allocationsOf(id, manager);
        const split = await this.settle(
          manager,
          row.supplierId,
          settlementValue(row.amount, row.withholdingTaxAmount),
          allocations,
          row.currency,
        );

        row.allocatedAmount = split.allocated;
        row.unallocatedAmount = split.unallocated;
        row.status = ESupplierPaymentStatus.POSTED;
        row.postedAt = new Date();
        row.postedByUserId = RequestContext.get("userId") ?? null;
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Supplier payment posted: ${id}`);
    return { message: "Payment posted successfully" };
  }

  /**
   * Sets more of a posted payment's advance against invoices — the advance
   * was paid first, and the invoice it was for arrived afterwards.
   */
  async allocate(
    id: string,
    input: TAllocateSupplierPaymentData,
  ): Promise<IMessageResponse> {
    await this.entity.require(id, { access: [] });

    await this.entityService
      .getManager(SupplierPaymentEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        if (row.status !== ESupplierPaymentStatus.POSTED) {
          throw new BadRequestException(
            "Only a posted payment has an advance to allocate",
          );
        }

        // An invoice this payment already part-paid gets more on the same line.
        const existing = new Map(
          (await this.allocationsOf(id, manager)).map((a) => [a.purchaseId, a]),
        );
        const split = await this.settle(
          manager,
          row.supplierId,
          row.unallocatedAmount,
          input.allocations,
          row.currency,
        );
        for (const allocation of input.allocations) {
          const current = existing.get(allocation.purchaseId);
          if (current) {
            current.amount = roundMoney(
              dec(current.amount).plus(allocation.amount),
            ).toNumber();
            await manager.save(current);
          } else {
            await this.saveAllocations(id, [allocation], manager);
          }
        }

        row.allocatedAmount = roundMoney(
          dec(row.allocatedAmount).plus(split.allocated),
        ).toNumber();
        row.unallocatedAmount = split.unallocated;
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Supplier payment allocated: ${id}`);
    return { message: "Advance allocated successfully" };
  }

  /** Reverses a posted payment: every invoice it paid is owed again. */
  async cancel(
    id: string,
    input: TCancelSupplierPaymentData,
  ): Promise<IMessageResponse> {
    await this.entity.require(id, { access: [] });

    await this.entityService
      .getManager(SupplierPaymentEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        if (row.status !== ESupplierPaymentStatus.POSTED) {
          throw new BadRequestException("Only a posted payment can be cancelled");
        }

        const allocations = await this.allocationsOf(id, manager);
        const invoices = await this.purchases.lockForPayment(
          manager,
          row.supplierId,
          allocations.map((allocation) => allocation.purchaseId),
        );
        for (const allocation of allocations) {
          const invoice = invoices.get(allocation.purchaseId);
          if (invoice) {
            await this.purchases.addPaid(
              manager,
              invoice,
              dec(allocation.amount).negated(),
            );
          }
        }

        row.status = ESupplierPaymentStatus.CANCELLED;
        row.cancelledAt = new Date();
        row.cancelledByUserId = RequestContext.get("userId") ?? null;
        row.cancelReason = input.reason;
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Supplier payment cancelled: ${id}`);
    return { message: "Payment cancelled — its invoices are owed again" };
  }

  /** Drafts only — a posted or cancelled payment is part of the record. */
  async remove(id: string): Promise<IMessageResponse> {
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "deleted");
    await this.entity.softDelete(id, undefined, { access: [] });
    return { message: "Payment deleted successfully" };
  }

  // ── Internals ───────────────────────────────────────────────────────────

  /**
   * Checks allocations against what is owed right now, without changing
   * anything — for saving a draft.
   */
  private async checkAllocations(
    supplierId: string,
    available: ReturnType<typeof settlementValue>,
    allocations: TSupplierPaymentAllocationInput[],
    currency: string,
  ): Promise<{ allocated: number; unallocated: number }> {
    const outstanding = new Map(
      (await this.purchases.outstanding(supplierId, currency)).map((row) => [
        row.id,
        row,
      ]),
    );
    const split = allocatePayment(
      available,
      allocations.map((allocation) => {
        const invoice = outstanding.get(allocation.purchaseId);
        if (!invoice) {
          throw new BadRequestException(
            `One or more invoices are not unpaid ${currency} purchase invoices of this supplier`,
          );
        }
        return {
          purchaseId: invoice.id,
          documentNo: invoice.documentNo,
          amount: allocation.amount,
          outstanding: invoice.outstandingAmount,
        };
      }),
    );
    return {
      allocated: split.allocated.toNumber(),
      unallocated: split.unallocated.toNumber(),
    };
  }

  /** Checks allocations under lock and pays the invoices they name. */
  private async settle(
    manager: EntityManager,
    supplierId: string,
    available: Parameters<typeof allocatePayment>[0],
    allocations: { purchaseId: string; amount: number }[],
    currency: string,
  ): Promise<{ allocated: number; unallocated: number }> {
    const invoices = await this.purchases.lockForPayment(
      manager,
      supplierId,
      allocations.map((allocation) => allocation.purchaseId),
      currency,
    );
    const split = allocatePayment(
      available,
      allocations.map((allocation) => {
        const invoice = invoices.get(allocation.purchaseId)!;
        return {
          purchaseId: invoice.id,
          documentNo: invoice.documentNo,
          amount: allocation.amount,
          outstanding: dec(invoice.totalAmount).minus(invoice.paidAmount),
        };
      }),
    );
    for (const allocation of allocations) {
      await this.purchases.addPaid(
        manager,
        invoices.get(allocation.purchaseId)!,
        allocation.amount,
      );
    }
    return {
      allocated: split.allocated.toNumber(),
      unallocated: split.unallocated.toNumber(),
    };
  }

  private assertSomethingPaid(total: ReturnType<typeof settlementValue>): void {
    if (total.lte(0)) {
      throw new BadRequestException("A payment needs an amount above zero");
    }
  }

  /** A cheque is identified by its number. */
  private assertMethodDetails(
    method: ESupplierPaymentMethod | undefined,
    chequeNo: string | null | undefined,
  ): void {
    if (
      (method === ESupplierPaymentMethod.CHEQUE ||
        method === ESupplierPaymentMethod.CHECK) &&
      !chequeNo?.trim()
    ) {
      throw new BadRequestException("Give the cheque number for a cheque payment");
    }
  }

  private assertDraft(row: SupplierPaymentEntity, verb: string): void {
    if (row.status !== ESupplierPaymentStatus.DRAFT) {
      throw new BadRequestException(
        `Only a draft payment can be ${verb} — this one is ${row.status.toLowerCase()}`,
      );
    }
  }

  /** The payment row, held until the transaction ends. */
  private lock(
    id: string,
    manager: EntityManager,
  ): Promise<SupplierPaymentEntity> {
    return manager.getRepository(SupplierPaymentEntity).findOneOrFail({
      where: { id },
      lock: { mode: "pessimistic_write" },
    });
  }

  private allocationsOf(
    supplierPaymentId: string,
    manager: EntityManager,
  ): Promise<SupplierPaymentAllocationEntity[]> {
    return manager.getRepository(SupplierPaymentAllocationEntity).find({
      where: { supplierPaymentId },
      order: { createdAt: "ASC" },
    });
  }

  private stampUpdate(row: SupplierPaymentEntity): void {
    const userId = RequestContext.get("userId");
    if (userId) row.updatedByUserId = userId;
  }

  private async saveAllocations(
    supplierPaymentId: string,
    allocations: TSupplierPaymentAllocationInput[],
    manager: EntityManager,
  ): Promise<void> {
    for (const allocation of allocations) {
      await this.entityService.create(
        SupplierPaymentAllocationEntity,
        {
          supplierPaymentId,
          purchaseId: allocation.purchaseId,
          amount: roundMoney(allocation.amount).toNumber(),
        },
        undefined,
        manager,
      );
    }
  }
}
