import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import {
  EResource,
  ESubscriptionStatus,
  type IMessageResponse,
  type IPaginatedResponse,
  type TBusinessSubscriptionListQuery,
  type TCreateBusinessSubscriptionData,
  type TCreateBusinessSubscriptionResponse,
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
import { SubscriptionsService } from "../subscriptions";
import type { SubscriptionEntity } from "../subscriptions/entities";
import { BusinessSubscriptionHistoryService } from "./business-subscription-history.service";
import { BusinessSubscriptionEntity } from "./entities";

export const BUSINESS_SUBSCRIPTION_QUERY: EntityQueryConfig = {
  alias: "businessSubscription",
  searchable: [],
  sortable: ["createdAt", "updatedAt", "isActive"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: {
    businessId: { type: "eq", column: "businessId" },
  },
};

@Injectable()
export class BusinessSubscriptionsService implements OnModuleInit {
  private readonly logger = new Logger(BusinessSubscriptionsService.name);
  private readonly entity: IBoundEntityService<BusinessSubscriptionEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly history: BusinessSubscriptionHistoryService,
    private readonly events: EventService,
    private readonly subscriptions: SubscriptionsService,
  ) {
    this.entity = this.entityService.bind(
      BusinessSubscriptionEntity,
      BUSINESS_SUBSCRIPTION_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.BUSINESS_SUBSCRIPTIONS);
    ActivityLogRegistry.register({
      module: "business-subscriptions",
      endpoints: ["/api/business-subscriptions"],
      methods: ["POST", "PATCH", "DELETE"],
    });
    DomainEventRegistry.register({
      module: "business-subscriptions",
      events: {
        endpoint: "/api/business-subscriptions",
        source: "businesssubscription",
        operations: ["activated", "cancelled"],
      },
    });
  }

  list(
    query: TBusinessSubscriptionListQuery,
  ): Promise<IPaginatedResponse<BusinessSubscriptionEntity>> {
    return this.entity.list(
      {
        ...query,
        _relations: query._relations ?? ["business", "subscription"],
      },
      { access: [] },
    );
  }

  async get(
    id: string,
    relations: string[] = ["business", "business.user", "subscription"],
  ): Promise<BusinessSubscriptionEntity> {
    const row = await this.entity.get(id, {
      access: [],
      _relations: relations,
    });
    if (!row) throw new NotFoundException("Business subscription not found");
    return row;
  }

  async create(
    input: TCreateBusinessSubscriptionData,
  ): Promise<TCreateBusinessSubscriptionResponse> {
    const plan = await this.requireActiveSubscription(input.subscriptionId);
    const isActive = input.isActive ?? false;
    const includeIntegrationFee = input.includeIntegrationFee ?? false;
    if (isActive) {
      await this.deactivateSiblings(input.businessId);
    }

    const trialEndsAt = isActive
      ? this.trialEndsAtFromSubscription(plan)
      : null;

    const row = await this.entity.create({
      businessId: input.businessId,
      subscriptionId: input.subscriptionId,
      selectedFrequency: input.selectedFrequency ?? null,
      timezone: input.timezone ?? "UTC",
      isActive,
      trialEndsAt,
    });

    if (isActive) {
      await this.history.append({
        businessSubscriptionId: row.id,
        status: ESubscriptionStatus.ACTIVE,
        source: "BUSINESS_SUBSCRIPTION_ACTIVATION",
        message: trialEndsAt
          ? "Subscription activated with trial"
          : "Subscription activated on assign",
        startDate: new Date(),
        metadata: {
          businessId: row.businessId,
          subscriptionId: row.subscriptionId,
          includeIntegrationFee,
          trialEndsAt: trialEndsAt?.toISOString() ?? null,
        },
      });
      this.events.emitEntity({
        source: "businesssubscription",
        operation: "activated",
        entityId: row.id,
        tableName: "business_subscriptions",
        data: {
          currentUserId: RequestContext.get("userId"),
          includeIntegrationFee,
        },
      });
    }

    this.logger.log(`Business subscription assigned: ${row.id}`);
    return {
      message: "Business subscription assigned successfully",
      id: row.id,
    };
  }

  async activate(
    id: string,
    input: { includeIntegrationFee?: boolean } = {},
  ): Promise<IMessageResponse> {
    const includeIntegrationFee = input.includeIntegrationFee ?? false;
    const row = await this.get(id);
    const plan = await this.requireActiveSubscription(row.subscriptionId);
    await this.deactivateSiblings(row.businessId, row.id);

    const trialEndsAt = this.trialEndsAtFromSubscription(plan);
    const updated = await this.entity.update(
      id,
      { isActive: true, trialEndsAt },
      undefined,
      { access: [] },
    );

    await this.history.append({
      businessSubscriptionId: id,
      status: ESubscriptionStatus.ACTIVE,
      source: "BUSINESS_SUBSCRIPTION_ACTIVATION",
      message: trialEndsAt
        ? "Subscription activated with trial"
        : "Subscription activated",
      startDate: new Date(),
      metadata: {
        businessId: row.businessId,
        subscriptionId: row.subscriptionId,
        includeIntegrationFee,
        trialEndsAt: trialEndsAt?.toISOString() ?? null,
      },
    });

    this.events.emitEntity({
      source: "businesssubscription",
      operation: "activated",
      entity: updated,
      entityId: id,
      tableName: "business_subscriptions",
      data: {
        currentUserId: RequestContext.get("userId"),
        includeIntegrationFee,
      },
    });

    if (row.business) {
      this.events.emitEntity({
        source: "business",
        operation: "activated",
        entity: row.business,
        entityId: row.business.id,
        tableName: "businesses",
        data: {
          businessSubscriptionId: id,
          includeIntegrationFee,
        },
      });
    }

    this.logger.log(`Business subscription activated: ${id}`);
    return { message: "Business subscription activated successfully" };
  }

  async remove(id: string): Promise<IMessageResponse> {
    const row = await this.get(id);
    if (row.isActive) {
      await this.entity.update(id, { isActive: false }, undefined, {
        access: [],
      });
    }
    this.events.emitEntity({
      source: "businesssubscription",
      operation: "cancelled",
      entity: row,
      entityId: id,
      tableName: "business_subscriptions",
      data: {
        businessId: row.businessId,
        subscriptionId: row.subscriptionId,
      },
    });
    if (row.business) {
      this.events.emitEntity({
        source: "business",
        operation: "cancelled",
        entity: row.business,
        entityId: row.business.id,
        tableName: "businesses",
        data: { businessSubscriptionId: id },
      });
    }
    await this.entity.softDelete(id, undefined, { access: [] });
    this.logger.log(`Business subscription deleted: ${id}`);
    return { message: "Business subscription deleted successfully" };
  }

  private async deactivateSiblings(
    businessId: string,
    exceptId?: string,
  ): Promise<void> {
    const qb = this.entity
      .getRepository()
      .createQueryBuilder()
      .update(BusinessSubscriptionEntity)
      .set({ isActive: false })
      .where("businessId = :businessId", { businessId })
      .andWhere("isActive = true")
      .andWhere("deletedAt IS NULL");
    if (exceptId) {
      qb.andWhere("id != :exceptId", { exceptId });
    }
    await qb.execute();
  }

  /** Plan must exist and be active before assign / activate. */
  private async requireActiveSubscription(
    subscriptionId: string,
  ): Promise<SubscriptionEntity> {
    const plan = await this.subscriptions.get(subscriptionId);
    if (plan.status !== ESubscriptionStatus.ACTIVE) {
      throw new BadRequestException("Subscription plan is not active");
    }
    return plan;
  }

  private trialEndsAtFromSubscription(
    subscription?: { trialPeriod?: number | null } | null,
  ): Date | null {
    const days = subscription?.trialPeriod;
    if (days == null || days <= 0) return null;
    const end = new Date();
    end.setUTCDate(end.getUTCDate() + days);
    return end;
  }
}
