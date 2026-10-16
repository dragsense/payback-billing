import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { IsNull } from "typeorm";
import {
  EResource,
  ESubscriptionAssignmentStatus,
  ESubscriptionStatus,
  filtersFromListSchema,
  subscriptionListQuerySchema,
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
import { countWhere, type EntityQueryConfig } from "../../common/query";
import { SubscriptionEntity } from "./entities";
import { BusinessIntegrationsService } from "../business-integrations";
// Entity-only read (no module import) — business-subscriptions imports this module.
import { BusinessSubscriptionEntity } from "../business-subscriptions/entities/business-subscription.entity";

export const SUBSCRIPTION_QUERY: EntityQueryConfig = {
  alias: "subscription",
  // The platform's plans, offered to every business.
  skipTenantScope: true,
  searchable: ["title", "description"],
  sortable: ["createdAt", "updatedAt", "title", "price", "sortOrder", "status"],
  defaultSort: { field: "sortOrder", order: "ASC" },
  filters: filtersFromListSchema(subscriptionListQuerySchema),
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
    private readonly integrations: BusinessIntegrationsService,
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

  /** The list page's figures, over the plans its filters match. */
  stats(query: TSubscriptionListQuery) {
    const status = (value: ESubscriptionStatus) =>
      countWhere(`"subscription"."status" = '${value}'`);
    return this.entity.stats(
      query,
      {
        active: status(ESubscriptionStatus.ACTIVE),
        inactive: status(ESubscriptionStatus.INACTIVE),
        expired: status(ESubscriptionStatus.EXPIRED),
      },
      { access: [] },
    );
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

    // Plan's integration types changed — re-sync every business actively on it.
    if (input.integrationTypes !== undefined) {
      const assignments = await this.entityService
        .getRepository(BusinessSubscriptionEntity)
        .find({
          where: {
            subscriptionId: id,
            status: ESubscriptionAssignmentStatus.ACTIVE,
            deletedAt: IsNull(),
          },
          select: ["id", "businessId"],
        });
      for (const assignment of assignments) {
        await this.integrations.syncWithPlan(
          assignment.businessId,
          row.integrationTypes ?? [],
        );
      }
    }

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
