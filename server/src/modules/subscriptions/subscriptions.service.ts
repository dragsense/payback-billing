import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import {
  EResource,
  type IMessageResponse,
  type IPaginatedResponse,
  type ISubscription,
  type TCreateSubscriptionData,
  type TCreateSubscriptionResponse,
  type TSubscriptionListQuery,
  type TUpdateSubscriptionData,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService } from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { DomainEventRegistry } from "../../common/events";
import type { EntityQueryConfig } from "../../common/query";
import { SubscriptionEntity } from "./entities";

export const SUBSCRIPTION_QUERY: EntityQueryConfig = {
  alias: "subscription",
  searchable: ["title", "description"],
  sortable: ["createdAt", "updatedAt", "title", "price", "sortOrder", "status"],
  defaultSort: { field: "sortOrder", order: "ASC" },
  filters: {
    status: { type: "eq", column: "status" },
  },
};

/** Normalizes the optional decimal fields for an entity write. */
function asDecimalRow(
  input: Pick<TCreateSubscriptionData, "price" | "integrationFee">,
): Pick<SubscriptionEntity, "price" | "integrationFee"> {
  return {
    price: input.price,
    integrationFee: input.integrationFee ?? null,
  };
}

@Injectable()
export class SubscriptionsService implements OnModuleInit {
  private readonly logger = new Logger(SubscriptionsService.name);
  private readonly entity: IBoundEntityService<SubscriptionEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
  ) {
    this.entity = this.entityService.bind(
      SubscriptionEntity,
      SUBSCRIPTION_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.SUBSCRIPTIONS);
    ActivityLogRegistry.register({
      module: "subscriptions",
      endpoints: ["/api/subscriptions"],
      methods: ["POST", "PUT", "PATCH", "DELETE"],
    });
    DomainEventRegistry.register({
      module: "subscriptions",
      events: { endpoint: "/api/subscriptions" },
    });
  }

  list(
    query: TSubscriptionListQuery,
  ): Promise<IPaginatedResponse<ISubscription>> {
    return this.entity.list(query, { access: [] });
  }

  get(id: string): Promise<ISubscription> {
    return this.entity.require(id, { access: [] });
  }

  async create(
    input: TCreateSubscriptionData,
  ): Promise<TCreateSubscriptionResponse> {
    const { price, integrationFee, ...rest } = input;
    const row = await this.entity.create({
      ...rest,
      ...asDecimalRow({ price, integrationFee }),
    });
    this.logger.log(`Subscription created: ${row.id}`);
    return {
      message: "Subscription created successfully",
      subscription: row,
    };
  }

  async update(
    id: string,
    input: TUpdateSubscriptionData,
  ): Promise<IMessageResponse> {
    await this.get(id);
    const { price, integrationFee, ...rest } = input;
    const decimals: Partial<
      Pick<SubscriptionEntity, "price" | "integrationFee">
    > = {};
    if (price !== undefined) decimals.price = price;
    if (integrationFee !== undefined) {
      decimals.integrationFee = integrationFee ?? null;
    }
    const row = await this.entity.update(id, { ...rest, ...decimals });
    this.logger.log(`Subscription updated: ${row.id}`);
    return { message: "Subscription updated successfully" };
  }

  async remove(id: string): Promise<IMessageResponse> {
    await this.entity.softDelete(id, undefined, { access: [] });
    return { message: "Subscription plan deleted successfully" };
  }

  async restore(id: string): Promise<IMessageResponse> {
    await this.entity.restore(id, { access: [] });
    return { message: "Subscription plan restored successfully" };
  }
}
