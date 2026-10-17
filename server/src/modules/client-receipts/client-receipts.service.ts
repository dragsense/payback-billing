import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import {
  EClientReceiptStatus,
  ECompanyType,
  EPaymentMethod,
  EPermissionExtraAction,
  EResource,
  clientReceiptListQuerySchema,
  filtersFromListSchema,
  type IClientReceipt,
  type IClientReceiptCollectedSummary,
  type IMessageResponse,
  type IPaginatedResponse,
  type TAllocateClientReceiptData,
  type TCancelClientReceiptData,
  type TClientReceiptAllocationInput,
  type TClientReceiptListQuery,
  type TClientAdvancesQuery,
  type TClientReceiptCollectedQuery,
  type TCreateClientReceiptData,
  type TCreateClientReceiptResponse,
  type TRefundClientReceiptData,
  type TUpdateClientReceiptData,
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
import { BillingsService } from "../billings";
import { CompaniesService } from "../companies";
import { CashAccountsService } from "../cash-accounts";
import { dec, roundMoney, type TDecimalInput } from "../inventory-movements";
import {
  DocumentPrintService,
  partyOf,
  printDate,
  type TPrintInput,
} from "../document-print";
import { NUMBER_SERIES, NumberSeriesService } from "../number-series";
import {
  documentCurrency,
  mergeDocumentCurrency,
} from "../purchases/lib/document-currency";
import { SalesSettingsService } from "../settings";
import { allocatePayment } from "../supplier-payments";
import {
  ClientReceiptAllocationEntity,
  ClientReceiptEntity,
  ClientReceiptRefundEntity,
} from "./entities";

export const CLIENT_RECEIPT_QUERY: EntityQueryConfig = {
  alias: "clientReceipt",
  searchable: ["documentNo", "chequeNo", "reference", "notes"],
  sortable: ["createdAt", "updatedAt", "receiptDate", "documentNo", "amount"],
  defaultSort: { field: "receiptDate", order: "DESC" },
  filters: filtersFromListSchema(clientReceiptListQuerySchema),
};

/** A `date` column takes the day, not the moment. */
const toDateOnly = (value: Date | null | undefined): string | null =>
  value ? value.toISOString().slice(0, 10) : null;

type TSplit = { allocated: number; unallocated: number };

/**
 * Money received from clients. A receipt is saved as a draft, and posting it
 * settles the invoices it names — through the same path a payment recorded on
 * the invoice takes, so an invoice's paid amount and status mean the same
 * thing whichever way it was paid.
 */
@Injectable()
export class ClientReceiptsService implements OnModuleInit {
  private readonly logger = new Logger(ClientReceiptsService.name);
  private readonly entity: IBoundEntityService<ClientReceiptEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly companies: CompaniesService,
    private readonly billings: BillingsService,
    private readonly numbers: NumberSeriesService,
    private readonly cashAccounts: CashAccountsService,
    private readonly print: DocumentPrintService,
    private readonly salesSettings: SalesSettingsService,
  ) {
    this.entity = this.entityService.bind(
      ClientReceiptEntity,
      CLIENT_RECEIPT_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.CLIENT_RECEIPTS, {
      extraActions: [
        EPermissionExtraAction.POST,
        EPermissionExtraAction.CANCEL,
        EPermissionExtraAction.REFUND,
      ],
    });
    ActivityLogRegistry.register({
      module: "client-receipts",
      endpoints: ["/api/client-receipts"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  list(
    query: TClientReceiptListQuery,
  ): Promise<IPaginatedResponse<IClientReceipt>> {
    return this.entity.list(
      { ...query, _relations: query._relations ?? ["company"] },
      { access: [] },
    ) as Promise<IPaginatedResponse<IClientReceipt>>;
  }

  /** The list page's figures, over the receipts its filters match. */
  stats(query: TClientReceiptListQuery) {
    const status = (value: EClientReceiptStatus) =>
      countWhere(`"clientReceipt"."status" = '${value}'`);
    return this.entity.stats(
      query,
      {
        draft: status(EClientReceiptStatus.DRAFT),
        posted: status(EClientReceiptStatus.POSTED),
        cancelled: status(EClientReceiptStatus.CANCELLED),
      },
      { access: [] },
    );
  }

  /**
   * What one user collected, per currency, in a date window (default: the
   * last 30 days) — the posted receipts they took. `collectedByUserId` is
   * stamped with whoever posts a receipt.
   */
  async collectedSummary(
    userId: string,
    query: TClientReceiptCollectedQuery,
  ): Promise<IClientReceiptCollectedSummary> {
    const toDate = query.to ? new Date(query.to) : new Date();
    const fromDate = query.from
      ? new Date(query.from)
      : new Date(toDate.getTime() - 30 * 24 * 60 * 60 * 1000);

    const qb = await this.entity.query(undefined, { access: [] });
    const rows = await qb
      .andWhere(`"clientReceipt"."status" = :status`, {
        status: EClientReceiptStatus.POSTED,
      })
      .andWhere(`"clientReceipt"."collectedByUserId" = :userId`, { userId })
      .andWhere(`"clientReceipt"."receiptDate" >= :fromDate`, { fromDate })
      .andWhere(`"clientReceipt"."receiptDate" <= :toDate`, { toDate })
      .select(`"clientReceipt"."currency"`, "currency")
      .addSelect(`SUM("clientReceipt"."amount")`, "totalCollected")
      .addSelect(`COUNT("clientReceipt"."id")`, "totalCount")
      .groupBy(`"clientReceipt"."currency"`)
      .orderBy(`"clientReceipt"."currency"`)
      .getRawMany<{
        currency: string | null;
        totalCollected: string;
        totalCount: string;
      }>();

    const collectedByCurrency = rows.map((row) => ({
      currency: row.currency ?? "UNKNOWN",
      totalCollected: Math.round(Number(row.totalCollected) * 100) / 100,
      totalCount: Number(row.totalCount),
    }));
    return {
      collectedByCurrency,
      totalCount: collectedByCurrency.reduce(
        (sum, item) => sum + item.totalCount,
        0,
      ),
    };
  }

  /**
   * The client's posted receipts that still hold an advance, oldest first —
   * what the Pay and new-receipt forms offer to apply before new money is
   * taken.
   */
  async advances(query: TClientAdvancesQuery): Promise<IClientReceipt[]> {
    const qb = await this.entity.query(undefined, { access: [] });
    qb.andWhere(`"clientReceipt"."companyId" = :companyId`, {
      companyId: query.companyId,
    })
      .andWhere(`"clientReceipt"."status" = :status`, {
        status: EClientReceiptStatus.POSTED,
      })
      .andWhere(`"clientReceipt"."unallocatedAmount" > 0`);
    if (query.currency) {
      qb.andWhere(`"clientReceipt"."currency" = :currency`, {
        currency: query.currency,
      });
    }
    return qb
      .orderBy("clientReceipt.receiptDate", "ASC")
      .addOrderBy("clientReceipt.createdAt", "ASC")
      .take(50)
      .getMany() as Promise<IClientReceipt[]>;
  }

  get(id: string): Promise<IClientReceipt> {
    return this.entity.require(id, {
      access: [],
      _relations: [
        "company",
        "allocations",
        "allocations.billing",
        "refunds",
        "documents",
      ],
    }) as Promise<IClientReceipt>;
  }

  /** Saved as a draft — no invoice is settled until `post`. */
  async create(
    input: TCreateClientReceiptData,
  ): Promise<TCreateClientReceiptResponse> {
    await this.salesSettings.requireEnabled("clientReceipts");
    await this.assertClientCompany(input.companyId);
    this.assertMethodDetails(input.method, input.chequeNo);
    const total = roundMoney(input.amount).toNumber();
    this.assertSomethingReceived(total);
    const money = documentCurrency(input);
    await this.cashAccounts.requireFor(input.cashAccountId, money.currency);
    const split = await this.checkAllocations(
      input.companyId,
      total,
      input.allocations ?? [],
      money.currency,
    );

    const row = await this.entityService
      .getManager(ClientReceiptEntity)
      .transaction(async (manager) => {
        const created = await this.entity.create(
          {
            documentNo: await this.numbers.next(
              NUMBER_SERIES.CLIENT_RECEIPT,
              manager,
            ),
            companyId: input.companyId,
            ...money,
            receiptDate: input.receiptDate ?? new Date(),
            method: input.method ?? EPaymentMethod.CASH,
            chequeNo: input.chequeNo ?? null,
            chequeDate: toDateOnly(input.chequeDate),
            reference: input.reference ?? null,
            amount: roundMoney(input.amount).toNumber(),
            cashAccountId: input.cashAccountId,
            allocatedAmount: split.allocated,
            unallocatedAmount: split.unallocated,
            status: EClientReceiptStatus.DRAFT,
            notes: input.notes ?? null,
          },
          undefined,
          manager,
        );
        await this.saveAllocations(created.id, input.allocations ?? [], manager);
        await this.attachDocuments(created.id, input.documentIds ?? [], manager);
        return created;
      });

    this.logger.log(`Client receipt created: ${row.id}`);
    return { message: "Receipt saved as a draft", id: row.id };
  }

  /** A draft only — a posted receipt is changed by cancelling it. */
  async update(
    id: string,
    input: TUpdateClientReceiptData,
  ): Promise<TCreateClientReceiptResponse> {
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "edited");
    const companyId = input.companyId ?? existing.companyId;
    const money = mergeDocumentCurrency(existing, input);
    // Invoices in the old currency are not this receipt's to settle either.
    if (money.currency !== existing.currency && !input.allocations) {
      throw new BadRequestException(
        "Send the allocations again when changing the currency",
      );
    }
    if (companyId !== existing.companyId) {
      await this.assertClientCompany(companyId);
      // Another client's invoices are not this receipt's to settle.
      if (!input.allocations) {
        throw new BadRequestException(
          "Send the allocations again when changing the client",
        );
      }
    }

    const method = input.method ?? existing.method;
    this.assertMethodDetails(
      method,
      input.chequeNo === undefined ? existing.chequeNo : input.chequeNo,
    );
    const amount = input.amount ?? existing.amount;
    const cashAccountId =
      input.cashAccountId === undefined
        ? existing.cashAccountId
        : input.cashAccountId;
    if (!cashAccountId) {
      throw new BadRequestException(
        "Select a cash or bank account before saving the receipt",
      );
    }
    await this.cashAccounts.requireFor(cashAccountId, money.currency);
    const total = roundMoney(amount).toNumber();
    this.assertSomethingReceived(total);

    await this.entityService
      .getManager(ClientReceiptEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "edited");

        const allocations: TClientReceiptAllocationInput[] =
          input.allocations ??
          (await this.allocationsOf(id, manager)).map((allocation) => ({
            billingId: allocation.billingId,
            amount: allocation.amount,
          }));
        const split = await this.checkAllocations(
          companyId,
          total,
          allocations,
          money.currency,
        );

        row.companyId = companyId;
        Object.assign(row, money);
        row.method = method;
        row.amount = roundMoney(amount).toNumber();
        row.cashAccountId = cashAccountId;
        if (input.receiptDate !== undefined) row.receiptDate = input.receiptDate;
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
            .getRepository(ClientReceiptAllocationEntity)
            .delete({ clientReceiptId: id });
          await this.saveAllocations(id, input.allocations, manager);
        }
        if (input.documentIds !== undefined) {
          await this.attachDocuments(id, input.documentIds, manager);
        }
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Client receipt updated: ${id}`);
    return { message: "Receipt updated successfully", id };
  }

  /**
   * Makes the receipt final: each invoice it names is paid by its allocation.
   * Checked again here, under lock — an invoice may have been paid some other
   * way since the draft was saved.
   */
  async post(id: string): Promise<IMessageResponse> {
    await this.salesSettings.requireEnabled("clientReceipts");
    await this.entity.require(id, { access: [] });

    const settled = await this.entityService
      .getManager(ClientReceiptEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        this.assertDraft(row, "posted");
        if (!row.cashAccountId) {
          throw new BadRequestException(
            "Select a cash or bank account before posting the receipt",
          );
        }
        await this.cashAccounts.requireFor(row.cashAccountId, row.currency);

        const allocations = await this.allocationsOf(id, manager);
        const collectedByUserId = RequestContext.get("userId") ?? null;
        const split = await this.settle(
          manager,
          row.companyId,
          roundMoney(row.amount).toNumber(),
          allocations,
          row.currency,
          row.documentNo,
        );

        row.allocatedAmount = split.allocated;
        row.unallocatedAmount = split.unallocated;
        row.status = EClientReceiptStatus.POSTED;
        row.postedAt = new Date();
        row.postedByUserId = collectedByUserId;
        row.collectedByUserId = collectedByUserId;
        this.stampUpdate(row);
        await manager.save(row);
        return allocations.map((allocation) => allocation.billingId);
      });

    // After the commit: an invoice now paid in full is announced as paid.
    await this.billings.announceSettled(settled);
    this.logger.log(`Client receipt posted: ${id}`);
    return { message: "Receipt posted successfully" };
  }

  /**
   * Sets more of a posted receipt's advance against invoices — the money came
   * first, and the invoice it was for was raised afterwards.
   */
  async allocate(
    id: string,
    input: TAllocateClientReceiptData,
  ): Promise<IMessageResponse> {
    await this.entity.require(id, { access: [] });

    await this.entityService
      .getManager(ClientReceiptEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        if (row.status !== EClientReceiptStatus.POSTED) {
          throw new BadRequestException(
            "Only a posted receipt has an advance to allocate",
          );
        }

        // An invoice this receipt already part-paid gets more on the same line.
        const existing = new Map(
          (await this.allocationsOf(id, manager)).map((a) => [a.billingId, a]),
        );
        const split = await this.settle(
          manager,
          row.companyId,
          row.unallocatedAmount,
          input.allocations,
          row.currency,
          row.documentNo,
        );
        for (const allocation of input.allocations) {
          const current = existing.get(allocation.billingId);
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
        await this.addDocuments(id, input.documentIds ?? [], manager);
      });

    await this.billings.announceSettled(
      input.allocations.map((allocation) => allocation.billingId),
    );
    this.logger.log(`Client receipt allocated: ${id}`);
    return { message: "Advance allocated successfully" };
  }

  /**
   * Pays part or all of a posted receipt's advance back to the client, out of
   * a cash account. The receipt is not edited — a refund document records the
   * money out, and the advance it still holds goes down by as much.
   */
  async refund(
    id: string,
    input: TRefundClientReceiptData,
  ): Promise<TCreateClientReceiptResponse> {
    await this.entity.require(id, { access: [] });
    const method = input.method ?? EPaymentMethod.CASH;
    this.assertMethodDetails(method, input.chequeNo);
    const amount = roundMoney(input.amount);

    const refundId = await this.entityService
      .getManager(ClientReceiptEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        if (row.status !== EClientReceiptStatus.POSTED) {
          throw new BadRequestException(
            "Only a posted receipt has an advance to refund",
          );
        }
        if (amount.greaterThan(row.unallocatedAmount)) {
          throw new BadRequestException(
            `Only ${roundMoney(row.unallocatedAmount).toFixed(2)} ${row.currency} of this receipt is still held as an advance`,
          );
        }
        await this.cashAccounts.requireFor(input.cashAccountId, row.currency);

        const refund = await this.entityService.create(
          ClientReceiptRefundEntity,
          {
            clientReceiptId: row.id,
            documentNo: await this.numbers.next(
              NUMBER_SERIES.CLIENT_REFUND,
              manager,
            ),
            refundDate: input.refundDate ?? new Date(),
            method,
            chequeNo: input.chequeNo ?? null,
            reference: input.reference ?? null,
            cashAccountId: input.cashAccountId,
            amount: amount.toNumber(),
            reason: input.reason,
          },
          undefined,
          manager,
        );

        row.refundedAmount = roundMoney(
          dec(row.refundedAmount).plus(amount),
        ).toNumber();
        row.unallocatedAmount = roundMoney(
          dec(row.unallocatedAmount).minus(amount),
        ).toNumber();
        this.stampUpdate(row);
        await manager.save(row);
        return refund.id;
      });

    this.logger.log(`Client receipt advance refunded: ${id} → ${refundId}`);
    return { message: "Advance refunded successfully", id: refundId };
  }

  /** Reverses a posted receipt: every invoice it paid is owed again. */
  async cancel(
    id: string,
    input: TCancelClientReceiptData,
  ): Promise<IMessageResponse> {
    await this.entity.require(id, { access: [] });

    await this.entityService
      .getManager(ClientReceiptEntity)
      .transaction(async (manager) => {
        const row = await this.lock(id, manager);
        if (row.status !== EClientReceiptStatus.POSTED) {
          throw new BadRequestException("Only a posted receipt can be cancelled");
        }
        // The money paid back has left the account; reversing the receipt
        // would take it out a second time.
        if (Number(row.refundedAmount) > 0) {
          throw new BadRequestException(
            "Part of this receipt has been refunded to the client — it can no longer be cancelled",
          );
        }

        const allocations = await this.allocationsOf(id, manager);
        const invoices = await this.billings.lockForPayment(
          manager,
          row.companyId,
          allocations.map((allocation) => allocation.billingId),
          row.currency,
        );
        for (const allocation of allocations) {
          const invoice = invoices.get(allocation.billingId);
          if (invoice) {
            await this.billings.recordPayment(
              manager,
              invoice,
              dec(allocation.amount).negated(),
              {
                source: "receipt",
                reference: row.documentNo,
              },
            );
          }
        }

        row.status = EClientReceiptStatus.CANCELLED;
        row.cancelledAt = new Date();
        row.cancelledByUserId = RequestContext.get("userId") ?? null;
        row.cancelReason = input.reason;
        this.stampUpdate(row);
        await manager.save(row);
      });

    this.logger.log(`Client receipt cancelled: ${id}`);
    return { message: "Receipt cancelled — its invoices are owed again" };
  }

  /** Drafts only — a posted or cancelled receipt is part of the record. */
  async remove(id: string): Promise<IMessageResponse> {
    const existing = await this.entity.require(id, { access: [] });
    this.assertDraft(existing, "deleted");
    await this.entity.softDelete(id, undefined, { access: [] });
    return { message: "Receipt deleted successfully" };
  }

  /** The receipt as a page to print — what the client is handed for their payment. */
  async printHtml(id: string): Promise<string> {
    return this.print.render((await this.printable(id)).doc);
  }

  /** Emails it to the other party, the printed page attached. */
  async sendEmail(id: string): Promise<IMessageResponse> {
    const { doc, recipient } = await this.printable(id);
    await this.print.send(doc, recipient);
    return { message: "Receipt emailed to the client" };
  }

  private async printable(
    id: string,
  ): Promise<{ doc: TPrintInput; recipient: { email: string | null; name: string | null } }> {
    const row = await this.entity.require(id, {
      access: [],
      _relations: ["allocations", "allocations.billing"],
    });
    const company = await this.companies.findById(row.companyId);
    const recipient = {
      email: company?.user?.email ?? null,
      name: company?.user?.firstName ?? company?.companyName ?? null,
    };
    const to = company ? partyOf(company) : { name: "" };
    return {
      recipient,
      doc: {
        kind: "Receipt",
        number: row.documentNo,
        currency: row.currency,
        toLabel: "Received from",
        to,
        details: [
          ["Date", printDate(row.receiptDate)],
          ["Method", row.method.replace(/_/g, " ")],
          ["Cheque no.", row.chequeNo],
          ["Reference", row.reference],
          ["Status", row.status],
        ],
        lineLabel: "Set against invoice",
        showQuantities: false,
        lines: (row.allocations ?? []).map((allocation) => ({
          description:
            allocation.billing?.invoiceRef ??
            allocation.billing?.title ??
            "Invoice",
          note: allocation.billing?.invoiceRef ? allocation.billing.title : null,
          amount: allocation.amount,
        })),
        totals: [
          ["Kept as advance", row.unallocatedAmount],
          ["Amount received", row.amount],
        ],
        sections: [["Notes", row.notes]],
      },
    };
  }

  // ── Internals ───────────────────────────────────────────────────────────

  /**
   * Checks allocations against what is owed right now, without changing
   * anything — for saving a draft.
   */
  private async checkAllocations(
    companyId: string,
    available: TDecimalInput,
    allocations: TClientReceiptAllocationInput[],
    currency: string,
  ): Promise<TSplit> {
    const outstanding = new Map(
      // Only the named invoices — a client may owe more than one fetch holds.
      (
        await this.billings.outstanding(
          companyId,
          currency,
          allocations.map((allocation) => allocation.billingId),
        )
      ).map((row) => [
        row.id,
        row,
      ]),
    );
    const split = allocatePayment(
      available,
      allocations.map((allocation) => {
        const invoice = outstanding.get(allocation.billingId);
        if (!invoice) {
          throw new BadRequestException(
            `One or more invoices are not unpaid ${currency} invoices of this client`,
          );
        }
        return {
          purchaseId: invoice.id,
          documentNo: invoice.invoiceRef ?? invoice.title,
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
    companyId: string,
    available: Parameters<typeof allocatePayment>[0],
    allocations: { billingId: string; amount: number }[],
    currency: string,
    receiptDocNo: string,
  ): Promise<TSplit> {
    const invoices = await this.billings.lockForPayment(
      manager,
      companyId,
      allocations.map((allocation) => allocation.billingId),
      currency,
    );
    const split = allocatePayment(
      available,
      allocations.map((allocation) => {
        const invoice = invoices.get(allocation.billingId)!;
        return {
          purchaseId: invoice.id,
          documentNo: invoice.invoiceRef ?? invoice.title,
          amount: allocation.amount,
          outstanding: dec(invoice.amount).minus(invoice.paidAmount ?? 0),
        };
      }),
    );
    for (const allocation of allocations) {
      await this.billings.recordPayment(
        manager,
        invoices.get(allocation.billingId)!,
        allocation.amount,
        {
          source: "receipt",
          reference: receiptDocNo,
        },
      );
    }
    return {
      allocated: split.allocated.toNumber(),
      unallocated: split.unallocated.toNumber(),
    };
  }

  /** A receipt is from a client — a buyer company of this business. */
  private async assertClientCompany(companyId: string): Promise<void> {
    const company = await this.companies.findById(companyId);
    if (!company || company.type !== ECompanyType.BUYER) {
      throw new BadRequestException("The selected client no longer exists");
    }
  }

  private assertSomethingReceived(total: number): void {
    if (!Number.isFinite(total) || total <= 0) {
      throw new BadRequestException("A receipt needs an amount above zero");
    }
  }

  /** A cheque is identified by its number. */
  private assertMethodDetails(
    method: EPaymentMethod | undefined,
    chequeNo: string | null | undefined,
  ): void {
    if (method === EPaymentMethod.CHECK && !chequeNo?.trim()) {
      throw new BadRequestException("Give the cheque number for a cheque receipt");
    }
  }

  private assertDraft(row: ClientReceiptEntity, verb: string): void {
    if (row.status !== EClientReceiptStatus.DRAFT) {
      throw new BadRequestException(
        `Only a draft receipt can be ${verb} — this one is ${row.status.toLowerCase()}`,
      );
    }
  }

  /** The receipt row, held until the transaction ends. */
  private lock(id: string, manager: EntityManager): Promise<ClientReceiptEntity> {
    return manager.getRepository(ClientReceiptEntity).findOneOrFail({
      where: { id },
      lock: { mode: "pessimistic_write" },
    });
  }

  private allocationsOf(
    clientReceiptId: string,
    manager: EntityManager,
  ): Promise<ClientReceiptAllocationEntity[]> {
    return manager.getRepository(ClientReceiptAllocationEntity).find({
      where: { clientReceiptId },
      order: { createdAt: "ASC" },
    });
  }

  private stampUpdate(row: ClientReceiptEntity): void {
    const userId = RequestContext.get("userId");
    if (userId) row.updatedByUserId = userId;
  }

  private async saveAllocations(
    clientReceiptId: string,
    allocations: TClientReceiptAllocationInput[],
    manager: EntityManager,
  ): Promise<void> {
    for (const allocation of allocations) {
      await this.entityService.create(
        ClientReceiptAllocationEntity,
        {
          clientReceiptId,
          billingId: allocation.billingId,
          amount: roundMoney(allocation.amount).toNumber(),
        },
        undefined,
        manager,
      );
    }
  }

  /**
   * Adds proof to a receipt without taking any away — what a posted receipt
   * already holds is part of its record.
   */
  private async addDocuments(
    receiptId: string,
    documentIds: string[],
    manager: EntityManager,
  ): Promise<void> {
    if (documentIds.length === 0) return;
    const relation = manager
      .getRepository(ClientReceiptEntity)
      .createQueryBuilder()
      .relation(ClientReceiptEntity, "documents")
      .of(receiptId);
    const existing = (await relation.loadMany<{ id: string }>()).map(
      (document) => document.id,
    );
    const toAdd = [...new Set(documentIds)].filter(
      (documentId) => !existing.includes(documentId),
    );
    if (existing.length + toAdd.length > 10) {
      throw new BadRequestException(
        `A receipt can hold at most 10 payment documents — this one already has ${existing.length}`,
      );
    }
    if (toAdd.length) await relation.add(toAdd);
  }

  private async attachDocuments(
    receiptId: string,
    documentIds: string[],
    manager: EntityManager,
  ): Promise<void> {
    const relation = manager
      .getRepository(ClientReceiptEntity)
      .createQueryBuilder()
      .relation(ClientReceiptEntity, "documents")
      .of(receiptId);
    const existing = (await relation.loadMany<{ id: string }>()).map(
      (document) => document.id,
    );
    const toAdd = [...new Set(documentIds)].filter(
      (documentId) => !existing.includes(documentId),
    );
    const desired = [...new Set(documentIds)];
    if (desired.length > 10) {
      throw new BadRequestException(
        "A receipt can hold at most 10 payment documents",
      );
    }
    const toRemove = existing.filter((documentId) => !desired.includes(documentId));
    if (toRemove.length) await relation.remove(toRemove);
    if (toAdd.length) await relation.add(toAdd);
  }
}
