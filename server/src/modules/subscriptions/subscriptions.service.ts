import { Injectable, Logger, NotFoundException, OnModuleInit } from "@nestjs/common";
import {
  EResource,
  type IMessageResponse,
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
};

/** Decimal columns are strings on the entity. */
function asDecimalRow(
  input: Pick<TCreateSubscriptionData, "price" | "integrationFee">,
): Pick<SubscriptionEntity, "price" | "integrationFee"> {
  return {
    price: String(input.price),
    integrationFee:
      input.integrationFee != null ? String(input.integrationFee) : null,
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

  list(query: TSubscriptionListQuery) {
    return this.entity.list(query, { access: [] });
  }

  async get(id: string): Promise<SubscriptionEntity> {
    const row = await this.entity.get(id, { access: [] });
    if (!row) throw new NotFoundException("Subscription not found");
    return row;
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
      subscription: this.toDto(row),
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
    if (price !== undefined) decimals.price = String(price);
    if (integrationFee !== undefined) {
      decimals.integrationFee =
        integrationFee != null ? String(integrationFee) : null;
    }
    const row = await this.entity.update(id, { ...rest, ...decimals });
    this.logger.log(`Subscription updated: ${row.id}`);
    return { message: "Subscription updated successfully" };
  }

  private toDto(row: SubscriptionEntity): ISubscription {
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      status: row.status,
      sortOrder: row.sortOrder,
      color: row.color,
      price: Number(row.price),
      discountPercentage: row.discountPercentage,
      integrationFee:
        row.integrationFee != null ? Number(row.integrationFee) : null,
      yearlyDiscount: row.yearlyDiscount,
      frequency: row.frequency,
      features: row.features,
      autoRenewal: row.autoRenewal,
      trialPeriod: row.trialPeriod,
      billingCurrency: row.billingCurrency,
      sendBillingsToFBR: row.sendBillingsToFBR,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
