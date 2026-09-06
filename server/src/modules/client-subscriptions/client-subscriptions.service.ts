import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import {
  EClientSubscriptionExpiry,
  EClientSubscriptionStatus,
  EResource,
  type IMessageResponse,
  type IPaginatedResponse,
  type TActivateClientSubscriptionData,
  type TClientSubscriptionListQuery,
  type TCreateClientSubscriptionData,
  type TCreateClientSubscriptionResponse,
  type TUpgradeClientSubscriptionData,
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
import { ClientSubscriptionPlansService } from "../client-subscription-plans";
import type { ClientSubscriptionPlanEntity } from "../client-subscription-plans/entities";
import { ClientSubscriptionHistoryService } from "./client-subscription-history.service";
import { ClientSubscriptionEntity } from "./entities";

export const CLIENT_SUBSCRIPTION_QUERY: EntityQueryConfig = {
  alias: "clientSubscription",
  searchable: [
    "client.user.fullName",
    "client.user.email",
    "clientSubscription.title",
  ],
  sortable: ["createdAt", "updatedAt", "isActive", "startDate"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: {
    clientId: { type: "eq", column: "clientId" },
    isActive: { type: "eq", column: "isActive" },
  },
};

const EXPIRY_MONTHS: Record<EClientSubscriptionExpiry, number | null> = {
  [EClientSubscriptionExpiry.AFTER_1_MONTH]: 1,
  [EClientSubscriptionExpiry.AFTER_3_MONTHS]: 3,
  [EClientSubscriptionExpiry.AFTER_6_MONTHS]: 6,
  [EClientSubscriptionExpiry.AFTER_1_YEAR]: 12,
  [EClientSubscriptionExpiry.AFTER_2_YEARS]: 24,
  [EClientSubscriptionExpiry.NEVER]: null,
};

function addMonthsUTC(date: Date, months: number): Date {
  const result = new Date(date);
  result.setUTCMonth(result.getUTCMonth() + months);
  return result;
}

@Injectable()
export class ClientSubscriptionsService implements OnModuleInit {
  private readonly logger = new Logger(ClientSubscriptionsService.name);
  private readonly entity: IBoundEntityService<ClientSubscriptionEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly history: ClientSubscriptionHistoryService,
    private readonly events: EventService,
    private readonly plans: ClientSubscriptionPlansService,
  ) {
    this.entity = this.entityService.bind(
      ClientSubscriptionEntity,
      CLIENT_SUBSCRIPTION_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.CLIENT_SUBSCRIPTIONS);
    ActivityLogRegistry.register({
      module: "client-subscriptions",
      endpoints: ["/api/client-subscriptions"],
      methods: ["POST", "PATCH", "DELETE"],
    });
    DomainEventRegistry.register({
      module: "client-subscriptions",
      events: {
        endpoint: "/api/client-subscriptions",
        source: "clientsubscription",
        operations: [
          "created",
          "scheduled",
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
    query: TClientSubscriptionListQuery,
  ): Promise<IPaginatedResponse<ClientSubscriptionEntity>> {
    return this.entity.list(
      {
        ...query,
        _relations: query._relations ?? ["client", "clientSubscription"],
      },
      { access: [] },
    );
  }

  async get(
    id: string,
    relations: string[] = ["client", "clientSubscription"],
  ): Promise<ClientSubscriptionEntity> {
    const row = await this.entity.get(id, { access: [], _relations: relations });
    if (!row) throw new NotFoundException("Client subscription not found");
    return row;
  }

  /**
   * Assigns a plan to a client. A client may hold multiple simultaneous
   * subscriptions (distinct plans); re-assigning the *same* plan updates the
   * existing row in place rather than duplicating it.
   * Creation never activates — call `activate` after payment/approval.
   */
  async create(
    input: TCreateClientSubscriptionData,
  ): Promise<TCreateClientSubscriptionResponse> {
    const plan = await this.requireEnabledPlan(input.clientSubscriptionId);

    const startDate = input.startDate ? new Date(input.startDate) : new Date();
    const endDate = this.endDateFromPlan(plan, startDate);
    const isScheduled = startDate.getTime() > Date.now();
    const includeSignupFee = input.includeSignupFee ?? false;

    let row = await this.entity.getRepository().findOne({
      where: {
        clientId: input.clientId,
        clientSubscriptionId: input.clientSubscriptionId,
      },
    });

    if (row) {
      row = await this.entity.update(row.id, {
        startDate,
        timezone: input.timezone ?? "UTC",
        businessIntegrationId: input.businessIntegrationId ?? null,
      });
    } else {
      row = await this.entity.create({
        clientId: input.clientId,
        clientSubscriptionId: input.clientSubscriptionId,
        timezone: input.timezone ?? "UTC",
        startDate,
        isActive: false,
        businessIntegrationId: input.businessIntegrationId ?? null,
      });
    }

    await this.history.append({
      clientClientSubscriptionId: row.id,
      status: isScheduled
        ? EClientSubscriptionStatus.SCHEDULED
        : EClientSubscriptionStatus.CREATED,
      source: isScheduled
        ? "CLIENT_SUBSCRIPTION_SCHEDULED"
        : "CLIENT_SUBSCRIPTION_CREATED",
      message: isScheduled
        ? "Client subscription scheduled"
        : "Client subscription created",
      startDate,
      endDate,
    });

    this.events.emitEntity({
      source: "clientsubscription",
      operation: isScheduled ? "scheduled" : "created",
      entityId: row.id,
      tableName: "client_clientSubscriptions",
      data: {
        currentUserId: RequestContext.get("userId"),
        clientId: row.clientId,
        clientSubscriptionId: row.clientSubscriptionId,
        includeSignupFee,
      },
    });

    this.logger.log(`Client subscription assigned: ${row.id}`);
    return { message: "Client subscription assigned successfully", id: row.id };
  }

  /**
   * Activates on payment/approval. A client may have several plans active
   * at once, so this does not deactivate any sibling assignment.
   */
  async activate(
    id: string,
    input: TActivateClientSubscriptionData = {},
    source = "CLIENT_SUBSCRIPTION_ACTIVATION",
  ): Promise<IMessageResponse> {
    const includeSignupFee = input.includeSignupFee ?? false;
    const row = await this.get(id);
    const plan = await this.requireEnabledPlan(row.clientSubscriptionId);

    const latest = await this.history.getLatest(id);
    const startDate = latest?.startDate ?? new Date();
    const endDate = latest?.endDate ?? null;
    const trialEndsAt = this.trialEndsAtFromPlan(plan);

    await this.entity.update(id, { isActive: true, trialEndsAt }, undefined, {
      access: [],
    });
    await this.history.append({
      clientClientSubscriptionId: id,
      status: EClientSubscriptionStatus.ACTIVE,
      source,
      message: "Client subscription activated",
      startDate,
      endDate,
    });

    this.events.emitEntity({
      source: "clientsubscription",
      operation: "activated",
      entityId: id,
      tableName: "client_clientSubscriptions",
      data: {
        currentUserId: RequestContext.get("userId"),
        clientId: row.clientId,
        clientSubscriptionId: row.clientSubscriptionId,
        includeSignupFee,
      },
    });

    this.logger.log(`Client subscription activated: ${id}`);
    return { message: "Client subscription activated successfully" };
  }

  /** Access continues until `accessUntil` (the period already paid for). */
  cancel(id: string): Promise<IMessageResponse> {
    return this.deactivateWithStatus(
      id,
      EClientSubscriptionStatus.CANCELLED,
      "cancelled",
      "CLIENT_SUBSCRIPTION_CANCELLED",
      "Client subscription cancelled",
      false,
    );
  }

  /** Access ends immediately — `accessUntil` is reset to now. */
  suspend(id: string): Promise<IMessageResponse> {
    return this.deactivateWithStatus(
      id,
      EClientSubscriptionStatus.SUSPENDED,
      "suspended",
      "CLIENT_SUBSCRIPTION_SUSPENDED",
      "Client subscription suspended",
      true,
    );
  }

  /** Access ends immediately — `accessUntil` is reset to now. */
  expire(id: string): Promise<IMessageResponse> {
    return this.deactivateWithStatus(
      id,
      EClientSubscriptionStatus.EXPIRED,
      "expired",
      "CLIENT_SUBSCRIPTION_EXPIRED",
      "Client subscription expired",
      true,
    );
  }

  /** Hard remove — same shape as `BusinessSubscriptionsService.remove`. */
  async remove(id: string): Promise<IMessageResponse> {
    const row = await this.get(id);
    if (row.isActive) {
      await this.cancel(id);
    }
    await this.entity.softDelete(id, undefined, { access: [] });
    this.logger.log(`Client subscription deleted: ${id}`);
    return { message: "Client subscription deleted successfully" };
  }

  private async deactivateWithStatus(
    id: string,
    status: EClientSubscriptionStatus,
    operation: string,
    source: string,
    message: string,
    cutAccessImmediately: boolean,
  ): Promise<IMessageResponse> {
    const row = await this.get(id);
    const latest = await this.history.getLatest(id);
    const isDeactivatable =
      row.isActive ||
      latest?.status === EClientSubscriptionStatus.SCHEDULED;
    if (!isDeactivatable) {
      throw new BadRequestException(
        "Client subscription is not active or scheduled",
      );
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
      clientClientSubscriptionId: id,
      status,
      source,
      message,
      startDate: latest?.startDate ?? row.startDate ?? new Date(),
      endDate: latest?.endDate ?? null,
    });

    this.events.emitEntity({
      source: "clientsubscription",
      operation,
      entityId: id,
      tableName: "client_clientSubscriptions",
      data: {
        currentUserId: RequestContext.get("userId"),
        clientId: row.clientId,
        clientSubscriptionId: row.clientSubscriptionId,
      },
    });

    this.logger.log(`Client subscription ${operation}: ${id}`);
    return { message: `${message} successfully` };
  }

  /** Written by the billing listener after each invoice (paid-through date). */
  async updateAccessUntil(id: string, date: Date | null): Promise<void> {
    await this.entity.update(id, { accessUntil: date }, undefined, {
      access: [],
    });
  }

  /**
   * Switches an active assignment to a different plan. Unused paid time on
   * the old plan (`accessUntil` at the moment of upgrade) is credited
   * against the new plan's first invoice by the billing listener.
   */
  async upgrade(
    id: string,
    input: TUpgradeClientSubscriptionData,
  ): Promise<IMessageResponse> {
    const row = await this.get(id);
    if (!row.isActive) {
      throw new BadRequestException("Client subscription is not active");
    }
    if (input.clientSubscriptionId === row.clientSubscriptionId) {
      throw new BadRequestException("Already subscribed to this plan");
    }
    const oldPlan = row.clientSubscription;
    const newPlan = await this.requireEnabledPlan(input.clientSubscriptionId);
    const oldAccessUntil = row.accessUntil ?? null;
    const includeSignupFee = input.includeSignupFee ?? false;

    await this.entity.update(
      id,
      {
        clientSubscriptionId: newPlan.id,
        timezone: input.timezone ?? row.timezone,
      },
      undefined,
      { access: [] },
    );

    const now = new Date();
    await this.history.append({
      clientClientSubscriptionId: id,
      status: EClientSubscriptionStatus.ACTIVE,
      source: "CLIENT_SUBSCRIPTION_UPGRADED",
      message: `Upgraded from "${oldPlan?.title ?? row.clientSubscriptionId}" to "${newPlan.title}"`,
      metadata: {
        oldClientSubscriptionId: row.clientSubscriptionId,
        newClientSubscriptionId: newPlan.id,
      },
      startDate: now,
      endDate: this.endDateFromPlan(newPlan, now),
    });

    this.events.emitEntity({
      source: "clientsubscription",
      operation: "upgraded",
      entityId: id,
      tableName: "client_clientSubscriptions",
      data: {
        currentUserId: RequestContext.get("userId"),
        clientId: row.clientId,
        oldClientSubscriptionId: row.clientSubscriptionId,
        oldPrice: oldPlan?.price ?? null,
        oldBillingFrequency: oldPlan?.billingFrequency ?? null,
        oldAccessUntil: oldAccessUntil ? oldAccessUntil.toISOString() : null,
        newClientSubscriptionId: newPlan.id,
        includeSignupFee,
      },
    });

    this.logger.log(`Client subscription upgraded: ${id} -> ${newPlan.id}`);
    return { message: "Client subscription upgraded successfully" };
  }

  private async requireEnabledPlan(
    clientSubscriptionId: string,
  ): Promise<ClientSubscriptionPlanEntity> {
    const plan = await this.plans.get(clientSubscriptionId);
    if (!plan.enabled) {
      throw new BadRequestException("Client subscription plan is not enabled");
    }
    return plan;
  }

  private endDateFromPlan(
    plan: ClientSubscriptionPlanEntity,
    startDate: Date,
  ): Date | null {
    if (!plan.expiry) return null;
    const months = EXPIRY_MONTHS[plan.expiry];
    return months ? addMonthsUTC(startDate, months) : null;
  }

  private trialEndsAtFromPlan(
    plan: Pick<ClientSubscriptionPlanEntity, "trialPeriod">,
  ): Date | null {
    const days = plan.trialPeriod;
    if (days == null || days <= 0) return null;
    const end = new Date();
    end.setUTCDate(end.getUTCDate() + days);
    return end;
  }
}
