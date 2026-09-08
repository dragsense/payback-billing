import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import {
  EResource,
  ESubscriptionFeatures,
  ESubscriptionStatus,
  type IBusinessSubscription,
  type ISubscription,
  type IMessageResponse,
  type IPaginatedResponse,
  type TBusinessSubscriptionListQuery,
  type TCreateBusinessSubscriptionData,
  type TCreateBusinessSubscriptionResponse,
  type TUpgradeBusinessSubscriptionData,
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
        operations: [
          "activated",
          "upgraded",
          "cancelled",
          "suspended",
          "expired",
        ],
      },
    });
  }

  list(
    query: TBusinessSubscriptionListQuery,
  ): Promise<IPaginatedResponse<IBusinessSubscription>> {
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

  /**
   * The single current assignment for a business (a business may have at
   * most one non-deleted row — see `BusinessSubscriptionEntity`), or `null`
   * if none is active.
   */
  async getActive(
    businessId: string,
  ): Promise<IBusinessSubscription | null> {
    return this.entity.get(
      { businessId, isActive: true },
      { access: [], _relations: ["business", "business.user", "subscription"] },
    );
  }

  /** A business may only ever have one non-deleted assignment row. */
  async create(
    input: TCreateBusinessSubscriptionData,
  ): Promise<TCreateBusinessSubscriptionResponse> {
    const existing = await this.entity.get(
      { businessId: input.businessId },
      { access: [] },
    );
    if (existing) {
      throw new ConflictException(
        "This business already has a subscription. Use activate or upgrade instead.",
      );
    }

    const plan = await this.requireActiveSubscription(input.subscriptionId);
    const isActive = input.isActive ?? false;
    const includeIntegrationFee = input.includeIntegrationFee ?? false;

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
      businessIntegrationId: input.businessIntegrationId ?? null,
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

  /** Access continues until `accessUntil` (the period already paid for). */
  cancel(id: string): Promise<IMessageResponse> {
    return this.deactivateWithStatus(
      id,
      "cancelled",
      "BUSINESS_SUBSCRIPTION_CANCELLED",
      "Business subscription cancelled",
      false,
    );
  }

  /** Access ends immediately — `accessUntil` is reset to now. */
  suspend(id: string): Promise<IMessageResponse> {
    return this.deactivateWithStatus(
      id,
      "suspended",
      "BUSINESS_SUBSCRIPTION_SUSPENDED",
      "Business subscription suspended",
      true,
    );
  }

  /** Access ends immediately — `accessUntil` is reset to now. */
  expire(id: string): Promise<IMessageResponse> {
    return this.deactivateWithStatus(
      id,
      "expired",
      "BUSINESS_SUBSCRIPTION_EXPIRED",
      "Business subscription expired",
      true,
    );
  }

  /** Written by the billing listener after each invoice (paid-through date). */
  async updateAccessUntil(id: string, date: Date | null): Promise<void> {
    await this.entity.update(id, { accessUntil: date }, undefined, {
      access: [],
    });
  }

  /**
   * Portal access for `BusinessAccessGuard` — the current assignment (active
   * one if present, else the most recently touched row) grants access while
   * a trial is running or `accessUntil` hasn't passed yet.
   */
  async getPortalAccess(businessId: string): Promise<{
    hasAccess: boolean;
    accessUntil: Date | null;
    isTrialActive: boolean;
  }> {
    const page = await this.entity.list(
      { page: 1, limit: 1, businessId, sortBy: "updatedAt", sortOrder: "DESC" },
      { access: [], skipPagination: true },
    );
    const rows = page.data;
    if (rows.length === 0) {
      return { hasAccess: false, accessUntil: null, isTrialActive: false };
    }

    const now = Date.now();
    const current = rows.find((row) => row.isActive) ?? rows[0];
    const trialEndsAt = current.trialEndsAt
      ? new Date(current.trialEndsAt)
      : null;
    const isTrialActive = Boolean(
      trialEndsAt && trialEndsAt.getTime() > now,
    );
    const accessUntil = current.accessUntil
      ? new Date(current.accessUntil)
      : null;
    const hasAccess =
      isTrialActive || (accessUntil != null && accessUntil.getTime() >= now);

    return { hasAccess, accessUntil, isTrialActive };
  }

  /**
   * Effective plan features for the business's current subscription — its
   * plan's `features` plus `business.includeFeatures`, minus
   * `business.excludeFeatures`. Empty when there's no active assignment.
   */
  async getSubscriptionFeatures(
    businessId: string,
  ): Promise<ESubscriptionFeatures[]> {
    const page = await this.entity.list(
      {
        page: 1,
        limit: 1,
        businessId,
        sortBy: "updatedAt",
        sortOrder: "DESC",
        _relations: ["business", "subscription"],
      },
      { access: [], skipPagination: true },
    );
    const current = page.data.find((row) => row.isActive);
    if (!current) return [];

    const exclude = new Set(current.business?.excludeFeatures ?? []);
    const combined = new Set<ESubscriptionFeatures>([
      ...(current.subscription?.features ?? []),
      ...(current.business?.includeFeatures ?? []),
    ]);
    for (const feature of exclude) combined.delete(feature);
    return Array.from(combined);
  }

  /**
   * Switches an active assignment to a different plan. Unused paid time on
   * the old plan (`accessUntil` at the moment of upgrade) is credited
   * against the new plan's first invoice by the billing listener.
   */
  async upgrade(
    id: string,
    input: TUpgradeBusinessSubscriptionData,
  ): Promise<IMessageResponse> {
    const row = await this.get(id);
    if (!row.isActive) {
      throw new BadRequestException("Business subscription is not active");
    }
    if (input.subscriptionId === row.subscriptionId) {
      throw new BadRequestException("Already subscribed to this plan");
    }
    const oldPlan = row.subscription;
    const newPlan = await this.requireActiveSubscription(input.subscriptionId);
    const oldAccessUntil = row.accessUntil ?? null;
    const includeIntegrationFee = input.includeIntegrationFee ?? false;

    await this.entity.update(
      id,
      {
        subscriptionId: newPlan.id,
        selectedFrequency: input.selectedFrequency ?? row.selectedFrequency,
      },
      undefined,
      { access: [] },
    );

    await this.history.append({
      businessSubscriptionId: id,
      status: ESubscriptionStatus.ACTIVE,
      source: "BUSINESS_SUBSCRIPTION_UPGRADED",
      message: `Upgraded from "${oldPlan?.title ?? row.subscriptionId}" to "${newPlan.title}"`,
      metadata: {
        oldSubscriptionId: row.subscriptionId,
        newSubscriptionId: newPlan.id,
      },
      startDate: new Date(),
    });

    this.events.emitEntity({
      source: "businesssubscription",
      operation: "upgraded",
      entityId: id,
      tableName: "business_subscriptions",
      data: {
        currentUserId: RequestContext.get("userId"),
        businessId: row.businessId,
        oldSubscriptionId: row.subscriptionId,
        oldPrice: oldPlan?.price ?? null,
        oldFrequency: input.selectedFrequency ?? row.selectedFrequency ?? null,
        oldAccessUntil: oldAccessUntil ? oldAccessUntil.toISOString() : null,
        newSubscriptionId: newPlan.id,
        includeIntegrationFee,
      },
    });

    this.logger.log(`Business subscription upgraded: ${id} -> ${newPlan.id}`);
    return { message: "Business subscription upgraded successfully" };
  }

  /** Hard remove — cancels first (if active), then soft-deletes the row. */
  async remove(id: string): Promise<IMessageResponse> {
    const row = await this.get(id);
    if (row.isActive) {
      await this.cancel(id);
    }
    await this.entity.softDelete(id, undefined, { access: [] });
    this.logger.log(`Business subscription deleted: ${id}`);
    return { message: "Business subscription deleted successfully" };
  }

  private async deactivateWithStatus(
    id: string,
    operation: string,
    source: string,
    message: string,
    cutAccessImmediately: boolean,
  ): Promise<IMessageResponse> {
    const row = await this.get(id);
    if (!row.isActive) {
      throw new BadRequestException("Business subscription is not active");
    }

    await this.entity.update(
      id,
      {
        isActive: false,
        ...(cutAccessImmediately ? { accessUntil: new Date() } : {}),
      },
      undefined,
      { access: [] },
    );
    await this.history.append({
      businessSubscriptionId: id,
      status:
        operation === "expired"
          ? ESubscriptionStatus.EXPIRED
          : ESubscriptionStatus.INACTIVE,
      source,
      message,
      startDate: new Date(),
    });

    this.events.emitEntity({
      source: "businesssubscription",
      operation,
      entity: row,
      entityId: id,
      tableName: "business_subscriptions",
      data: {
        currentUserId: RequestContext.get("userId"),
        businessId: row.businessId,
        subscriptionId: row.subscriptionId,
      },
    });
    if (row.business) {
      this.events.emitEntity({
        source: "business",
        operation,
        entity: row.business,
        entityId: row.business.id,
        tableName: "businesses",
        data: { businessSubscriptionId: id },
      });
    }

    this.logger.log(`Business subscription ${operation}: ${id}`);
    return { message: `${message} successfully` };
  }

  /** Plan must exist and be active before assign / activate. */
  private async requireActiveSubscription(
    subscriptionId: string,
  ): Promise<ISubscription> {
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
