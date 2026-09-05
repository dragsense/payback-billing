import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import {
  EBillingStatus,
  EResource,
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
import { BillingEntity } from "./entities";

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

@Injectable()
export class BillingsService implements OnModuleInit {
  private readonly logger = new Logger(BillingsService.name);
  private readonly entity: IBoundEntityService<BillingEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
  ) {
    this.entity = this.entityService.bind(BillingEntity, BILLING_QUERY);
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
      furtherTax: input.furtherTax ?? null,
      stWithheldAtSource: input.stWithheldAtSource ?? null,
    });
    this.logger.log(`Billing created: ${row.id}`);
    return { message: "Billing created successfully", id: row.id };
  }

  get(id: string): Promise<BillingEntity | null> {
    return this.entity.get(id, { access: [] });
  }
}
