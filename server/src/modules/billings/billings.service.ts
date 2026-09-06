import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import {
  EBillingStatus,
  EInventoryMovementType,
  EResource,
  type IBillingTotals,
  type IPaginatedResponse,
  type TBillingListQuery,
  type TCreateBillingData,
  type TCreateBillingResponse,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import type { EntityQueryConfig } from "../../common/query";
import { ProductsService } from "../products";
import { BillingEntity, BillingLineItemEntity } from "./entities";

export const BILLING_QUERY: EntityQueryConfig = {
  alias: "billing",
  searchable: ["title", "description", "invoiceRef"],
  sortable: ["createdAt", "updatedAt", "issueDate", "dueDate", "amount", "status"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: {
    status: { type: "eq", column: "status" },
    type: { type: "eq", column: "type" },
    recipientUserId: { type: "eq", column: "recipientUserId" },
  },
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
  }

  list(query: TBillingListQuery): Promise<IPaginatedResponse<BillingEntity>> {
    return this.entity.list(query, { access: [] });
  }

  async create(input: TCreateBillingData): Promise<TCreateBillingResponse> {
    const row = await this.entity.create({
      title: input.title,
      description: input.description ?? null,
      status: EBillingStatus.PENDING,
      amount: String(input.amount),
      taxRate: String(input.taxRate ?? 0),
      issueDate: new Date(input.issueDate),
      dueDate: new Date(input.dueDate),
      type: input.type,
      billingCurrency: input.billingCurrency,
      conversionRate:
        input.conversionRate != null ? String(input.conversionRate) : null,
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
      bedTax: input.bedTax != null ? String(input.bedTax) : null,
    });

    for (const item of input.lineItems ?? []) {
      await this.lineItemEntity.create({
        billingId: row.id,
        description: item.description,
        quantity: String(item.quantity ?? 1),
        unitPrice: String(item.unitPrice),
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

    this.logger.log(`Billing created: ${row.id}`);
    return { message: "Billing created successfully", id: row.id };
  }

  get(id: string): Promise<BillingEntity | null> {
    return this.entity.get(id, { access: [] });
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
