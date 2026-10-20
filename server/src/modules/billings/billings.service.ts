import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import {
  ECompanyType,
  EBillingStatus,
  EBillingType,
  ESubscriptionBillingCurrency,
  billingListQuerySchema,
  filtersFromListSchema,
  EPermissionExtraAction,
  EResource,
  EUserLevels,
  EBillingHistoryAction,
  EIntegrationEnvironment,
  EIntegrationSubmissionStatus,
  EPaymentStatus,
  billingDisplayStatus,
  buildInvoiceNumber,
  describeBillingPayment,
  creditNoteStatusOf,
  ECreditNoteStatus,
  EReturnStatus,
  paymentStatusOf,
  type IInvoiceNumbering,
  type IBilling,
  type IBillingIntegrationOption,
  type IBillingReturnableLine,
  type IOutstandingBilling,
  type TApplyBillingCreditData,
  type TRefundClientReceiptData,
  EPaymentMethod,
  type IBillingOutstandingSummary,
  type IBillingTotals,
  calculateBillingTotals,
  billingPostSubmissionForbiddenKeys,
  billingAmountCoversPaid,
  type IInvoiceNumberPreview,
  type IMessageResponse,
  type IPaginatedResponse,
  type TBillingListQuery,
  type TOutstandingBillingsPageQuery,

  type TBillingStatusChangeData,
  type TCreateBillingData,
  type TCreateBillingResponse,
  type TDuplicateBillingData,
  type TUpdateBillingData,
  type TSendBillingEmailData,
  type TUpdateBillingLineItemsData,
  type TUpdateBillingDocumentsData,
} from "@payback-billing/contracts";
import {
  In,
  IsNull,
  Not,
  type EntityManager,
  type ObjectLiteral,
  type SelectQueryBuilder,
} from "typeorm";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import { RequestContext } from "../../common/context";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { DomainEventRegistry, EventService } from "../../common/events";
import {
  countWhere,
  type AccessScope,
  type EntityQueryConfig,
} from "../../common/query";
import { BusinessIntegrationsService } from "../business-integrations";
import { BillingTaxFilingEntity } from "../business-integrations/entities";
import { CompaniesService } from "../companies";
import { dec, roundMoney, type TDecimalInput } from "../inventory-movements";
import { CurrencySettingsService, SalesSettingsService } from "../settings";
import { CashAccountsService } from "../cash-accounts";
import { BillingEntity, BillingLineItemEntity } from "./entities";
// Direct file imports, not the `./services` barrel: the barrel also pulls in
// `billing-import.service`, which imports this file back (circular → undefined).
import { BillingEmailService } from "./services/billing-email.service";
import { BillingHistoryService } from "./services/billing-history.service";
import { DEAD_BILLING_STATUSES, billingPaymentSql } from "./lib/payment-sql";
import { reachableUserId, requestTenantId } from "./lib/billing-scope";
import { BillingStockService } from "./services/billing-stock.service";

export const BILLING_QUERY: EntityQueryConfig = {
  alias: "billing",
  // The recipient join lets one search box cover "who was invoiced" too.
  searchable: [
    "title",
    "description",
    "invoiceRef",
    "externalRef",
    "company.companyName",
    "company.ntn",
    "company.user.fullName",
    "company.user.email",
  ],
  sortable: ["createdAt", "updatedAt", "issueDate", "dueDate", "amount", "status"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: filtersFromListSchema(billingListQuerySchema),
  access: (userLevel: number, userId?: string) => userLevel === EUserLevels.SUPER_ADMIN || userLevel === EUserLevels.CLIENT
      ? {
          type: "custom",
          apply: (qb, alias) =>
            qb.andWhere(
              `"${alias}"."companyId" IN (SELECT "id" FROM "companies" WHERE "userId" = :ownerUserId)`,
              { ownerUserId: userId },
            ),
        }
      : []
};

/** One row of the receivable-aging report (raw SQL projection). */
export type IReceivableAgingRow = {
  id: string;
  invoiceNumber: string | null;
  email: string | null;
  totalAmount: string;
  status: EBillingStatus;
  issueDate: Date;
  dueDate: Date;
  dueDays: number | null;
  bucket: string;
  daysPastDue: number;
};

export const BILLING_LINE_ITEM_QUERY: EntityQueryConfig = {
  alias: "billingLineItem",
  searchable: ["description"],
  sortable: ["createdAt"],
  defaultSort: { field: "createdAt", order: "ASC" },
  filters: {
    billingId: { type: "eq", column: "billingId" },
  },
};

/** What a client is charged on, and so what a receipt or a credit can settle. */
const CHARGE_TYPES = [EBillingType.SALE_INVOICE, EBillingType.DEBIT_NOTE];

/** A billing in one of these no longer stands — nothing is owed on it. */
const DEAD_STATUSES = DEAD_BILLING_STATUSES;

/** The history action each manual status change records. */
const STATUS_ACTIONS: Partial<Record<EBillingStatus, EBillingHistoryAction>> = {
  [EBillingStatus.CANCELLED]: EBillingHistoryAction.CANCELLED,
  [EBillingStatus.REFUNDED]: EBillingHistoryAction.REFUNDED,
  [EBillingStatus.FAILED]: EBillingHistoryAction.FAILED,
};

/** The event announced for each non-payment status change. */
const STATUS_EVENTS: Partial<Record<EBillingStatus, string>> = {
  [EBillingStatus.FAILED]: "failed",
  [EBillingStatus.CANCELLED]: "cancelled",
  [EBillingStatus.REFUNDED]: "refunded",
};

/**
 * Billing fields that go into a tax filing — the buyer, dates, references,
 * classification and every rate. Changing one resets the authorities' check;
 * a title or notes edit does not. Line item edits always reset it.
 */
const FILED_FIELDS = [
  "companyId",
  "issueDate",
  "invoiceRef",
  "billingCurrency",
  "saleType",
  "hsCode",
  "uoM",
  "sroNo",
  "itemNo",
  "taxRate",
  "fedPayable",
  "discount",
  "extraTax",
  "furtherTax",
  "stWithheldAtSource",
] as const;

@Injectable()
export class BillingsService implements OnModuleInit {
  private readonly logger = new Logger(BillingsService.name);
  private readonly entity: IBoundEntityService<BillingEntity>;
  private readonly lineItemEntity: IBoundEntityService<BillingLineItemEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly stock: BillingStockService,
    private readonly history: BillingHistoryService,
    private readonly companies: CompaniesService,
    private readonly events: EventService,
    private readonly emails: BillingEmailService,
    private readonly businessIntegrations: BusinessIntegrationsService,
    private readonly salesSettings: SalesSettingsService,
    private readonly cashAccounts: CashAccountsService,
    private readonly currencySettings: CurrencySettingsService,
  ) {
    this.entity = this.entityService.bind(BillingEntity, BILLING_QUERY);
    this.lineItemEntity = this.entityService.bind(
      BillingLineItemEntity,
      BILLING_LINE_ITEM_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.BILLINGS, {
      extraActions: [
        EPermissionExtraAction.PAY,
        EPermissionExtraAction.CANCEL,
        EPermissionExtraAction.REFUND,
        EPermissionExtraAction.SEND_EMAIL,
        EPermissionExtraAction.SEND_TAX_AUTHORITY,
      ],
    });
    ActivityLogRegistry.register({
      module: "billings",
      endpoints: ["/api/billings"],
      methods: ["POST", "PATCH", "DELETE"],
    });
    DomainEventRegistry.register({
      module: "billings",
      events: {
        endpoint: "/api/billings",
        source: "billing",
        operations: [
          "created",
          "updated",
          "deleted",
          "paid",
          "failed",
          "cancelled",
          "refunded",
        ],
      },
    });
  }


  async list(query: TBillingListQuery): Promise<IPaginatedResponse<IBilling>> {
    const { rest, options } = this.computedFilters(query);
    const page = await this.entity.list(rest, options);
    const filed = await this.submittedAmong(page.data.map((row) => row.id));
    return {
      ...page,
      data: page.data.map((row) => this.withPayment(row, filed.has(row.id))),
    } as IPaginatedResponse<IBilling>;
  }

  /** A billing with what its money says about it: paid or not, and overdue or not. */
  private withPayment<
    T extends Pick<
      BillingEntity,
      "amount" | "paidAmount" | "dueDate" | "status" | "type" | "creditAppliedAmount"
    >,
  >(row: T, submittedToTaxAuthority = false) {
    return {
      ...row,
      ...describeBillingPayment(row),
      submittedToTaxAuthority,
    };
  }

  /**
   * An edited invoice is no longer the one the authorities checked — every
   * filing of it (each authority, sandbox and production) goes back to
   * unverified, so the sandbox can be sent to again.
   */
  private async resetVerification(billingId: string): Promise<void> {
    await this.entityService
      .getRepository(BillingTaxFilingEntity)
      .update({ billingId, verified: true }, { verified: false });
  }

  /** Which of these billings have been filed with a tax authority. */
  private async submittedAmong(ids: string[]): Promise<Set<string>> {
    if (ids.length === 0) return new Set();
    const rows = await this.entityService
      .getRepository(BillingTaxFilingEntity)
      .find({
        where: {
          billingId: In(ids),
          // A sandbox submission never counts as filed.
          environment: EIntegrationEnvironment.PRODUCTION,
          status: EIntegrationSubmissionStatus.SUBMITTED,
          deletedAt: IsNull(),
        },
        select: { billingId: true },
      });
    return new Set(rows.map((row) => row.billingId));
  }

  /**
   * An invoice filed with a tax authority cannot be cancelled or deleted: a
   * correction is a credit note or a debit note that refers to it. Edits are
   * narrowed separately — see `assertPostSubmissionUpdate`.
   */
  private async assertNotSubmittedToTaxAuthority(id: string, verb: string): Promise<void> {
    if ((await this.submittedAmong([id])).size > 0) {
      throw new BadRequestException(
        `This invoice has been submitted and cannot be ${verb} — correct it with a credit note or a debit note against it`,
      );
    }
  }

  /**
   * After filing, only general information, invoice settings, notes and the
   * other permitted non-tax fields may change. Tax rates, filing details and
   * similar keys are refused here.
   */
  private async assertPostSubmissionUpdate(
    id: string,
    input: TUpdateBillingData,
  ): Promise<void> {
    if ((await this.submittedAmong([id])).size === 0) return;
    const current = await this.entity.require(id, { access: [] });
    const forbidden = billingPostSubmissionForbiddenKeys(
      input as Record<string, unknown>,
      current as unknown as Record<string, unknown>,
    );
    if (forbidden.length === 0) return;
    throw new BadRequestException(
      "This invoice has been submitted to the tax authorities. Only general information, invoice settings, notes and other non-tax fields may be edited — correct tax details with a credit note or a debit note against it",
    );
  }

  /**
   * Paid and partly-paid invoices may still change their lines (and rates),
   * but the new grand total cannot fall below what has already been paid.
   */
  private assertAmountCoversPaid(
    paidAmount: number | string | null | undefined,
    grandTotal: number,
  ): void {
    if (billingAmountCoversPaid(grandTotal, paidAmount)) return;
    const paid = Number(paidAmount) || 0;
    throw new BadRequestException(
      `The invoice total (${grandTotal}) cannot be less than the amount already paid (${paid})`,
    );
  }

  /**
   * The list page's figures, over the billings its filters match. Paid,
   * unpaid and overdue come from the money and the due date.
   */
  stats(query: TBillingListQuery) {
    const { rest, options } = this.computedFilters(query);
    const sql = billingPaymentSql('"billing"');
    return this.entity.stats(
      rest,
      {
        paid: countWhere(sql.paid),
        pending: countWhere(`${sql.unpaid} OR ${sql.partial}`),
        overdue: countWhere(sql.overdue),
      },
      options,
    );
  }

  /**
   * The status filter, as a `beforeQuery`: it matches the status a row shows
   * (`billingPaymentSql(...).display`), since paid, partly paid and overdue
   * come from the money and the due date — and older rows stored their
   * payment in `status`, so the column alone would not tell.
   */
  private computedFilters(query: TBillingListQuery) {
    const { status, ...rest } = query;
    if (!status) return { rest: rest as TBillingListQuery, options: {} };
    return {
      rest: rest as TBillingListQuery,
      options: {
        beforeQuery: <Entity extends ObjectLiteral>(qb: SelectQueryBuilder<Entity>) => {
          qb.andWhere(`${billingPaymentSql(`"${qb.alias}"`).display} = :displayStatus`, {
            displayStatus: status,
          });
        },
      },
    };
  }

  /**
   * A list page with each row's computed totals, from its line items — loaded
   * for the whole page in one query. A row without line items gets no totals:
   * its stored `amount` is already the payable figure.
   */
  async listWithTotals(
    query: TBillingListQuery,
  ): Promise<IPaginatedResponse<IBilling>> {
    const page = await this.list(query);
    const ids = page.data.map((row) => row.id);
    const lineItems = ids.length
      ? await this.lineItemEntity
          .getRepository()
          .find({ where: { billingId: In(ids) } })
      : [];
    const byBilling = new Map<string, BillingLineItemEntity[]>();
    for (const item of lineItems) {
      if (!item.billingId) continue;
      const list = byBilling.get(item.billingId) ?? [];
      list.push(item);
      byBilling.set(item.billingId, list);
    }
    return {
      ...page,
      data: page.data.map((row) => {
        const items = byBilling.get(row.id);
        return items?.length
          ? { ...row, totals: this.computeTotals(row as never, items) }
          : row;
      }),
    };
  }

  async create(
    input: TCreateBillingData,
    options?: {
      /** On an invoice number conflict, append a suffix instead of throwing. */
      force?: boolean;
      /** The suffix used when forcing, e.g. INV-001 → INV-001-4. */
      rowNumber?: number;
    },
  ): Promise<TCreateBillingResponse> {
    await this.assertTaxableLinesFilable(input.lineItems ?? []);
    await this.assertBuyerCompany(input.companyId);
    // A credit note against an invoice: checked before anything is written.
    const source = await this.resolveReturnSource(input);

    // `amount` stores what the customer actually pays, so every aggregate
    // (outstanding, aging, dashboards) can read it without re-deriving the
    // totals per row. It is never taken from the caller — always the line
    // items' grand total (0 with none).
    const amount = this.resolveAmount(input);
    // What the caller sends; a caller that sends none (import, API, MCP) gets
    // a copy of the global invoice settings, as the create form starts from.
    const invoiceSettings =
      input.invoiceSettings ??
      (await this.salesSettings.get()).globalInvoiceSettings ??
      null;

    this.assertValueOnlyCreditNote(input);

    // Before anything is written: a sale the stock policy refuses is refused
    // here, while there is still nothing to undo. A credit note that returns no
    // goods (a price correction, a discount) moves no stock.
    const stock =
      input.returnsGoods === false
        ? this.stock.none()
        : await this.stock.prepare(input.type, input.lineItems ?? []);

    const invoiceRef = await this.resolveInvoiceRef(input.invoiceRef, options);
    const taxFilings = await this.prepareTaxFilings(input);
    const conversionCurrency = input.conversionRate
      ? await this.defaultCurrency()
      : null;

    const row = await this.entity.create({
      invoiceRef,
      title: input.title,
      description: input.description ?? null,
      externalRef: input.externalRef ?? null,
      status: EBillingStatus.PENDING,
      amount,
      taxRate: input.taxRate ?? 0,
      issueDate: new Date(input.issueDate),
      dueDate: new Date(input.dueDate),
      type: input.type,
      billingCurrency: input.billingCurrency,
      conversionRate: input.conversionRate ?? null,
      conversionCurrency,
      notes: input.notes ?? null,
      companyId: input.companyId,
      hsCode: input.hsCode ?? null,
      uoM: input.uoM ?? null,
      saleType: input.saleType ?? null,
      sroNo: input.sroNo ?? null,
      itemNo: input.itemNo ?? null,
      extraTax: input.extraTax ?? null,
      furtherTax: input.furtherTax ?? null,
      stWithheldAtSource: input.stWithheldAtSource ?? null,
      bedTax: input.bedTax ?? null,
      fedPayable: input.fedPayable ?? null,
      discount: input.discount ?? null,
      additionalInformation: input.additionalInformation ?? null,
      invoiceSettings,
      sourceBillingId: source?.id ?? null,
      creditStatus:
        input.type === EBillingType.CREDIT_NOTE ? ECreditNoteStatus.OPEN : null,
    }, {
      // In the billing's own transaction: each authority's rate is stored
      // before the created event sends anything.
      afterCreate: async (saved, manager) => {
        for (const filing of taxFilings) {
          await this.entityService.create(
            BillingTaxFilingEntity,
            { ...filing, billingId: saved.id, tenantId: saved.tenantId },
            undefined,
            manager,
          );
        }
      },
    });

    const savedLines: BillingLineItemEntity[] = [];
    for (const item of input.lineItems ?? []) {
      savedLines.push(
        await this.lineItemEntity.create({
          billingId: row.id,
          description: item.description,
          quantity: item.quantity ?? 1,
          unitPrice: item.unitPrice,
          notes: item.notes ?? null,
          isTaxable: item.isTaxable ?? false,
          productId: item.productId ?? null,
          sourceLineItemId: source ? (item.sourceLineItemId ?? null) : null,
        }),
      );
    }

    // A billing is the sale record — there is no separate "confirm" step — so
    // its product lines move stock now, and each line keeps what it cost.
    // Nothing happens here until the business has turned inventory on.
    await this.stock.post(row, savedLines, stock);

    await this.history.append({
      billingId: row.id,
      action: EBillingHistoryAction.CREATED,
      source: "create",
    });

    this.logger.log(`Billing created: ${row.id}`);
    await this.syncReturnStatus(source?.id);

    /**
     * Emitted rather than submitted here: filing with a tax authority is a slow
     * outbound call, and the submission service already depends on this one, so
     * calling it back would be a cycle. The listener files it with each named
     * authority.
     */
    this.events.emitEntity({
      source: "billing",
      operation: "created",
      entity: row,
      entityId: row.id,
      tableName: "billings",
      data: {
        integrationTypes: input.integrationTypes ?? [],
      },
    });

    const warnings = [...stock.warnings];
    return {
      message: "Billing created successfully",
      id: row.id,
      ...(warnings.length ? { warnings } : {}),
    };
  }

  async update(id: string, input: TUpdateBillingData): Promise<IMessageResponse> {
    await this.assertPostSubmissionUpdate(id, input);
    await this.assertRecipientChange(id, input.companyId);
    const { taxRate, bedTax, invoiceSettings, invoiceRef, ...rest } =
      input;

    // A blank invoice number means "keep the current one"; a new one must stay
    // unique within the tenant.
    const newInvoiceRef = invoiceRef?.trim();
    if (newInvoiceRef && (await this.isInvoiceRefTaken(newInvoiceRef, id))) {
      throw new BadRequestException(
        `Invoice number "${newInvoiceRef}" is already in use. Please choose a different invoice number.`,
      );
    }

    // Any rate change moves the grand total, so the stored `amount` is
    // recomputed from the billing's line items rather than left stale.
    const ratesChanged = [
      input.taxRate,
      input.bedTax,
      input.fedPayable,
      input.discount,
      input.extraTax,
      input.furtherTax,
      input.stWithheldAtSource,
    ].some((value) => value !== undefined);

    // `invoiceSettings` is one jsonb column — merge with the stored toggles so
    // keys the request leaves out keep their value. A rate change needs the
    // existing row too, for the rates the request did not send.
    const stored =
      invoiceSettings || ratesChanged
        ? await this.entity.require(id, { access: [] })
        : null;

    let recomputed: number | undefined;
    if (ratesChanged && stored) {
      const lineItems = await this.lineItemEntity.list(
        { page: 1, limit: 500, billingId: id },
        { access: [] },
      );
      if (lineItems.data.length > 0) {
        recomputed = this.computeTotals(
          { ...stored, ...rest, taxRate: taxRate ?? stored.taxRate,
            bedTax: bedTax ?? stored.bedTax } as BillingEntity,
          lineItems.data,
        ).grandTotal;
        this.assertAmountCoversPaid(stored.paidAmount, recomputed);
      }
    }

    const conversionCurrency = await this.conversionCurrencyFor(
      id,
      rest.conversionRate,
    );

    const row = await this.entity.update(
      id,
      {
        ...rest,
        ...(conversionCurrency !== undefined && { conversionCurrency }),
        ...(newInvoiceRef ? { invoiceRef: newInvoiceRef } : {}),
        ...(recomputed !== undefined && { amount: recomputed }),
        ...(taxRate !== undefined && { taxRate }),
        ...(bedTax !== undefined && { bedTax: bedTax ?? null }),
        ...(invoiceSettings && {
          invoiceSettings: { ...(stored?.invoiceSettings ?? {}), ...invoiceSettings },
        }),
      },
      undefined,
      { access: [] },
    );
    if (recomputed !== undefined) {
      await this.syncCreditStatus(this.entityService.getManager(BillingEntity), id);
    }

    // Only a change to what is filed makes the authorities' check stale.
    const filedChanged = FILED_FIELDS.some(
      (field) => (input as Record<string, unknown>)[field] !== undefined,
    );
    if (filedChanged) await this.resetVerification(id);
    await this.history.append({
      billingId: row.id,
      action: EBillingHistoryAction.UPDATED,
      source: "update",
    });
    await this.emitLifecycle("updated", id);

    return { message: "Billing updated successfully" };
  }

  /**
   * Replaces a billing's line items in full. All existing lines are deleted
   * and the new ones are created; the billing's amount is recomputed from them
   * so the stored grand total stays in sync.
   */
  async updateLineItems(
    id: string,
    input: TUpdateBillingLineItemsData,
  ): Promise<IMessageResponse> {
    if ((await this.submittedAmong([id])).size > 0) {
      throw new BadRequestException(
        "This invoice has been submitted to the tax authorities. Line items can no longer be changed — correct them with a credit note or a debit note against it",
      );
    }
    await this.assertTaxableLinesFilable(input.lineItems);

    const billing = await this.entity.require(id, { access: [] });

    const newAmount = this.resolveAmount({
      lineItems: input.lineItems,
      taxRate: billing.taxRate ?? 0,
      bedTax: billing.bedTax,
      fedPayable: billing.fedPayable,
      discount: billing.discount,
      extraTax: billing.extraTax,
      furtherTax: billing.furtherTax,
      stWithheldAtSource: billing.stWithheldAtSource,
    });
    this.assertAmountCoversPaid(billing.paidAmount, newAmount);

    await this.entityService
      .getManager(BillingLineItemEntity)
      .transaction(async (manager) => {
        await manager
          .getRepository(BillingLineItemEntity)
          .delete({ billingId: id });

        for (const item of input.lineItems) {
          await this.entityService.create(
            BillingLineItemEntity,
            {
              billingId: id,
              description: item.description.trim(),
              quantity: Number(item.quantity ?? 1),
              unitPrice: Number(item.unitPrice),
              notes: item.notes?.trim() || null,
              isTaxable: Boolean(item.isTaxable),
              productId: item.productId ?? null,
            },
            undefined,
            manager,
          );
        }

        await manager
          .getRepository(BillingEntity)
          .update(id, { amount: newAmount });
        await this.syncCreditStatus(manager, id);
      });

    await this.syncReturnStatus(billing.sourceBillingId);
    await this.resetVerification(id);
    await this.history.append({
      billingId: id,
      action: EBillingHistoryAction.LINE_ITEMS_UPDATED,
      source: "update",
      message: "Line items updated",
    });
    await this.emitLifecycle("updated", id);

    return { message: "Line items updated successfully" };
  }

  async updateNotes(id: string, notes: string | null | undefined): Promise<IMessageResponse> {
    const row = await this.entity.update(
      id,
      { notes: notes ?? null },
      undefined,
      { access: [] },
    );

    await this.history.append({
      billingId: row.id,
      action: EBillingHistoryAction.NOTES_UPDATED,
      source: "notes",
    });

    return { message: "Notes updated successfully" };
  }

  async updateDocuments(
    id: string,
    input: TUpdateBillingDocumentsData,
  ): Promise<IMessageResponse> {
    await this.entity.require(id, { access: [] });
    await this.assertPostSubmissionUpdate(id, {});
    const desired = [...new Set(input.documentIds)];
    if (desired.length > 10) {
      throw new BadRequestException(
        "A billing can hold at most 10 supporting documents",
      );
    }
    await this.entityService
      .getManager(BillingEntity)
      .transaction(async (manager) => {
        const relation = manager
          .getRepository(BillingEntity)
          .createQueryBuilder()
          .relation(BillingEntity, "documents")
          .of(id);
        const existing = (await relation.loadMany<{ id: string }>()).map(
          (document) => document.id,
        );
        const toAdd = desired.filter(
          (documentId) => !existing.includes(documentId),
        );
        const toRemove = existing.filter(
          (documentId) => !desired.includes(documentId),
        );
        if (toRemove.length) await relation.remove(toRemove);
        if (toAdd.length) await relation.add(toAdd);
      });

    const billing = await this.entity.require(id, { access: [] });
    await this.history.append({
      billingId: id,
      action: EBillingHistoryAction.DOCUMENTS_UPDATED,
      source: "documents",
    });
    return { message: "Billing documents updated successfully" };
  }

  async remove(id: string): Promise<IMessageResponse> {
    const row = await this.entity.require(id, { access: [] });
    await this.assertNotSubmittedToTaxAuthority(id, "deleted");
    await this.assertNotSettledElsewhere(row, "deleted");
    await this.releaseCredit(row);
    await this.history.append({
      billingId: row.id,
      action: EBillingHistoryAction.DELETED,
      source: "delete",
    });
    // Loaded before the delete — afterwards the row can no longer be read.
    const withRecipient = await this.get(id).catch(() => null);
    await this.entity.softDelete(id, undefined, { access: [] });
    // A deleted invoice sold nothing: whatever it took out of stock goes back.
    await this.stock.returnStock(id, "Billing deleted");
    await this.syncReturnStatus(row.sourceBillingId);
    if (withRecipient) {
      this.events.emitEntity({
        source: "billing",
        operation: "deleted",
        entity: withRecipient,
        entityId: id,
        tableName: "billings",
      });
    }
    return { message: "Billing deleted successfully" };
  }

  /** No further payment expected — the billing is voided. */
  cancel(id: string, input?: TBillingStatusChangeData): Promise<IMessageResponse> {
    return this.changeStatus(
      id,
      EBillingStatus.CANCELLED,
      "cancel",
      "Billing cancelled successfully",
      input,
    );
  }

  /** Money already collected is being returned to the recipient. */
  refund(id: string, input?: TBillingStatusChangeData): Promise<IMessageResponse> {
    return this.changeStatus(
      id,
      EBillingStatus.REFUNDED,
      "refund",
      "Billing refunded successfully",
      input,
    );
  }

  /** A collection attempt failed (bounced payment, declined card, …). */
  markFailed(
    id: string,
    input?: TBillingStatusChangeData,
  ): Promise<IMessageResponse> {
    return this.changeStatus(
      id,
      EBillingStatus.FAILED,
      "fail",
      "Billing marked as failed",
      input,
    );
  }

  /**
   * Shared body of the non-payment transitions. Mirrors the old
   * `updateBillingStatus`: the recipient may never change the status of their
   * own billing, and every transition is recorded in the history log.
   */
  private async changeStatus(
    id: string,
    status: EBillingStatus,
    source: string,
    message: string,
    input?: TBillingStatusChangeData,
  ): Promise<IMessageResponse> {
    const existing = await this.entity.require(id, { access: [] });
    this.assertNotRecipient(existing);
    if (DEAD_STATUSES.includes(status)) {
      await this.assertNotSubmittedToTaxAuthority(id, status.toLowerCase());
      await this.assertNotSettledElsewhere(existing, status.toLowerCase());
      // A credit note that no longer stands gives its credit back.
      await this.releaseCredit(existing);
    }

    const row = await this.entity.update(
      id,
      { status, attemptedAt: new Date() },
      undefined,
      { access: [] },
    );

    // A cancelled or refunded sale is a sales return: its goods come back.
    if (
      status === EBillingStatus.CANCELLED ||
      status === EBillingStatus.REFUNDED
    ) {
      await this.stock.returnStock(
        id,
        input?.message ?? `Billing ${status.toLowerCase()}`,
      );
    }
    // A credit note that no longer stands no longer brings goods back.
    await this.syncReturnStatus(existing.sourceBillingId);

    await this.history.append({
      billingId: row.id,
      action: STATUS_ACTIONS[status] ?? EBillingHistoryAction.UPDATED,
      source,
      message: input?.message ?? `Status manually updated to ${status}`,
      metadata: {
        ...(input?.metadata ?? {}),
        previousStatus: existing.status,
        billingCurrency: existing.billingCurrency,
      },
    });

    const operation = STATUS_EVENTS[status];
    if (operation) {
      await this.emitLifecycle(operation, id, { reason: input?.message });
    }

    return { message };
  }

  /**
   * Announce a lifecycle step with the billing as it now stands, its company
   * and portal user loaded — what the listeners need to notify the recipient.
   */
  private async emitLifecycle(
    operation: string,
    id: string,
    data?: Record<string, unknown>,
  ): Promise<void> {
    const entity = await this.get(id).catch(() => null);
    if (!entity) return;
    this.events.emitEntity({
      source: "billing",
      operation,
      entity,
      entityId: id,
      tableName: "billings",
      ...(data ? { data } : {}),
    });
  }

  /** Undo a soft delete — `PATCH /billings/:id/restore`. */
  async restore(id: string): Promise<IMessageResponse> {
    const row = await this.entity.restore(id, { access: [] });
    // Deleting put its stock back; a restored sale takes it out again —
    // unless it was already cancelled or refunded, which returned it for good.
    if (
      row.status !== EBillingStatus.CANCELLED &&
      row.status !== EBillingStatus.REFUNDED
    ) {
      await this.stock.reissue(row.id);
    }
    await this.syncReturnStatus(row.sourceBillingId);
    await this.history.append({
      billingId: row.id,
      action: EBillingHistoryAction.RESTORED,
      source: "restore",
    });
    return { message: "Billing restored successfully" };
  }

  /**
   * Next invoice number for the current tenant, nothing persisted.
   * Prefix, date segment and sequence format come from the issuer's sales
   * settings — see `invoiceNumberSettings`.
   */
  async previewInvoiceNumber(): Promise<IInvoiceNumberPreview> {
    return { invoiceNumber: await this.nextInvoiceNumber() };
  }

  /**
   * Invoice numbers are unique per tenant. The platform owner has no
   * `tenantId`, so their own invoices are the `tenantId IS NULL` set.
   */
  private tenantWhere() {
    const tenantId = RequestContext.get("tenantId");
    return { tenantId: tenantId ? String(tenantId) : IsNull() };
  }

  private async isInvoiceRefTaken(
    invoiceRef: string,
    excludeId?: string,
  ): Promise<boolean> {
    return this.entity.getRepository().exists({
      where: {
        invoiceRef,
        ...this.tenantWhere(),
        ...(excludeId ? { id: Not(excludeId) } : {}),
      },
    });
  }

  /**
   * Next free number in the tenant's sequence. The count can trail the
   * numbers in use (deletes, hand-picked numbers), so it walks forward until
   * it finds one nobody holds.
   */
  private async nextInvoiceNumber(): Promise<string> {
    const [total, settings] = await Promise.all([
      this.entity.getRepository().count({ where: this.tenantWhere() }),
      this.invoiceNumberSettings(),
    ]);

    for (let offset = 0; offset < 100; offset++) {
      const candidate = buildInvoiceNumber(settings, total + offset);
      // No date segment and no sequence configured — nothing to number with.
      if (!candidate) break;
      if (!(await this.isInvoiceRefTaken(candidate))) return candidate;
    }
    throw new BadRequestException("Could not generate a free invoice number");
  }

  /**
   * Invoice numbering is now business-level sales configuration. The sales
   * settings service keeps legacy user-level values active until migrated.
   */
  private async invoiceNumberSettings(): Promise<IInvoiceNumbering> {
    return (await this.salesSettings.get()).invoiceNumbering;
  }

  /**
   * The given invoice number, or the next one in the sequence when blank. A
   * taken number is an error — unless forced (the Excel import), where it gets
   * the row number appended, then a counter if that is taken too.
   */
  private async resolveInvoiceRef(
    requested: string | null | undefined,
    options?: { force?: boolean; rowNumber?: number },
  ): Promise<string> {
    const invoiceRef = requested?.trim();
    if (!invoiceRef) return this.nextInvoiceNumber();
    if (!(await this.isInvoiceRefTaken(invoiceRef))) return invoiceRef;

    if (!options?.force) {
      throw new BadRequestException(
        `Invoice number "${invoiceRef}" is already in use. Please choose a different invoice number.`,
      );
    }

    const base = `${invoiceRef}-${options.rowNumber ?? 1}`;
    let candidate = base;
    for (let attempt = 1; await this.isInvoiceRefTaken(candidate); attempt++) {
      if (attempt >= 100) {
        throw new BadRequestException(
          `Could not find a free invoice number based on "${invoiceRef}".`,
        );
      }
      candidate = `${base}-${attempt}`;
    }
    return candidate;
  }

  /**
   * What a recipient still owes: per-currency totals of every unsettled
   * billing. Ports `getOutstandingBillingSummary`. Scoped to one company, the
   * recipient.
   */
  async getOutstandingSummary(
    companyId: string,
  ): Promise<IBillingOutstandingSummary> {
    // The custom access below replaces the owner scope, so narrow here: a
    // client or business owner only reaches the companies they own.
    const level = RequestContext.get("userLevel");
    const ownerOnly =
      level === EUserLevels.SUPER_ADMIN || level === EUserLevels.CLIENT;
    const page = await this.entity.list(
      {
        page: 1,
        limit: 1,
        companyId,
        ...(ownerOnly ? { companyUserId: reachableUserId("") } : {}),
        sortBy: "dueDate",
        sortOrder: "ASC",
      },
      {
        access: {
          type: "custom",
          apply: (qb, alias) => {
            qb.andWhere(billingPaymentSql(`"${alias}"`).owing).andWhere(
              `"${alias}"."status" <> :failed`,
              { failed: EBillingStatus.FAILED },
            );
          },
        },
        skipPagination: true,
      },
    );

    const remaining = (row: BillingEntity) =>
      Math.round(
        ((Number(row.amount) || 0) - (Number(row.paidAmount) || 0)) * 100,
      ) / 100;

    const grouped = new Map<
      string,
      { billingCurrency: string; totalAmount: number; totalCount: number }
    >();
    for (const row of page.data) {
      const key = row.billingCurrency ?? "UNKNOWN";
      const bucket = grouped.get(key) ?? {
        billingCurrency: key,
        totalAmount: 0,
        totalCount: 0,
      };
      bucket.totalAmount += remaining(row);
      bucket.totalCount += 1;
      grouped.set(key, bucket);
    }

    const totalOutstanding = [...grouped.values()].map((item) => ({
      ...item,
      totalAmount: Math.round(item.totalAmount * 100) / 100,
    }));

    return {
      totalOutstanding,
      totalOutstandingCount: totalOutstanding.reduce(
        (sum, item) => sum + item.totalCount,
        0,
      ),
    };
  }

  /**
   * Unsettled billings for a recipient bucketed by how far past due they are —
   * the data behind the receivable-aging Excel export.
   */
  getReceivableAging(companyId: string): Promise<IReceivableAgingRow[]> {
    return this.entity
      .getRepository()
      .createQueryBuilder("billing")
      .leftJoin("billing.company", "company")
      .leftJoin("company.user", "companyUser")
      .where("billing.companyId = :companyId", { companyId })
      .andWhere('billing."tenantId" = :tenantId', { tenantId: requestTenantId() })
      .andWhere("billing.deletedAt IS NULL")
      .andWhere(billingPaymentSql("billing").owing)
      .select([
        "billing.id AS id",
        'billing."invoiceRef" AS "invoiceNumber"',
        "companyUser.email AS email",
        "billing.amount AS \"totalAmount\"",
        "billing.status AS status",
        'billing."issueDate" AS "issueDate"',
        'billing."dueDate" AS "dueDate"',
      ])
      .addSelect(
        'EXTRACT(DAY FROM (billing."dueDate" - billing."issueDate"))',
        "dueDays",
      )
      .addSelect(
        `CASE
          WHEN CURRENT_DATE <= billing."dueDate" THEN 'Not Due'
          WHEN EXTRACT(DAY FROM CURRENT_DATE - billing."dueDate") <= 30 THEN '0-30'
          WHEN EXTRACT(DAY FROM CURRENT_DATE - billing."dueDate") <= 60 THEN '31-60'
          WHEN EXTRACT(DAY FROM CURRENT_DATE - billing."dueDate") <= 90 THEN '61-90'
          ELSE '90+'
        END`,
        "bucket",
      )
      .addSelect(
        'GREATEST(0, EXTRACT(DAY FROM CURRENT_DATE - billing."dueDate"))',
        "daysPastDue",
      )
      .orderBy('billing."dueDate"', "ASC")
      .getRawMany<IReceivableAgingRow>();
  }

  /**
   * An invoice is addressed to a buyer. Sellers are integration filing profiles
   * and are never billed, so naming one is a client error rather than a 500 on
   * the invoice later.
   */
  /**
   * A billing may move to another recipient until any of it is paid (filing in
   * production already locks `companyId` — see `assertPostSubmissionUpdate`).
   */
  private async assertRecipientChange(
    id: string,
    companyId: string | undefined,
  ): Promise<void> {
    if (!companyId) return;
    const current = await this.entity.require(id, { access: [] });
    if (current.companyId === companyId) return;
    if (Number(current.paidAmount) > 0) {
      throw new BadRequestException(
        "The recipient of a paid or partly-paid billing cannot be changed",
      );
    }
    await this.assertBuyerCompany(companyId);
  }

  private async assertBuyerCompany(companyId: string): Promise<void> {
    const company = await this.companies.findById(companyId);
    if (!company) {
      throw new BadRequestException("The selected company no longer exists");
    }

    if (company.type !== ECompanyType.BUYER) {
      throw new BadRequestException(
        "A billing can only be addressed to a buyer company",
      );
    }
  }

  /**
   * The recipient of a billing may never pay or re-status their own billing.
   * The recipient is the owner of the billed company, so this compares against
   * `company.userId` — eagerly loaded on `BillingEntity`.
   */
  private assertNotRecipient(billing: BillingEntity): void {
    const userId = RequestContext.get("userId");
    if (userId && billing.company?.userId === userId) {
      throw new ForbiddenException(
        "Recipient cannot update or pay their own billing",
      );
    }
  }

  /**
   * Clones a billing (+ line items) as a new PENDING billing — no stock
   * re-deduction. The copy gets the title and invoice number the caller chose
   * (blank number = next in the sequence).
   */
  async duplicate(
    id: string,
    input: TDuplicateBillingData,
  ): Promise<TCreateBillingResponse> {
    const source = await this.entity.require(id, { access: [] });
    const lineItems = await this.lineItemEntity.list(
      { page: 1, limit: 500, billingId: id },
      { access: [] },
    );
    const invoiceRef = await this.resolveInvoiceRef(input.invoiceRef);
    const companyId = input.companyId ?? source.companyId;
    if (companyId && companyId !== source.companyId)
      await this.assertBuyerCompany(companyId);

    const row = await this.entity.create({
      invoiceRef,
      title: input.title,
      description: source.description,
      status: EBillingStatus.PENDING,
      amount: source.amount,
      taxRate: source.taxRate,
      issueDate: new Date(),
      dueDate: source.dueDate,
      type: source.type,
      billingCurrency: source.billingCurrency,
      conversionRate: source.conversionRate,
      conversionCurrency: source.conversionCurrency,
      notes: source.notes,
      companyId,
      hsCode: source.hsCode,
      uoM: source.uoM,
      saleType: source.saleType,
      sroNo: source.sroNo,
      itemNo: source.itemNo,
      extraTax: source.extraTax,
      furtherTax: source.furtherTax,
      stWithheldAtSource: source.stWithheldAtSource,
      bedTax: source.bedTax,
      fedPayable: source.fedPayable,
      discount: source.discount,
      additionalInformation: source.additionalInformation,
      invoiceSettings: source.invoiceSettings,
    });

    for (const item of lineItems.data) {
      await this.lineItemEntity.create({
        billingId: row.id,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        notes: item.notes,
        isTaxable: item.isTaxable ?? false,
        productId: null,
      });
    }

    await this.history.append({
      billingId: row.id,
      action: EBillingHistoryAction.DUPLICATED,
      source: "duplicate",
      metadata: { duplicatedFrom: id },
    });

    this.logger.log(`Billing ${id} duplicated as ${row.id}`);
    return { message: "Billing duplicated successfully", id: row.id };
  }

  /** Admin-triggered send, regardless of billing status. */
  async sendEmailManually(
    id: string,
    input: TSendBillingEmailData,
    /** Rendered invoice, attached to the email (rendered by the caller —
     * `InvoiceService` depends on this service, so it can't be injected here). */
    invoiceHtml?: string,
  ): Promise<IMessageResponse> {
    // Loads `company.user` (not eager) — the owner the invoice goes to unless
    // another address is given.
    const row = await this.getWithDetails(id);
    if (!row) throw new NotFoundException("Billing not found");
    const to = await this.emails.sendManual(row, input, invoiceHtml);
    await this.history.append({
      billingId: row.id,
      action: EBillingHistoryAction.EMAIL_SENT,
      source: "email",
      message: input.message ?? undefined,
      metadata: { to },
    });
    return { message: "Invoice email sent successfully" };
  }

  /**
   * Lines may only be marked taxable if the business can file at all — the
   * authority itself is chosen per billing when it is sent, not per line.
   */
  private async assertTaxableLinesFilable(
    lineItems: { isTaxable?: boolean }[],
  ): Promise<void> {
    if (!lineItems.some((item) => item.isTaxable)) return;
    const enabled = await this.businessIntegrations.listEnabledTypesForTenant(
      RequestContext.get("tenantId") ?? null,
    );
    if (!enabled.length) {
      throw new BadRequestException(
        "Line items can't be marked taxable — the business has no enabled tax integration",
      );
    }
  }

  /**
   * One filing per ticked authority the business has enabled, with the rate
   * it files at. An authority in another currency than the billing needs its
   * rate up front — it is never fetched live later. Authorities that are not
   * enabled get no row; the send after creation reports them.
   */
  private async prepareTaxFilings(
    input: TCreateBillingData,
  ): Promise<
    Pick<BillingTaxFilingEntity, "type" | "status" | "currency" | "conversionRate">[]
  > {
    const types = [...new Set(input.integrationTypes ?? [])];
    if (!types.length) return [];
    const enabled = await this.businessIntegrations.listEnabledForTenant(
      RequestContext.get("tenantId") ?? null,
    );
    const filings: Pick<
      BillingTaxFilingEntity,
      "type" | "status" | "currency" | "conversionRate"
    >[] = [];
    for (const type of types) {
      const integration = enabled.find((row) => row.type === type);
      if (!integration) continue;
      const converts = integration.currency !== input.billingCurrency;
      const rate = input.taxFilingRates?.find(
        (entry) => entry.type === type,
      )?.conversionRate;
      if (converts && !rate) {
        throw new BadRequestException(
          `Enter the ${input.billingCurrency} → ${integration.currency} conversion rate for ${type}`,
        );
      }
      filings.push({
        type,
        status: null,
        currency: integration.currency,
        conversionRate: converts ? (rate ?? null) : null,
      });
    }
    return filings;
  }

  /**
   * The currency an edited rate converts into: the one the billing already
   * converts into (the edit form shows it), else today's default currency.
   * `undefined` leaves the column alone.
   */
  private async conversionCurrencyFor(
    id: string,
    rate: number | null | undefined,
  ): Promise<ESubscriptionBillingCurrency | null | undefined> {
    if (rate === undefined) return undefined;
    if (!rate) return null;
    const stored = await this.entity.require(id, { access: [] });
    return stored.conversionCurrency ?? this.defaultCurrency();
  }

  /** The business's default currency — what imports bill in. */
  async defaultCurrency(): Promise<ESubscriptionBillingCurrency> {
    return (await this.currencySettings.get()).defaultCurrency;
  }

  /** Tax authorities the current business can file a new billing with. */
  listEnabledIntegrations(): Promise<IBillingIntegrationOption[]> {
    return this.businessIntegrations.listEnabledOptions(
      RequestContext.get("tenantId") ?? null,
    );
  }

  /** Tax authorities this billing may be sent to, with their current status. */
  async listIntegrationOptions(
    billingId: string,
  ): Promise<IBillingIntegrationOption[]> {
    const billing = await this.getWithDetails(billingId);
    if (!billing) throw new NotFoundException("Billing not found");

    const [options, statuses] = await Promise.all([
      this.businessIntegrations.listEnabledOptions(billing.tenantId),
      this.entityService
        .getRepository(BillingTaxFilingEntity)
        .find({ where: { billingId, deletedAt: IsNull() } }),
    ]);

    return options.map((option) => {
      const status = statuses.find(
        (row) =>
          row.type === option.type &&
          row.environment === EIntegrationEnvironment.PRODUCTION,
      );
      const sandbox = statuses.find(
        (row) =>
          row.type === option.type &&
          row.environment === EIntegrationEnvironment.SANDBOX,
      );
      return {
        ...option,
        conversionRate:
          status?.conversionRate != null ? Number(status.conversionRate) : null,
        status: status?.status ?? null,
        submittedAt: status?.submittedAt?.toISOString() ?? null,
        invoices: status?.invoices ?? null,
        sandboxStatus: sandbox?.status ?? null,
        sandboxSubmittedAt: sandbox?.submittedAt?.toISOString() ?? null,
        sandboxInvoices: sandbox?.invoices ?? null,
        sandboxConversionRate:
          sandbox?.conversionRate != null ? Number(sandbox.conversionRate) : null,
        sandboxVerified: sandbox?.verified ?? false,
      };
    });
  }

  get(id: string): Promise<BillingEntity | null> {
    return this.entity.get(id, {
      access: [],
      _relations: ["company", "company.user"],
    });
  }

  /** Excel-import dedup key — one source document per company. */
  findByExternalRef(
    externalRef: string,
    companyId: string,
  ): Promise<BillingEntity | null> {
    return this.entity.get({ externalRef, companyId }, { access: [] });
  }

  async getWithDetails(
    id: string,
  ): Promise<
    | (BillingEntity & {
        lineItems: BillingLineItemEntity[];
        totals: IBillingTotals;
        sourceBilling: Pick<BillingEntity, "id" | "invoiceRef" | "title"> | null;
      })
    | null
  > {
    // Default scope: a client or business owner reaches only their companies' billings.
    const row = await this.entity.get(id, {
      _relations: ["company", "company.user", "documents"],
    });
    if (!row) return null;
    const lineItems = await this.lineItemEntity.list(
      { page: 1, limit: 500, billingId: id },
      { access: [] },
    );
    // The invoice a credit note returns against, for showing the link.
    const source = row.sourceBillingId
      ? await this.entity.get(row.sourceBillingId, { access: [] })
      : null;
    const filed = await this.submittedAmong([id]);
    return {
      ...this.withPayment(row, filed.has(id)),
      lineItems: lineItems.data,
      totals: this.computeTotals(row, lineItems.data),
      sourceBilling: source
        ? { id: source.id, invoiceRef: source.invoiceRef, title: source.title }
        : null,
    };
  }

  // ── Returns, credit and settlement ──────────────────────────────────────

  /**
   * The lines of an invoice as a credit note may return them: what was sold,
   * what credit notes that still stand have already brought back, and what is
   * left.
   */
  async returnableLines(billingId: string): Promise<IBillingReturnableLine[]> {
    const source = await this.entity.require(billingId);
    const lines = await this.lineItemEntity.list(
      { page: 1, limit: 500, billingId: source.id },
      { access: [] },
    );
    const ids = lines.data.map((line) => line.id);
    const returned = new Map<string, number>();
    if (ids.length > 0) {
      const rows: { id: string; quantity: string }[] = await this.entity
        .getRepository()
        .query(
          `SELECT li."sourceLineItemId" AS "id", SUM(li."quantity") AS "quantity"
           FROM "billing_line_items" li
           JOIN "billings" b ON b."id" = li."billingId"
           WHERE li."sourceLineItemId" = ANY($1::uuid[])
             AND li."deletedAt" IS NULL AND b."deletedAt" IS NULL
             AND b."status" <> '${EBillingStatus.CANCELLED}'
           GROUP BY li."sourceLineItemId"`,
          [ids],
        );
      for (const row of rows) returned.set(row.id, Number(row.quantity) || 0);
    }
    return lines.data.map((line) => {
      const back = returned.get(line.id) ?? 0;
      const left = roundMoney(dec(line.quantity).minus(back));
      return {
        id: line.id,
        description: line.description,
        productId: line.productId,
        unitPrice: line.unitPrice,
        isTaxable: line.isTaxable,
        soldQuantity: line.quantity,
        returnedQuantity: back,
        returnableQuantity: left.lt(0) ? 0 : left.toNumber(),
      };
    });
  }

  /**
   * A sales invoice's `returnStatus`, worked out again from its lines against
   * what credit notes that still stand brought back of them. Called with a
   * credit note's `sourceBillingId` whenever that note is raised, edited,
   * cancelled, deleted or restored.
   */
  private async syncReturnStatus(sourceId: string | null | undefined): Promise<void> {
    if (!sourceId) return;
    const lines = await this.returnableLines(sourceId);
    const any = lines.some((line) => line.returnedQuantity > 0);
    const all = lines.length > 0 && lines.every((line) => line.returnableQuantity <= 0);
    await this.entity.getRepository().update(sourceId, {
      returnStatus: !any
        ? null
        : all
          ? EReturnStatus.RETURNED
          : EReturnStatus.PARTIALLY_RETURNED,
    });
  }

  /**
   * A credit note that returns no goods still has to be a credit note, raised
   * against an invoice, and cannot name invoice lines it brings back.
   */
  private assertValueOnlyCreditNote(input: TCreateBillingData): void {
    if (input.returnsGoods !== false) return;
    if (input.type !== EBillingType.CREDIT_NOTE || !input.sourceBillingId) {
      throw new BadRequestException(
        "Only a credit note raised against an invoice can be for value alone",
      );
    }
    if ((input.lineItems ?? []).some((item) => item.sourceLineItemId)) {
      throw new BadRequestException(
        "A credit note for value alone returns no goods — its lines cannot name invoice lines",
      );
    }
  }

  /**
   * A credit note raised against an invoice: the invoice must be the same
   * client's, in the same currency and still standing, and no line may bring
   * back more than was sold on it less what has already come back.
   */
  private async resolveReturnSource(
    input: TCreateBillingData,
  ): Promise<BillingEntity | null> {
    const lineItems = input.lineItems ?? [];
    if (!input.sourceBillingId) {
      if (lineItems.some((item) => item.sourceLineItemId)) {
        throw new BadRequestException(
          "Name the invoice the lines are returned from",
        );
      }
      return null;
    }
    await this.salesSettings.requireEnabled("linkedReturns");
    if (input.type !== EBillingType.CREDIT_NOTE) {
      throw new BadRequestException(
        "Only a credit note is raised against an invoice",
      );
    }
    const source = await this.entity.require(input.sourceBillingId, {
      access: [],
    });
    if (
      source.type !== EBillingType.SALE_INVOICE ||
      DEAD_STATUSES.includes(source.status)
    ) {
      throw new BadRequestException(
        "A credit note can only be raised against a sales invoice that still stands",
      );
    }
    // Only goods the client has paid for in full come back on a credit note.
    // An invoice still owing is reduced by editing its line items instead.
    if (paymentStatusOf(source.amount, source.paidAmount) !== EPaymentStatus.PAID) {
      throw new BadRequestException(
        `Invoice ${source.invoiceRef ?? ""} is not fully paid — only a paid invoice can be returned. Edit its line items instead.`.replace("  ", " "),
      );
    }
    if (source.companyId !== input.companyId) {
      throw new BadRequestException(
        "The invoice belongs to a different client",
      );
    }
    if (source.billingCurrency !== input.billingCurrency) {
      throw new BadRequestException(
        `The invoice is in ${source.billingCurrency} — the credit note must be in the same currency`,
      );
    }

    const returnable = new Map(
      (await this.returnableLines(source.id)).map((line) => [line.id, line]),
    );
    const asked = new Map<string, number>();
    for (const item of lineItems) {
      // A line with no source is a charge of its own (a fee, an adjustment).
      if (!item.sourceLineItemId) continue;
      if (!returnable.has(item.sourceLineItemId)) {
        throw new BadRequestException(
          "One or more lines are not lines of the invoice being returned",
        );
      }
      asked.set(
        item.sourceLineItemId,
        roundMoney(
          dec(asked.get(item.sourceLineItemId) ?? 0).plus(item.quantity ?? 1),
        ).toNumber(),
      );
    }
    for (const [lineId, quantity] of asked) {
      const line = returnable.get(lineId)!;
      if (quantity > line.returnableQuantity) {
        throw new BadRequestException(
          `"${line.description}" has only ${line.returnableQuantity} left to return — ${quantity} is too much`,
        );
      }
    }
    return source;
  }

  /**
   * How much of a billing has been settled by something other than a payment
   * recorded on it: posted receipts allocated to it, and credit notes whose
   * credit was set against it.
   */
  private async settledElsewhere(billingId: string): Promise<number> {
    const [row]: { settled: string }[] = await this.entity.getRepository().query(
      `SELECT
         (SELECT COALESCE(SUM(a."amount"), 0)
            FROM "client_receipt_allocations" a
            JOIN "client_receipts" r ON r."id" = a."clientReceiptId"
            WHERE a."billingId" = $1 AND a."deletedAt" IS NULL
              AND r."deletedAt" IS NULL AND r."status" = 'POSTED')
         + (SELECT COALESCE(SUM(c."creditAppliedAmount"), 0) FROM "billings" c
            WHERE c."creditAppliedBillingId" = $1 AND c."deletedAt" IS NULL
              AND c."status" <> '${EBillingStatus.CANCELLED}') AS "settled"`,
      [billingId],
    );
    return Number(row?.settled) || 0;
  }

  /** A billing that receipts or credit notes have settled is undone from their side first. */
  private async assertNotSettledElsewhere(
    billing: BillingEntity,
    verb: string,
  ): Promise<void> {
    if ((await this.settledElsewhere(billing.id)) > 0) {
      throw new BadRequestException(
        `This billing is settled by a receipt or a credit note — cancel that first, then it can be ${verb}`,
      );
    }
  }

  /**
   * A credit note that is going away gives back the credit it had set against
   * an invoice: that invoice is owed that much again.
   */
  private async releaseCredit(note: BillingEntity): Promise<void> {
    const applied = Number(note.creditAppliedAmount) || 0;
    if (!note.creditAppliedBillingId || !(applied > 0)) return;
    const targetId = note.creditAppliedBillingId;
    await this.entityService
      .getManager(BillingEntity)
      .transaction(async (manager) => {
        const target = await this.lockOne(manager, targetId);
        if (target) {
          await this.addPaid(manager, target, -applied);
          await this.history.appendInTx(manager, {
            billingId: targetId,
            action: EBillingHistoryAction.CREDIT_REMOVED,
            source: "credit",
            message: `Credit of ${note.invoiceRef ?? "a credit note"} removed`,
            metadata: { creditNoteId: note.id, amount: -applied },
          });
        }
        await manager
          .getRepository(BillingEntity)
          .update(note.id, { creditAppliedBillingId: null, creditAppliedAmount: 0 });
        await this.syncCreditStatus(manager, note.id);
      });
  }

  /**
   * Pays part or all of a credit note's credit back to the client, out of a
   * cash account — for a client who would rather have the money than use the
   * credit. What is left can still be set against an invoice, and the other
   * way round. The money out is a `pay` history line carrying `refundAmount`
   * and the account, which the cash book reads as money out.
   */
  async refundCredit(
    id: string,
    input: TRefundClientReceiptData,
  ): Promise<IMessageResponse> {
    await this.salesSettings.requireEnabled("linkedReturns");
    const note = await this.entity.require(id, { access: [] });
    this.assertNotRecipient(note);
    const amount = roundMoney(input.amount);
    const method = input.method ?? EPaymentMethod.CASH;
    if (method === EPaymentMethod.CHECK && !input.chequeNo) {
      throw new BadRequestException("A cheque refund needs the cheque number");
    }

    await this.entityService
      .getManager(BillingEntity)
      .transaction(async (manager) => {
        const row = await this.lockOne(manager, id);
        if (
          !row ||
          row.type !== EBillingType.CREDIT_NOTE ||
          row.status === EBillingStatus.CANCELLED
        ) {
          throw new BadRequestException(
            "Only a credit note that still stands holds a credit",
          );
        }
        const left = roundMoney(
          dec(row.amount)
            .minus(row.paidAmount ?? 0)
            .minus(row.creditAppliedAmount ?? 0),
        );
        if (amount.gt(left)) {
          throw new BadRequestException(
            `Only ${left.toFixed(2)} ${row.billingCurrency} of this credit is left to refund`,
          );
        }
        await this.cashAccounts.requireFor(
          input.cashAccountId,
          row.billingCurrency,
        );
        await this.addPaid(manager, row, amount);
        await this.history.appendInTx(manager, {
          billingId: row.id,
          action: EBillingHistoryAction.CREDIT_REFUNDED,
          source: "pay",
          message: `Refunded to client: ${input.reason}`,
          occurredAt: input.refundDate ?? new Date(),
          metadata: {
            refundAmount: amount.toNumber(),
            cashAccountId: input.cashAccountId,
            method,
            chequeNo: input.chequeNo ?? null,
            reference: input.reference ?? null,
          },
        });
      });

    this.logger.log(`Credit note ${id} refunded ${amount.toFixed(2)}`);
    return { message: `${amount.toNumber().toLocaleString()} refunded to the client` };
  }

  /**
   * Sets a credit note's credit against an unpaid invoice of the same client
   * and currency — as much of it as the invoice still owes. A note's credit
   * sits against one invoice; what the invoice could not take stays with the
   * client, to be paid back or left on their account.
   */
  async applyCredit(
    id: string,
    input: TApplyBillingCreditData,
  ): Promise<IMessageResponse> {
    await this.salesSettings.requireEnabled("linkedReturns");
    const note = await this.entity.require(id, { access: [] });
    this.assertNotRecipient(note);

    const applied = await this.entityService
      .getManager(BillingEntity)
      .transaction(async (manager) => {
        const row = await this.lockOne(manager, id);
        if (
          !row ||
          row.type !== EBillingType.CREDIT_NOTE ||
          row.status === EBillingStatus.CANCELLED
        ) {
          throw new BadRequestException(
            "Only a credit note that still stands holds a credit",
          );
        }
        if (dec(row.creditAppliedAmount).gt(0)) {
          throw new BadRequestException(
            "This credit note is already set against an invoice — its credit stays with that one",
          );
        }
        // What was paid back to the client is no longer theirs to use.
        const available = roundMoney(
          dec(row.amount).minus(row.paidAmount ?? 0),
        );
        if (available.lte(0)) {
          throw new BadRequestException(
            "This credit note has no credit left to apply",
          );
        }
        if (!row.companyId) {
          throw new BadRequestException("This credit note names no client");
        }

        const target = (
          await this.lockForPayment(
            manager,
            row.companyId,
            [input.billingId],
            row.billingCurrency,
          )
        ).get(input.billingId)!;
        const outstanding = dec(target.amount).minus(target.paidAmount ?? 0);
        if (outstanding.lte(0)) {
          throw new BadRequestException(
            `Invoice ${target.invoiceRef ?? ""} is already paid in full`,
          );
        }
        const amount = roundMoney(
          outstanding.lt(available) ? outstanding : available,
        ).toNumber();
        await this.addPaid(manager, target, amount);
        await this.history.appendInTx(manager, {
          billingId: target.id,
          action: EBillingHistoryAction.CREDIT_APPLIED,
          source: "credit",
          message: `Credit of ${note.invoiceRef ?? "a credit note"} applied`,
          metadata: { creditNoteId: note.id, amount },
        });
        await manager.getRepository(BillingEntity).update(row.id, {
          creditAppliedBillingId: target.id,
          creditAppliedAmount: amount,
        });
        await this.syncCreditStatus(manager, row.id);
        return { amount, targetId: target.id, invoiceRef: target.invoiceRef };
      });

    await this.announceSettled([applied.targetId]);

    this.logger.log(`Credit note ${id} applied to ${applied.targetId}`);
    return {
      message: `${applied.amount.toLocaleString()} set against invoice ${applied.invoiceRef ?? ""}`.trim(),
    };
  }

  /**
   * A client's invoices that are not fully paid, oldest first — what a
   * receipt or a credit note can be set against.
   */
  async outstanding(
    companyId: string,
    /** Only invoices in this currency — a receipt settles its own. */
    currency?: string,
    /** Only these invoices — a receipt checks just the ones it names. */
    ids?: string[],
  ): Promise<IOutstandingBilling[]> {
    if (ids && ids.length === 0) return [];
    const page = await this.outstandingRows(
      { companyId, currency, ids, page: 1, limit: 500 },
      true,
    );
    return page.data;
  }

  /** The same invoices, a page at a time and narrowed by a search box. */
  outstandingPage(
    query: TOutstandingBillingsPageQuery,
  ): Promise<IPaginatedResponse<IOutstandingBilling>> {
    return this.outstandingRows(query, false);
  }

  private async outstandingRows(
    query: {
      companyId: string;
      currency?: string;
      ids?: string[];
      page: number;
      limit: number;
      search?: string;
    },
    all: boolean,
  ): Promise<IPaginatedResponse<IOutstandingBilling>> {
    const { currency, ids } = query;
    const page = await this.entity.list(
      {
        page: query.page,
        limit: query.limit,
        companyId: query.companyId,
        search: query.search || undefined,
        sortBy: "issueDate",
        sortOrder: "ASC",
      },
      {
        access: {
          type: "custom",
          apply: (qb, alias) => {
            qb.andWhere(`${alias}.type IN (:...chargeTypes)`, {
              chargeTypes: CHARGE_TYPES,
            })
              .andWhere(`${alias}.status NOT IN (:...deadStatuses)`, {
                deadStatuses: DEAD_STATUSES,
              })
              .andWhere(`${alias}.amount > COALESCE(${alias}.paidAmount, 0)`);
            if (currency) {
              qb.andWhere(`${alias}.billingCurrency = :settleCurrency`, {
                settleCurrency: currency,
              });
            }
            if (ids) {
              qb.andWhere(`${alias}.id IN (:...outstandingIds)`, {
                outstandingIds: ids,
              });
            }
            return qb;
          },
        },
        skipPagination: all,
      },
    );
    return {
      ...page,
      data: page.data.map((row) => ({
        id: row.id,
        invoiceRef: row.invoiceRef,
        title: row.title,
        issueDate: row.issueDate,
        dueDate: row.dueDate,
        amount: row.amount,
        paidAmount: Number(row.paidAmount) || 0,
        outstandingAmount: roundMoney(
          dec(row.amount).minus(row.paidAmount ?? 0),
        ).toNumber(),
        currency: row.billingCurrency,
      })),
    } as IPaginatedResponse<IOutstandingBilling>;
  }

  /** One billing, held until the transaction ends. */
  private lockOne(
    manager: EntityManager,
    id: string,
  ): Promise<BillingEntity | null> {
    return manager.getRepository(BillingEntity).findOne({
      where: { id },
      lock: { mode: "pessimistic_write" },
      // The eager company join cannot be locked — and is not needed here.
      loadEagerRelations: false,
    });
  }

  /**
   * The invoices a receipt or a credit note is about to settle, held until
   * the transaction ends. Each must be this client's, still standing and in
   * the currency of what is being set against it.
   */
  async lockForPayment(
    manager: EntityManager,
    companyId: string,
    billingIds: string[],
    currency: string,
  ): Promise<Map<string, BillingEntity>> {
    const ids = [...new Set(billingIds)];
    const rows = ids.length
      ? await manager.getRepository(BillingEntity).find({
          where: { id: In(ids) },
          lock: { mode: "pessimistic_write" },
          loadEagerRelations: false,
        })
      : [];
    const usable = rows.filter(
      (row) =>
        row.companyId === companyId &&
        CHARGE_TYPES.includes(row.type) &&
        !DEAD_STATUSES.includes(row.status) &&
        !row.deletedAt,
    );
    if (usable.length !== ids.length) {
      throw new BadRequestException(
        "One or more invoices are not standing invoices of this client",
      );
    }
    const foreign = usable.find((row) => row.billingCurrency !== currency);
    if (foreign) {
      throw new BadRequestException(
        `Invoice ${foreign.invoiceRef ?? ""} is in ${foreign.billingCurrency}, not ${currency} — amounts in different currencies cannot be set against each other`,
      );
    }
    return new Map(usable.map((row) => [row.id, row]));
  }

  /**
   * Moves what has been paid on an invoice by `delta` (negative to undo).
   * Paid in full, in part or not at all follows from the figure — nothing
   * else is kept.
   */
  async addPaid(
    manager: EntityManager,
    billing: BillingEntity,
    delta: TDecimalInput,
  ): Promise<void> {
    const next = roundMoney(dec(billing.paidAmount ?? 0).plus(delta));
    const paid = next.lt(0) ? 0 : next.toNumber();
    billing.paidAmount = paid;
    await manager
      .getRepository(BillingEntity)
      .update(billing.id, { paidAmount: paid });
    // On a credit note, paid is what went back to the client.
    if (billing.type === EBillingType.CREDIT_NOTE) {
      await this.syncCreditStatus(manager, billing.id);
    }
  }

  /**
   * A credit note's `creditStatus`, worked out again from its amount and what
   * is used of it — paid back or set against an invoice. Called wherever one
   * of those changes. Anything other than a credit note is left alone.
   */
  async syncCreditStatus(manager: EntityManager, id: string): Promise<void> {
    const repo = manager.getRepository(BillingEntity);
    const row = await repo.findOne({
      where: { id },
      select: { id: true, type: true, amount: true, paidAmount: true, creditAppliedAmount: true },
    });
    if (!row || row.type !== EBillingType.CREDIT_NOTE) return;
    const used = dec(row.paidAmount ?? 0).plus(row.creditAppliedAmount ?? 0);
    await repo.update(id, {
      creditStatus: creditNoteStatusOf(row.amount, used.toNumber()),
    });
  }

  /** Records one invoice payment in the same transaction as its source document. */
  async recordPayment(
    manager: EntityManager,
    billing: BillingEntity,
    delta: TDecimalInput,
    input: {
      source: "receipt";
      /** The receipt the money came on — its details go on the history line. */
      receipt: {
        id: string;
        documentNo: string;
        receiptDate: Date | string;
        method: string;
        chequeNo: string | null;
        chequeDate: string | null;
        reference: string | null;
        cashAccountId: string | null;
      };
      /** Set when a cancelled receipt takes its payment back: the reason. */
      reversalReason?: string;
    },
  ): Promise<void> {
    await this.addPaid(manager, billing, delta);
    const { receipt } = input;
    await this.history.appendInTx(manager, {
      billingId: billing.id,
      action:
        input.reversalReason !== undefined
          ? EBillingHistoryAction.PAYMENT_REVERSED
          : EBillingHistoryAction.PAYMENT_RECEIVED,
      source: input.source,
      message: input.reversalReason !== undefined
        ? `Receipt ${receipt.documentNo} cancelled: ${input.reversalReason}`
        : `Paid on receipt ${receipt.documentNo}`,
      metadata: {
        // Where the invoice stands after this payment.
        status: billingDisplayStatus(billing),
        paidAmount: roundMoney(delta).toNumber(),
        billingPaidAmount: billing.paidAmount,
        totalAmount: Number(billing.amount),
        outstanding: roundMoney(
          dec(billing.amount).minus(billing.paidAmount ?? 0),
        ).toNumber(),
        billingCurrency: billing.billingCurrency,
        receiptId: receipt.id,
        receiptDocNo: receipt.documentNo,
        receiptDate: receipt.receiptDate,
        method: receipt.method,
        chequeNo: receipt.chequeNo,
        chequeDate: receipt.chequeDate,
        reference: receipt.reference,
        cashAccountId: receipt.cashAccountId,
      },
    });
  }

  /**
   * After receipts or credit have settled invoices: each one that is now paid
   * in full is announced as `pay` announces it, so the receipt email and the
   * notifications go out the same way.
   */
  async announceSettled(billingIds: string[]): Promise<void> {
    for (const id of new Set(billingIds)) {
      const entity = await this.get(id).catch(() => null);
      if (
        !entity ||
        DEAD_STATUSES.includes(entity.status) ||
        paymentStatusOf(entity.amount, entity.paidAmount) !== EPaymentStatus.PAID
      ) {
        continue;
      }
      this.events.emitEntity({
        source: "billing",
        operation: "paid",
        entity,
        entityId: id,
        tableName: "billings",
        data: { paidAmount: entity.paidAmount },
      });
    }
  }

  /**
   * The amount to store: always the grand total derived from the line items
   * (0 with none). Callers never supply it — subscription invoices and Excel
   * imports send line items like the create form does.
   */
  private resolveAmount(
    input: {
      lineItems?: { quantity?: number; unitPrice: number; isTaxable?: boolean }[];
      taxRate?: number;
      bedTax?: number | null;
      fedPayable?: number | null;
      discount?: number | null;
      extraTax?: number | null;
      furtherTax?: number | null;
      stWithheldAtSource?: number | null;
    },
  ): number {
    if (!input.lineItems?.length) return 0;
    return calculateBillingTotals({
      lineItems: input.lineItems,
      taxRate: input.taxRate,
      bedTax: input.bedTax,
      fedPayable: input.fedPayable,
      discount: input.discount,
      extraTax: input.extraTax,
      furtherTax: input.furtherTax,
      stWithheldAtSource: input.stWithheldAtSource,
    }).grandTotal;
  }

  /**
   * Every rate on a billing is a percentage of the subtotal; the one formula
   * lives in `calculateBillingTotals` (contracts), shared with the invoice
   * renderer and the client so a change moves every screen at once.
   *
   * The subtotal comes from the line items, not `billing.amount`, because the
   * taxable / non-taxable split is per line: sales tax (or FED, when set)
   * applies only to the taxable ones.
   */
  computeTotals(
    billing: BillingEntity,
    lineItems: BillingLineItemEntity[] = [],
  ): IBillingTotals {
    return calculateBillingTotals({
      lineItems: lineItems.map((item) => ({
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        isTaxable: item.isTaxable,
      })),
      taxRate: billing.taxRate,
      bedTax: billing.bedTax,
      fedPayable: billing.fedPayable,
      discount: billing.discount,
      extraTax: billing.extraTax,
      furtherTax: billing.furtherTax,
      stWithheldAtSource: billing.stWithheldAtSource,
    });
  }
}
