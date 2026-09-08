import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import {
  EResource,
  type IClientSubscriptionBilling,
  type IMessageResponse,
  type IPaginatedResponse,
  type TClientSubscriptionBillingListQuery,
  type TCreateClientSubscriptionBillingData,
  type TCreateClientSubscriptionBillingResponse,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import type { EntityQueryConfig } from "../../common/query";
import { ClientSubscriptionBillingEntity } from "./entities";

export const CLIENT_SUBSCRIPTION_BILLING_QUERY: EntityQueryConfig = {
  alias: "clientSubscriptionBilling",
  searchable: [],
  sortable: ["createdAt", "initiatedAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: {
    clientSubscriptionId: {
      type: "eq",
      column: "clientSubscriptionId",
    },
    billingId: { type: "eq", column: "billingId" },
  },
};

@Injectable()
export class ClientSubscriptionBillingsService implements OnModuleInit {
  private readonly logger = new Logger(ClientSubscriptionBillingsService.name);
  private readonly entity: IBoundEntityService<ClientSubscriptionBillingEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
  ) {
    this.entity = this.entityService.bind(
      ClientSubscriptionBillingEntity,
      CLIENT_SUBSCRIPTION_BILLING_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(
      EResource.CLIENT_SUBSCRIPTION_BILLINGS,
    );
    ActivityLogRegistry.register({
      module: "client-subscription-billings",
      endpoints: ["/api/client-subscription-billings"],
      methods: ["POST", "DELETE"],
    });
  }

  list(
    query: TClientSubscriptionBillingListQuery,
  ): Promise<IPaginatedResponse<IClientSubscriptionBilling>> {
    return this.entity.list(
      {
        ...query,
        _relations: query._relations ?? ["billing", "clientSubscription"],
      },
      { access: [] },
    );
  }

  async create(
    input: TCreateClientSubscriptionBillingData,
  ): Promise<TCreateClientSubscriptionBillingResponse> {
    const row = await this.entity.create({
      clientSubscriptionId: input.clientSubscriptionId,
      billingId: input.billingId,
      timezone: input.timezone ?? null,
      initiatedAt: input.initiatedAt ? new Date(input.initiatedAt) : new Date(),
    });
    this.logger.log(`Client subscription billing linked: ${row.id}`);
    return {
      message: "Client subscription billing created successfully",
      id: row.id,
    };
  }

  async link(input: {
    clientSubscriptionId: string;
    billingId: string;
    timezone?: string | null;
  }): Promise<ClientSubscriptionBillingEntity> {
    return this.entity.create({
      clientSubscriptionId: input.clientSubscriptionId,
      billingId: input.billingId,
      timezone: input.timezone ?? null,
      initiatedAt: new Date(),
    });
  }

  async remove(id: string): Promise<IMessageResponse> {
    await this.entity.softDelete(id, undefined, { access: [] });
    return { message: "Client subscription billing deleted successfully" };
  }
}
