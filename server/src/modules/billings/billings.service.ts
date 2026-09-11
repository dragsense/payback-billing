import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import {
  EBillingStatus,
  EIntegrationType,
  ETaxAuthority,
  EInventoryMovementType,
  EResource,
  EUserLevels,
  type IBilling,
  type IBillingOutstandingSummary,
  type IBillingTotals,
  type IInvoiceNumberPreview,
  type IMessageResponse,
  type IPaginatedResponse,
  type TBillingListQuery,
  type TBillingOutstandingQuery,
  type TBillingStatusChangeData,
  type TCreateBillingData,
  type TCreateBillingResponse,
  type TPayBillingData,
  type TUpdateBillingData,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import { RequestContext } from "../../common/context";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { DomainEventRegistry, EventService } from "../../common/events";
import type { EntityQueryConfig } from "../../common/query";
import { BusinessIntegrationsService } from "../business-integrations";
import { ProductsService } from "../products";
import { BillingEntity, BillingLineItemEntity } from "./entities";
// Direct file imports, not the `./services` barrel: the barrel also pulls in
// `billing-import.service`, which imports this file back (circular → undefined).
import { BillingEmailService } from "./services/billing-email.service";
import { BillingHistoryService } from "./services/billing-history.service";

export const BILLING_QUERY: EntityQueryConfig = {
  alias: "billing",
  searchable: ["title", "description", "invoiceRef"],
  sortable: ["createdAt", "updatedAt", "issueDate", "dueDate", "amount", "status"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: {
    status: { type: "eq", column: "status" },
    type: { type: "eq", column: "type" },
    recipientUserId: { type: "eq", column: "recipientUserId" },
    collectedByUserId: { type: "eq", column: "collectedByUserId" },
  },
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

@Injectable()
export class BillingsService implements OnModuleInit {
  private readonly logger = new Logger(BillingsService.name);
  private readonly entity: IBoundEntityService<BillingEntity>;
  private readonly lineItemEntity: IBoundEntityService<BillingLineItemEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly products: ProductsService,
    private readonly history: BillingHistoryService,
    private readonly events: EventService,
    private readonly emails: BillingEmailService,
    private readonly businessIntegrations: BusinessIntegrationsService,
  ) {
    this.entity = this.entityService.bind(BillingEntity, BILLING_QUERY);
    this.lineItemEntity = this.entityService.bind(
      BillingLineItemEntity,
      BILLING_LINE_ITEM_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.BILLINGS);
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
        operations: ["paid"],
      },
    });
  }

  /**
   * Platform owner has no `tenantId` (so the generic tenant-scope filter is a
   * no-op for them) and their own billing view is only the platform's own
   * custom billings, never a cross-tenant aggregate of every business's
   * billings — so force `tenantId IS NULL` explicitly for that level.
   */
  list(query: TBillingListQuery): Promise<IPaginatedResponse<IBilling>> {
    const isPlatformOwner =
      RequestContext.get("userLevel") === EUserLevels.PLATFORM_OWNER;
    return this.entity.list(query, {
      access: isPlatformOwner
        ? {
            type: "custom",
            apply: (qb, alias) => qb.andWhere(`${alias}.tenantId IS NULL`),
          }
        : [],
    });
  }

  async create(input: TCreateBillingData): Promise<TCreateBillingResponse> {
    await this.assertLineAuthorities(input.lineItems ?? []);
    const row = await this.entity.create({
      title: input.title,
      description: input.description ?? null,
      externalRef: input.externalRef ?? null,
      status: EBillingStatus.PENDING,
      amount: input.amount,
      taxRate: input.taxRate ?? 0,
      issueDate: new Date(input.issueDate),
      dueDate: new Date(input.dueDate),
      type: input.type,
      billingCurrency: input.billingCurrency,
      conversionRate: input.conversionRate ?? null,
      notes: input.notes ?? null,
      isCashable: input.isCashable ?? false,
      recipientUserId: input.recipientUserId,
      hsCode: input.hsCode ?? null,
      uoM: input.uoM ?? null,
      saleType: input.saleType ?? null,
      sroNo: input.sroNo ?? null,
      itemNo: input.itemNo ?? null,
      extraTax: input.extraTax ?? null,
      furtherTax: input.furtherTax ?? null,
      stWithheldAtSource: input.stWithheldAtSource ?? null,
      bedTax: input.bedTax ?? null,
    });

    for (const item of input.lineItems ?? []) {
      await this.lineItemEntity.create({
        billingId: row.id,
        description: item.description,
        quantity: item.quantity ?? 1,
        unitPrice: item.unitPrice,
        notes: item.notes ?? null,
        taxAuthority: item.taxAuthority,
        productId: item.productId ?? null,
      });

      // Sale deducts stock immediately — a billing row is the sale record;
      // there is no separate "confirm" step like a purchase's `receive`.
      if (item.productId) {
        await this.products.applyStockChange(
          item.productId,
          -(item.quantity ?? 1),
          EInventoryMovementType.SALE_OUT,
          { referenceType: "billing", referenceId: row.id },
        );
      }
    }

    await this.history.append({
      billingId: row.id,
      status: row.status,
      source: "create",
    });

    this.logger.log(`Billing created: ${row.id}`);
    return { message: "Billing created successfully", id: row.id };
  }

  async update(id: string, input: TUpdateBillingData): Promise<IMessageResponse> {
    const { amount, taxRate, bedTax, ...rest } = input;

    const row = await this.entity.update(
      id,
      {
        ...rest,
        ...(amount !== undefined && { amount }),
        ...(taxRate !== undefined && { taxRate }),
        ...(bedTax !== undefined && { bedTax: bedTax ?? null }),
      },
      undefined,
      { access: [] },
    );

    await this.history.append({
      billingId: row.id,
      status: row.status,
      source: "update",
    });

    return { message: "Billing updated successfully" };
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
      status: row.status,
      source: "notes",
    });

    return { message: "Notes updated successfully" };
  }

  async remove(id: string): Promise<IMessageResponse> {
    const row = await this.entity.require(id, { access: [] });
    await this.history.append({
      billingId: row.id,
      status: row.status,
      source: "delete",
    });
    await this.entity.softDelete(id, undefined, { access: [] });
    return { message: "Billing deleted successfully" };
  }

  /**
   * Sets `paidAmount` directly (the column holds the current total paid, not
   * a running ledger). Fully paid → PAID and (only then) emits `billing.paid`
   * so `BillingEventListenerService` sends the receipt email; otherwise
   * PARTIALLY_PAID with no email — matches "only email when it's paid".
   */
  async pay(id: string, input: TPayBillingData): Promise<IMessageResponse> {
    const existing = await this.entity.require(id, { access: [] });
    this.assertNotRecipient(existing);
    const totals = this.computeTotals(existing);
    const paidAmount = input.paidAmount;
    if (!(paidAmount > 0)) {
      throw new BadRequestException(
        "Amount is required and must be greater than 0",
      );
    }
    if (totals.payable > 0 && paidAmount > totals.payable) {
      throw new BadRequestException(
        `Total payment amount (${paidAmount}) cannot exceed billing amount (${totals.payable})`,
      );
    }
    const status =
      paidAmount >= totals.payable && totals.payable > 0
        ? EBillingStatus.PAID
        : EBillingStatus.PARTIALLY_PAID;

    const row = await this.entity.update(
      id,
      {
        status,
        paidAmount,
        collectedByUserId: RequestContext.get("userId") ?? null,
      },
      undefined,
      { access: [] },
    );

    if (input.documentIds?.length) {
      await this.attachDocuments(id, input.documentIds);
    }

    await this.history.append({
      billingId: row.id,
      status: row.status,
      source: "pay",
      message: input.method ?? undefined,
      metadata: {
        paidAmount,
        method: input.method,
        note: input.note,
        documentIds: input.documentIds ?? [],
      },
    });

    if (status === EBillingStatus.PAID) {
      const withRecipient = await this.entity.get(id, { access: [] });
      if (withRecipient) {
        this.events.emitEntity({
          source: "billing",
          operation: "paid",
          entity: withRecipient,
          entityId: id,
          tableName: "billings",
          data: { paidAmount },
        });
      }
    }

    return { message: "Payment recorded successfully" };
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

    const row = await this.entity.update(
      id,
      { status, attemptedAt: new Date() },
      undefined,
      { access: [] },
    );

    await this.history.append({
      billingId: row.id,
      status,
      source,
      message: input?.message ?? `Status manually updated to ${status}`,
      metadata: {
        ...(input?.metadata ?? {}),
        previousStatus: existing.status,
        billingCurrency: existing.billingCurrency,
      },
    });

    return { message };
  }

  /** Undo a soft delete — `PATCH /billings/:id/restore`. */
  async restore(id: string): Promise<IMessageResponse> {
    const row = await this.entity.restore(id, { access: [] });
    await this.history.append({
      billingId: row.id,
      status: row.status,
      source: "restore",
    });
    return { message: "Billing restored successfully" };
  }

  /**
   * Next invoice number for the current tenant, nothing persisted.
   * The old system drove prefix / date-segment / sequence format from the
   * owner's billing settings; this project has no billing settings block yet,
   * so it falls back to the old `generateInvoiceRef` shape with a sequential
   * (rather than random) suffix derived from the tenant's billing count.
   */
  async previewInvoiceNumber(): Promise<IInvoiceNumberPreview> {
    const page = await this.entity.list({ page: 1, limit: 1 }, { access: [] });
    const date = new Date();
    const datePart = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("");
    const sequence = String(page.total + 1).padStart(5, "0");
    return { invoiceNumber: `INV-${datePart}-${sequence}` };
  }

  /**
   * What a recipient still owes: the N most recent unsettled billings plus
   * per-currency totals. Ports `getOutstandingBillingSummary`. This is the
   * one billing summary — business and client detail pages call it with the
   * owner's / client's user as recipient.
   */
  async getOutstandingSummary(
    userId: string,
    query: TBillingOutstandingQuery,
  ): Promise<IBillingOutstandingSummary> {
    const statuses = [
      EBillingStatus.PENDING,
      EBillingStatus.PARTIALLY_PAID,
      EBillingStatus.OVERDUE,
    ];

    const page = await this.entity.list(
      {
        page: 1,
        limit: 1,
        recipientUserId: userId,
        sortBy: "dueDate",
        sortOrder: "ASC",
      },
      {
        access: {
          type: "in",
          column: "status",
          values: statuses,
          param: "outstandingStatuses",
        },
        skipPagination: true,
      },
    );

    const remaining = (row: BillingEntity) =>
      Math.round(
        (this.computeTotals(row).payable - (Number(row.paidAmount) || 0)) * 100,
      ) / 100;

    const recentBillings = page.data.slice(0, query.limit).map((row) => ({
      id: row.id,
      type: row.type,
      invoiceRef: row.invoiceRef,
      title: row.title,
      status: row.status,
      billingCurrency: row.billingCurrency,
      amount: remaining(row),
      dueDate: new Date(row.dueDate).toISOString(),
    }));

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
      recentBillings,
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
  getReceivableAging(userId: string): Promise<IReceivableAgingRow[]> {
    return this.entity
      .getRepository()
      .createQueryBuilder("billing")
      .leftJoin("billing.recipientUser", "recipientUser")
      .where("billing.recipientUserId = :userId", { userId })
      .andWhere("billing.deletedAt IS NULL")
      .andWhere("billing.status != :paid", { paid: EBillingStatus.PAID })
      .select([
        "billing.id AS id",
        'billing."invoiceRef" AS "invoiceNumber"',
        "recipientUser.email AS email",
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

  /** The recipient of a billing may never pay or re-status their own billing. */
  private assertNotRecipient(billing: BillingEntity): void {
    const userId = RequestContext.get("userId");
    if (userId && billing.recipientUserId === userId) {
      throw new ForbiddenException(
        "Recipient cannot update or pay their own billing",
      );
    }
  }

  /** Clones a billing (+ line items) as a new PENDING billing — no stock re-deduction. */
  async duplicate(id: string): Promise<TCreateBillingResponse> {
    const source = await this.entity.require(id, { access: [] });
    const lineItems = await this.lineItemEntity.list(
      { page: 1, limit: 500, billingId: id },
      { access: [] },
    );

    const row = await this.entity.create({
      title: `${source.title} (copy)`,
      description: source.description,
      status: EBillingStatus.PENDING,
      amount: source.amount,
      taxRate: source.taxRate,
      issueDate: new Date(),
      dueDate: source.dueDate,
      type: source.type,
      billingCurrency: source.billingCurrency,
      conversionRate: source.conversionRate,
      notes: source.notes,
      isCashable: source.isCashable,
      recipientUserId: source.recipientUserId,
      extraTax: source.extraTax,
      furtherTax: source.furtherTax,
      stWithheldAtSource: source.stWithheldAtSource,
      bedTax: source.bedTax,
    });

    for (const item of lineItems.data) {
      await this.lineItemEntity.create({
        billingId: row.id,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        notes: item.notes,
        taxAuthority: item.taxAuthority,
        productId: null,
      });
    }

    await this.history.append({
      billingId: row.id,
      status: row.status,
      source: "duplicate",
      metadata: { duplicatedFrom: id },
    });

    this.logger.log(`Billing ${id} duplicated as ${row.id}`);
    return { message: "Billing duplicated successfully", id: row.id };
  }

  /** Admin-triggered send, regardless of billing status. */
  async sendEmailManually(id: string): Promise<IMessageResponse> {
    const row = await this.entity.require(id, { access: [] });
    await this.emails.sendManual(row);
    await this.history.append({
      billingId: row.id,
      status: row.status,
      source: "email",
    });
    return { message: "Invoice email sent successfully" };
  }

  /** Adds payment proof files to a billing, keeping at most 10 (Payback cap). */
  private async attachDocuments(billingId: string, documentIds: string[]): Promise<void> {
    const relation = this.entity
      .getRepository()
      .createQueryBuilder()
      .relation(BillingEntity, "documents")
      .of(billingId);
    const existing = (await relation.loadMany<{ id: string }>()).map((d) => d.id);
    const toAdd = [...new Set(documentIds)].filter((d) => !existing.includes(d));
    if (existing.length + toAdd.length > 10) {
      throw new BadRequestException("A billing can hold at most 10 payment documents");
    }
    if (toAdd.length) await relation.add(toAdd);
  }

  /**
   * A line may only name a tax authority the business has an enabled
   * integration for — otherwise it could never be submitted.
   */
  private async assertLineAuthorities(
    lineItems: { taxAuthority?: ETaxAuthority }[],
  ): Promise<void> {
    const authorities = new Set(
      lineItems
        .map((item) => item.taxAuthority)
        .filter((a): a is ETaxAuthority => !!a && a !== ETaxAuthority.NONE),
    );
    if (authorities.size === 0) return;
    const enabled = await this.businessIntegrations.listEnabledTypesForTenant(
      RequestContext.get("tenantId") ?? null,
    );
    for (const authority of authorities) {
      if (!enabled.includes(authority as unknown as EIntegrationType)) {
        throw new BadRequestException(
          `Line items can't use ${authority} — the business has no enabled ${authority} integration`,
        );
      }
    }
  }

  get(id: string): Promise<BillingEntity | null> {
    return this.entity.get(id, { access: [], _relations: ["recipientUser", "documents"] });
  }

  /** Excel-import dedup key — one source document per recipient. */
  findByExternalRef(
    externalRef: string,
    recipientUserId: string,
  ): Promise<BillingEntity | null> {
    return this.entity.get({ externalRef, recipientUserId }, { access: [] });
  }

  async getWithDetails(
    id: string,
  ): Promise<(BillingEntity & { lineItems: BillingLineItemEntity[]; totals: IBillingTotals }) | null> {
    const row = await this.get(id);
    if (!row) return null;
    const lineItems = await this.lineItemEntity.list(
      { page: 1, limit: 500, billingId: id },
      { access: [] },
    );
    return {
      ...row,
      lineItems: lineItems.data,
      totals: this.computeTotals(row),
    };
  }

  /**
   * `total` = amount + tax (from taxRate%) + extraTax + furtherTax +
   * bedTax% (both `taxRate` and `bedTax` are percentages — `numeric(5,2)`
   * columns, unlike the flat-amount extra/further tax strings).
   * `withheld` (stWithheldAtSource) is deducted at source, not added, so
   * `payable` = total - withheld (what the recipient actually owes/receives).
   */
  computeTotals(billing: BillingEntity): IBillingTotals {
    const subtotal = Number(billing.amount) || 0;
    const taxAmount = subtotal * ((Number(billing.taxRate) || 0) / 100);
    const extraTax = Number(billing.extraTax) || 0;
    const furtherTax = Number(billing.furtherTax) || 0;
    const bedTax = subtotal * ((Number(billing.bedTax) || 0) / 100);
    const withheld = Number(billing.stWithheldAtSource) || 0;
    const total = subtotal + taxAmount + extraTax + furtherTax + bedTax;
    const payable = total - withheld;
    const round = (n: number) => Math.round(n * 100) / 100;
    return {
      subtotal: round(subtotal),
      taxAmount: round(taxAmount),
      extraTax: round(extraTax),
      furtherTax: round(furtherTax),
      bedTax: round(bedTax),
      withheld: round(withheld),
      total: round(total),
      payable: round(payable),
    };
  }
}
