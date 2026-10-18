import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import {
  EPermissionExtraAction,
  EResource,
  ESubscriptionAssignmentStatus,
  ESubscriptionFeatures,
  ESubscriptionStatus,
  EUserLevels,
  EPortalAccessReason,
  type IBusinessSubscription,
  type IPortalAccessStatus,
  type ISubscription,
  type IMessageResponse,
  type TActivateBusinessSubscriptionData,
  type TActivateBusinessSubscriptionResponse,
} from "@payback-billing/contracts";
import { IsNull } from "typeorm";
import { ActivityLogRegistry } from "../../common/activity-logs";
import {
  BaseBusinessService,
  BaseUsersService,
  PermissionsService,
} from "../../common/base";
import { RequestContext } from "../../common/context";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { DomainEventRegistry, EventService } from "../../common/events";
import type { EntityQueryConfig } from "../../common/query";
import { ScheduleService } from "../../common/schedule";
import { BusinessFeaturesService } from "../business-features";
import { SubscriptionsService } from "../subscriptions";
import { BusinessIntegrationsService } from "../business-integrations";
// Direct file import, not the `./services` barrel — the barrel re-exports the
// event listener, which injects this service (circular → DI sees `Object`).
import { BusinessSubscriptionHistoryService } from "./services/business-subscription-history.service";
import { ClientEntity } from "../clients/entities/client.entity";
import { StaffEntity } from "../staff/entities/staff.entity";
import { BusinessSubscriptionEntity } from "./entities";

export const BUSINESS_SUBSCRIPTION_QUERY: EntityQueryConfig = {
  alias: "businessSubscription",
  searchable: [],
  sortable: ["createdAt", "updatedAt", "status"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: {
    businessId: { type: "eq", column: "businessId" },
  },
  // A business owner sees only the subscriptions of businesses they own.
  access: (userLevel: number, userId?: string) =>
    userLevel === EUserLevels.SUPER_ADMIN
      ? {
          type: "custom",
          apply: (qb, alias) =>
            qb.andWhere(
              `"${alias}"."businessId" IN (SELECT "id" FROM "businesses" WHERE "userId" = :ownerUserId)`,
              { ownerUserId: userId },
            ),
        }
      : [],
};

const RELATIONS = ["business", "business.user", "subscription"];

export const PROCESS_BUSINESS_SUBSCRIPTION_BILLING =
  "process-business-subscription-billing";

/**
 * Suspend → access ends now. Cancel → keep the paid-through date; if none was
 * recorded yet (e.g. still in trial), fall back to trial end, else now.
 */
function resolveAccessUntil(
  row: { accessUntil?: Date | null; trialEndsAt?: Date | null },
  cutAccessNow: boolean,
): Date {
  const now = new Date();
  if (cutAccessNow) return now;
  const candidates = [row.accessUntil, row.trialEndsAt]
    .filter((d): d is Date => d != null)
    .map((d) => new Date(d))
    .filter((d) => d.getTime() > now.getTime());
  return candidates.length
    ? new Date(Math.max(...candidates.map((d) => d.getTime())))
    : now;
}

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
    private readonly integrations: BusinessIntegrationsService,
    private readonly businesses: BaseBusinessService,
    private readonly users: BaseUsersService,
    private readonly businessFeatures: BusinessFeaturesService,
    private readonly schedules: ScheduleService,
  ) {
    this.entity = this.entityService.bind(
      BusinessSubscriptionEntity,
      BUSINESS_SUBSCRIPTION_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.BUSINESS_SUBSCRIPTIONS, {
      extraActions: [
        EPermissionExtraAction.CANCEL,
        EPermissionExtraAction.SUSPEND,
      ],
    });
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
        operations: ["activated", "upgraded", "cancelled", "suspended"],
      },
    });
  }

  async get(id: string): Promise<BusinessSubscriptionEntity> {
    const row = await this.entity.get(id, { access: [], _relations: RELATIONS });
    if (!row) throw new NotFoundException("Business subscription not found");
    return row;
  }

  /**
   * The business's ACTIVE row with its plan, or `null`. Unscoped like
   * `getPortalAccess`: the row sits in the platform's tenant.
   */
  getActive(businessId: string): Promise<BusinessSubscriptionEntity | null> {
    return this.entity.get(
      { businessId, status: ESubscriptionAssignmentStatus.ACTIVE },
      { access: [], skipTenantScope: true, _relations: ["subscription"] },
    );
  }

  /** The business's single subscription row (any status), or `null`. */
  getCurrent(businessId: string): Promise<IBusinessSubscription | null> {
    return this.entity.get({ businessId }, { _relations: RELATIONS });
  }

  /**
   * A business has one subscription row. If it exists, switch it to the
   * given plan and activate it; otherwise create it active. Switching plans
   * on an already active row emits `upgraded` so billing credits unused time.
   */
  async activate(
    input: TActivateBusinessSubscriptionData,
    /** From the `X-Timezone` header (`@Timezone()`), not the form. */
    timezone = "UTC",
  ): Promise<TActivateBusinessSubscriptionResponse> {
    const business = await this.businesses.findById(input.businessId);
    if (await this.businesses.isPlatform(business)) {
      throw new BadRequestException(
        "The platform's own business does not take a subscription",
      );
    }
    const plan = await this.requireActivePlan(input.subscriptionId);
    const existing = await this.entity.get(
      { businessId: input.businessId },
      { access: [], _relations: ["subscription"] },
    );
    const isActive = existing?.status === ESubscriptionAssignmentStatus.ACTIVE;
    const sameFrequency =
      (existing?.selectedFrequency ?? null) === (input.selectedFrequency ?? null);
    // Re-activating the same active plan would bill and schedule it twice.
    // A frequency-only change mid-period isn't prorated: cancel and
    // reactivate instead.
    if (isActive && existing.subscriptionId === plan.id) {
      throw new BadRequestException(
        sameFrequency
          ? "Business already has this plan active"
          : "To change the billing frequency, cancel the subscription and reactivate it",
      );
    }
    const includeIntegrationFee = input.includeIntegrationFee ?? false;
    const fields = {
      subscriptionId: plan.id,
      selectedFrequency: input.selectedFrequency ?? null,
      timezone,
      status: ESubscriptionAssignmentStatus.ACTIVE,
    };

    const row = existing
      ? await this.entity.update(existing.id, fields, undefined, { access: [] })
      : await this.entity.create({
          ...fields,
          businessId: input.businessId,
          trialEndsAt: this.trialEnd(plan),
        });

    // A plan change on an active row replaces its schedule and credits
    // unused time; anything else is a fresh activation.
    const isUpgrade = isActive;

    // Enable the plan's integration types, disable the ones it excludes.
    await this.integrations.syncWithPlan(
      input.businessId,
      plan.integrationTypes ?? [],
    );

    await this.history.append({
      businessSubscriptionId: row.id,
      status: ESubscriptionStatus.ACTIVE,
      source: isUpgrade
        ? "BUSINESS_SUBSCRIPTION_UPGRADED"
        : "BUSINESS_SUBSCRIPTION_ACTIVATION",
      message: isUpgrade
        ? `Switched from "${existing.subscription?.title ?? existing.subscriptionId}" to "${plan.title}"`
        : "Subscription activated",
      startDate: new Date(),
      metadata: {
        businessId: input.businessId,
        subscriptionId: plan.id,
        includeIntegrationFee,
      },
    });

    this.events.emitEntity({
      source: "businesssubscription",
      operation: isUpgrade ? "upgraded" : "activated",
      entityId: row.id,
      tableName: "business_subscriptions",
      data: {
        currentUserId: RequestContext.get("userId"),
        businessId: input.businessId,
        includeIntegrationFee,
        // An earlier cancelled/suspended row brought back — the notice says so.
        reactivated: Boolean(existing) && !isUpgrade,
        ...(isUpgrade && {
          oldSubscriptionId: existing.subscriptionId,
          oldPrice: existing.subscription?.price ?? null,
          oldFrequency: existing.selectedFrequency ?? null,
          oldAccessUntil: existing.accessUntil
            ? new Date(existing.accessUntil).toISOString()
            : null,
        }),
      },
    });
    this.events.emitEntity({
      source: "business",
      operation: "activated",
      entityId: input.businessId,
      tableName: "businesses",
      data: { businessSubscriptionId: row.id, includeIntegrationFee },
    });

    this.logger.log(`Business subscription activated: ${row.id}`);
    return { message: "Business subscription activated successfully", id: row.id };
  }

  /** Access continues until `accessUntil` (the period already paid for). */
  cancel(id: string): Promise<IMessageResponse> {
    return this.deactivate(id, ESubscriptionAssignmentStatus.CANCELLED, "cancelled", false);
  }

  /** Access ends immediately — `accessUntil` is reset to now. */
  suspend(id: string): Promise<IMessageResponse> {
    return this.deactivate(id, ESubscriptionAssignmentStatus.SUSPENDED, "suspended", true);
  }

  /** Written by the billing listener after each invoice (paid-through date). */
  async updateAccessUntil(id: string, date: Date | null): Promise<void> {
    await this.entity.update(id, { accessUntil: date }, undefined, {
      access: [],
    });
  }

  /**
   * `portalAccess` on the caller's own staff or client record. Admins have no
   * such record and always pass; so does a staff or client user whose record
   * cannot be found, which is not this check's business to refuse.
   */
  private async hasPersonalPortalAccess(user: {
    id?: string;
    level?: EUserLevels | number;
    tenantId: string | null;
  }): Promise<boolean> {
    if (!user.id || !user.tenantId) return true;
    const where = {
      userId: user.id,
      tenantId: user.tenantId,
      deletedAt: IsNull(),
    };
    const row =
      user.level === EUserLevels.STAFF
        ? await this.entityService
            .getRepository(StaffEntity)
            .findOne({ where, select: ["id", "portalAccess"] })
        : user.level === EUserLevels.CLIENT
          ? await this.entityService
              .getRepository(ClientEntity)
              .findOne({ where, select: ["id", "portalAccess"] })
          : null;
    return row?.portalAccess !== false;
  }

  /**
   * Whether a business user's (admin / staff / client) portal is open — old
   * Payback's `BusinessGuard`: the host domain's business (else the user's
   * own) must match the user's tenant, its owner must be active, and its
   * subscription must grant access (trial or paid-through `accessUntil`).
   */
  async getPortalStatus(user: {
    id?: string;
    level?: EUserLevels | number;
    tenantId: string | null;
  }): Promise<IPortalAccessStatus> {
    // Always the host's business — the platform's own on the main domain / www —
    // never the user's: a business user on another host is a tenant mismatch.
    // An API-key request is bound to the key's business instead of a host.
    const domain = RequestContext.get("domain");
    const apiKeyBusinessId = RequestContext.get("apiKeyBusinessId");
    const business = apiKeyBusinessId
      ? await this.businesses.findById(apiKeyBusinessId)
      : typeof domain === "string" && domain
        ? await this.businesses.findByDomain(domain)
        : await this.businesses.findPlatform();
    const blocked = (
      reason: EPortalAccessReason,
      businessName: string | null = null,
    ): IPortalAccessStatus => ({
      hasAccess: false,
      reason,
      businessName,
      isTrialActive: false,
      accessUntil: null,
    });

    if (!business) return blocked(EPortalAccessReason.BUSINESS_NOT_FOUND);
    if (business.tenantId !== user.tenantId) {
      return blocked(EPortalAccessReason.TENANT_MISMATCH, business.name);
    }
    const owner = business.userId
      ? await this.users.findById(business.userId, true)
      : null;
    if (!owner?.isActive) {
      return blocked(EPortalAccessReason.OWNER_INACTIVE, business.name);
    }
    // The business is open — but this staff member or client may have had
    // their own access to it switched off.
    if (!(await this.hasPersonalPortalAccess(user))) {
      return blocked(EPortalAccessReason.PORTAL_ACCESS_DISABLED, business.name);
    }

    if (await this.businesses.isPlatform(business)) {
      return {
        hasAccess: true,
        reason: null,
        businessName: business.name,
        isTrialActive: false,
        accessUntil: null,
      };
    }

    const access = await this.getPortalAccess(business.id);
    return {
      hasAccess: access.hasAccess,
      reason: access.hasAccess ? null : EPortalAccessReason.SUBSCRIPTION_INACTIVE,
      businessName: business.name,
      isTrialActive: access.isTrialActive,
      accessUntil: access.accessUntil?.toISOString() ?? null,
    };
  }

  /** Portal access while a trial runs or `accessUntil` hasn't passed. */
  async getPortalAccess(businessId: string): Promise<{
    hasAccess: boolean;
    accessUntil: Date | null;
    isTrialActive: boolean;
  }> {
    // Read from inside the business's tenant; the row sits in the platform's.
    const row = await this.entity.get(
      { businessId },
      { access: [], skipTenantScope: true },
    );
    const now = Date.now();
    const trialEndsAt = row?.trialEndsAt ? new Date(row.trialEndsAt) : null;
    const accessUntil = row?.accessUntil ? new Date(row.accessUntil) : null;
    const isTrialActive = trialEndsAt != null && trialEndsAt.getTime() > now;
    const hasAccess =
      isTrialActive || (accessUntil != null && accessUntil.getTime() >= now);
    return { hasAccess, accessUntil, isTrialActive };
  }

  /**
   * The active plan's `features`, plus the business's own `includeFeatures`,
   * minus its `excludeFeatures`. Empty when nothing is active.
   *
   * The overrides come from `business_features` rather than from columns on
   * `businesses` — same values, read through the module that owns them.
   */
  async getSubscriptionFeatures(
    businessId: string,
  ): Promise<ESubscriptionFeatures[]> {
    const row = await this.entity.get(
      { businessId, status: ESubscriptionAssignmentStatus.ACTIVE },
      {
        access: [],
        skipTenantScope: true,
        _relations: ["business", "subscription"],
      },
    );
    if (!row) return [];

    const overrides = await this.businessFeatures.get(businessId);
    const features = new Set<ESubscriptionFeatures>([
      ...(row.subscription?.features ?? []),
      ...overrides.includeFeatures,
    ]);
    for (const feature of overrides.excludeFeatures) {
      features.delete(feature);
    }
    return Array.from(features);
  }

  private async deactivate(
    id: string,
    status: ESubscriptionAssignmentStatus,
    operation: "cancelled" | "suspended",
    cutAccessNow: boolean,
  ): Promise<IMessageResponse> {
    const row = await this.get(id);
    if (row.status !== ESubscriptionAssignmentStatus.ACTIVE) {
      throw new BadRequestException("Business subscription is not active");
    }

    await this.entity.update(
      id,
      { status, accessUntil: resolveAccessUntil(row, cutAccessNow) },
      undefined,
      { access: [] },
    );
    // Stop future invoices directly — don't rely only on the async event.
    await this.schedules.cancelActiveByEntityActions(id, [
      PROCESS_BUSINESS_SUBSCRIPTION_BILLING,
    ]);
    // No active plan — no integration may stay enabled.
    await this.integrations.syncWithPlan(row.businessId, []);
    await this.history.append({
      businessSubscriptionId: id,
      status: ESubscriptionStatus.INACTIVE,
      source: `BUSINESS_SUBSCRIPTION_${operation.toUpperCase()}`,
      message: `Business subscription ${operation}`,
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
    this.events.emitEntity({
      source: "business",
      operation,
      entity: row.business,
      entityId: row.businessId,
      tableName: "businesses",
      data: { businessSubscriptionId: id },
    });

    this.logger.log(`Business subscription ${operation}: ${id}`);
    return { message: `Business subscription ${operation} successfully` };
  }

  private async requireActivePlan(subscriptionId: string): Promise<ISubscription> {
    const plan = await this.subscriptions.get(subscriptionId);
    if (plan.status !== ESubscriptionStatus.ACTIVE) {
      throw new BadRequestException("Subscription plan is not active");
    }
    return plan;
  }

  private trialEnd(plan: ISubscription): Date | null {
    const days = plan.trialPeriod;
    if (!days || days <= 0) return null;
    const end = new Date();
    end.setUTCDate(end.getUTCDate() + days);
    return end;
  }
}
