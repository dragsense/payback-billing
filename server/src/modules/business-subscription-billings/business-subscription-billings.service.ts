import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import {
  EResource,
  ESubscriptionFrequency,
  type IBusinessSubscriptionBilling,
  type IMessageResponse,
  type IPaginatedResponse,
  type TBusinessSubscriptionBillingListQuery,
  type TCreateBusinessSubscriptionBillingData,
  type TCreateBusinessSubscriptionBillingResponse,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import type { EntityQueryConfig } from "../../common/query";
import { BusinessSubscriptionBillingEntity } from "./entities";

export const BUSINESS_SUBSCRIPTION_BILLING_QUERY: EntityQueryConfig = {
  alias: "businessSubscriptionBilling",
  searchable: [],
  sortable: ["createdAt", "initiatedAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: {
    businessSubscriptionId: {
      type: "eq",
      column: "businessSubscriptionId",
    },
    billingId: { type: "eq", column: "billingId" },
  },
};

@Injectable()
export class BusinessSubscriptionBillingsService implements OnModuleInit {
  private readonly logger = new Logger(
    BusinessSubscriptionBillingsService.name,
  );
  private readonly entity: IBoundEntityService<BusinessSubscriptionBillingEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
  ) {
    this.entity = this.entityService.bind(
      BusinessSubscriptionBillingEntity,
      BUSINESS_SUBSCRIPTION_BILLING_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(
      EResource.BUSINESS_SUBSCRIPTION_BILLINGS,
    );
    ActivityLogRegistry.register({
      module: "business-subscription-billings",
      endpoints: ["/api/business-subscription-billings"],
      methods: ["POST", "DELETE"],
    });
  }

  list(
    query: TBusinessSubscriptionBillingListQuery,
  ): Promise<IPaginatedResponse<IBusinessSubscriptionBilling>> {
    return this.entity.list(
      {
        ...query,
        _relations: query._relations ?? ["billing", "businessSubscription"],
      },
      { access: [] },
    );
  }

  async create(
    input: TCreateBusinessSubscriptionBillingData,
  ): Promise<TCreateBusinessSubscriptionBillingResponse> {
    const row = await this.entity.create({
      businessSubscriptionId: input.businessSubscriptionId,
      billingId: input.billingId,
      timezone: input.timezone ?? null,
      selectedFrequency:
        input.selectedFrequency ?? ESubscriptionFrequency.MONTHLY,
      initiatedAt: input.initiatedAt
        ? new Date(input.initiatedAt)
        : new Date(),
    });
    this.logger.log(`Business subscription billing linked: ${row.id}`);
    return {
      message: "Business subscription billing created successfully",
      id: row.id,
    };
  }

  async link(input: {
    businessSubscriptionId: string;
    billingId: string;
    selectedFrequency: ESubscriptionFrequency;
    timezone?: string | null;
  }): Promise<BusinessSubscriptionBillingEntity> {
    return this.entity.create({
      businessSubscriptionId: input.businessSubscriptionId,
      billingId: input.billingId,
      selectedFrequency: input.selectedFrequency,
      timezone: input.timezone ?? null,
      initiatedAt: new Date(),
    });
  }

  async remove(id: string): Promise<IMessageResponse> {
    await this.entity.softDelete(id, undefined, { access: [] });
    return { message: "Business subscription billing deleted successfully" };
  }
}
