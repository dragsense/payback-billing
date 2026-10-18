import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import {
  EClientSubscriptionExpiry,
  EClientSubscriptionStatus,
  EPermissionExtraAction,
  EResource,
  ESubscriptionAssignmentStatus,
  type IClientSubscription,
  type IClientSubscriptionPlan,
  type IMessageResponse,
  type IPaginatedResponse,
  type TClientSubscriptionListQuery,
  type TActivateClientSubscriptionData,
  type TActivateClientSubscriptionResponse,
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
import { ScheduleService } from "../../common/schedule";
import { ClientSubscriptionPlansService } from "../client-subscription-plans";
// Direct file import, not the `./services` barrel — the barrel re-exports the
// event listener, which injects this service (circular → DI sees `Object`).
import { ClientSubscriptionHistoryService } from "./services/client-subscription-history.service";
import { ClientSubscriptionEntity } from "./entities";
import { ClientEntity } from "../clients/entities";
import { ownClientScope } from "./own-client-scope";

export const CLIENT_SUBSCRIPTION_QUERY: EntityQueryConfig = {
  // Not "clientSubscription": that is this entity's own relation to its plan,
  // and a root alias of the same name makes Postgres see the table twice.
  alias: "assignment",
  searchable: [
    "client.user.fullName",
    "client.user.email",
    "clientSubscription.title",
  ],
  sortable: ["createdAt", "updatedAt", "status", "startDate"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: {
    clientId: { type: "eq", column: "clientId" },
    status: { type: "eq", column: "status" },
  },
};

const RELATIONS = ["client", "clientSubscription"];

export const PROCESS_CLIENT_SUBSCRIPTION_BILLING =
  "process-client-subscription-billing";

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

const EXPIRY_MONTHS: Record<EClientSubscriptionExpiry, number | null> = {
  [EClientSubscriptionExpiry.AFTER_1_MONTH]: 1,
  [EClientSubscriptionExpiry.AFTER_3_MONTHS]: 3,
  [EClientSubscriptionExpiry.AFTER_6_MONTHS]: 6,
  [EClientSubscriptionExpiry.AFTER_1_YEAR]: 12,
  [EClientSubscriptionExpiry.AFTER_2_YEARS]: 24,
  [EClientSubscriptionExpiry.NEVER]: null,
};

/** When a plan with an `expiry` ends, counted from `startDate`; `null` = never. */
export function subscriptionEndDate(
  plan: Pick<IClientSubscriptionPlan, "expiry">,
  startDate: Date,
): Date | null {
  const months = plan.expiry ? EXPIRY_MONTHS[plan.expiry] : null;
  if (!months) return null;
  const end = new Date(startDate);
  end.setUTCMonth(end.getUTCMonth() + months);
  return end;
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
    private readonly schedules: ScheduleService,
  ) {
    this.entity = this.entityService.bind(
      ClientSubscriptionEntity,
      CLIENT_SUBSCRIPTION_QUERY,
    );
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.CLIENT_SUBSCRIPTIONS, {
      extraActions: [
        EPermissionExtraAction.CANCEL,
        EPermissionExtraAction.SUSPEND,
      ],
    });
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
        operations: ["activated", "upgraded", "cancelled", "suspended"],
      },
    });
  }

  async get(id: string): Promise<ClientSubscriptionEntity> {
    const row = await this.entity.get(id, { access: [], _relations: RELATIONS });
    if (!row) throw new NotFoundException("Client subscription not found");
    return row;
  }

  /** A client may hold several subscriptions — filter by `clientId` / `status`. */
  async list(
    query: TClientSubscriptionListQuery,
  ): Promise<IPaginatedResponse<IClientSubscription>> {
    const ownClientId = await ownClientScope(this.entityService);
    return this.entity.list(
      {
        ...query,
        ...(ownClientId ? { clientId: ownClientId } : {}),
        _relations: query._relations ?? RELATIONS,
      },
      { access: [] },
    );
  }

  /**
   * A client may hold several plans at once — one row per (client, plan).
   * If that row exists, re-activate it; otherwise create it active.
   */
  async activate(
    input: TActivateClientSubscriptionData,
    /** From the `X-Timezone` header (`@Timezone()`), not the form. */
    timezone = "UTC",
  ): Promise<TActivateClientSubscriptionResponse> {
    const plan = await this.requireEnabledPlan(input.clientSubscriptionId);
    const replaced = input.replacesId
      ? await this.requireReplaceable(input.replacesId, input.clientId, plan.id)
      : null;
    const existing = await this.entity.get(
      { clientId: input.clientId, clientSubscriptionId: plan.id },
      { access: [] },
    );
    if (existing?.status === ESubscriptionAssignmentStatus.ACTIVE) {
      throw new BadRequestException("Client already has this plan active");
    }
    const includeSignupFee = input.includeSignupFee ?? false;
    const startDate = new Date();
    const fields = {
      clientSubscriptionId: plan.id,
      timezone,
      startDate,
      status: ESubscriptionAssignmentStatus.ACTIVE,
    };

    const row = existing
      ? await this.entity.update(existing.id, fields, undefined, { access: [] })
      : await this.entity.create({
          ...fields,
          clientId: input.clientId,
          trialEndsAt: this.trialEnd(plan),
        });

    // Plan change: the old subscription ends now — its unused paid time is
    // credited on the new plan's first invoice (see `upgraded` below), so
    // access isn't kept until its `accessUntil`. Done after the new row is
    // saved, so a failure above leaves the client on the old plan.
    if (replaced) await this.endReplaced(replaced, plan.title);

    await this.history.append({
      clientClientSubscriptionId: row.id,
      status: EClientSubscriptionStatus.ACTIVE,
      source: replaced
        ? "CLIENT_SUBSCRIPTION_UPGRADED"
        : "CLIENT_SUBSCRIPTION_ACTIVATION",
      message: replaced
        ? `Switched from "${replaced.clientSubscription?.title ?? replaced.clientSubscriptionId}" to "${plan.title}"`
        : "Client subscription activated",
      metadata: {
        clientId: input.clientId,
        clientSubscriptionId: plan.id,
        includeSignupFee,
      },
      startDate,
      endDate: subscriptionEndDate(plan, startDate),
    });

    this.events.emitEntity({
      source: "clientsubscription",
      // `upgraded` bills the new plan with the old plan's unused time credited.
      operation: replaced ? "upgraded" : "activated",
      entityId: row.id,
      tableName: "client_clientSubscriptions",
      data: {
        currentUserId: RequestContext.get("userId"),
        clientId: input.clientId,
        clientSubscriptionId: plan.id,
        includeSignupFee,
        // An earlier cancelled/suspended row brought back — the notice says so.
        reactivated: Boolean(existing) && !replaced,
        ...(replaced && {
          replacedId: replaced.id,
          oldClientSubscriptionId: replaced.clientSubscriptionId,
          oldPrice: replaced.clientSubscription?.price ?? null,
          oldBillingFrequency:
            replaced.clientSubscription?.billingFrequency ?? null,
          oldAccessUntil: replaced.accessUntil
            ? new Date(replaced.accessUntil).toISOString()
            : null,
        }),
      },
    });

    this.logger.log(`Client subscription activated: ${row.id}`);
    return { message: "Client subscription activated successfully", id: row.id };
  }

  /** Access continues until `accessUntil` (the period already paid for). */
  cancel(id: string): Promise<IMessageResponse> {
    return this.deactivate(
      id,
      ESubscriptionAssignmentStatus.CANCELLED,
      EClientSubscriptionStatus.CANCELLED,
      "cancelled",
      false,
    );
  }

  /** Access ends immediately — `accessUntil` is reset to now. */
  suspend(id: string): Promise<IMessageResponse> {
    return this.deactivate(
      id,
      ESubscriptionAssignmentStatus.SUSPENDED,
      EClientSubscriptionStatus.SUSPENDED,
      "suspended",
      true,
    );
  }

  /** Written by the billing listener after each invoice (paid-through date). */
  async updateAccessUntil(id: string, date: Date | null): Promise<void> {
    await this.entity.update(id, { accessUntil: date }, undefined, {
      access: [],
    });
  }

  private async deactivate(
    id: string,
    status: ESubscriptionAssignmentStatus,
    historyStatus: EClientSubscriptionStatus,
    operation: "cancelled" | "suspended",
    cutAccessNow: boolean,
  ): Promise<IMessageResponse> {
    const row = await this.get(id);
    // A signed-in client acts on their own plans only; anyone else's is
    // reported as missing rather than forbidden.
    const ownClientId = await ownClientScope(this.entityService);
    if (ownClientId && row.clientId !== ownClientId) {
      throw new NotFoundException("Client subscription not found");
    }
    // A client ends their own plan only when the business has allowed it on
    // their record (`canCancelSubscription`, which needs portal access).
    if (ownClientId) {
      const client = await this.entityService
        .getRepository(ClientEntity)
        .findOne({ where: { id: ownClientId } });
      if (!client?.portalAccess || !client.canCancelSubscription) {
        throw new ForbiddenException(
          "You are not allowed to cancel this subscription. Contact the business.",
        );
      }
    }
    if (row.status !== ESubscriptionAssignmentStatus.ACTIVE) {
      throw new BadRequestException("Client subscription is not active");
    }

    await this.entity.update(
      id,
      { status, accessUntil: resolveAccessUntil(row, cutAccessNow) },
      undefined,
      { access: [] },
    );
    // Stop future invoices directly — don't rely only on the async event.
    await this.schedules.cancelActiveByEntityActions(id, [
      PROCESS_CLIENT_SUBSCRIPTION_BILLING,
    ]);
    await this.history.append({
      clientClientSubscriptionId: id,
      status: historyStatus,
      source: `CLIENT_SUBSCRIPTION_${operation.toUpperCase()}`,
      message: `Client subscription ${operation}`,
      startDate: new Date(),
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
    return { message: `Client subscription ${operation} successfully` };
  }

  /** The client's own active subscription, on a different plan than `planId`. */
  private async requireReplaceable(
    id: string,
    clientId: string,
    planId: string,
  ): Promise<ClientSubscriptionEntity> {
    const row = await this.get(id);
    if (row.clientId !== clientId) {
      throw new NotFoundException("Client subscription not found");
    }
    if (row.status !== ESubscriptionAssignmentStatus.ACTIVE) {
      throw new BadRequestException("Only an active subscription can change plan");
    }
    if (row.clientSubscriptionId === planId) {
      throw new BadRequestException("Client is already on this plan");
    }
    return row;
  }

  /**
   * Ends the subscription being replaced: no access kept (its unused time is
   * credited instead) and no further invoices. No `cancelled` event — this is
   * a plan change, not a cancellation, so no cancellation notice goes out.
   */
  private async endReplaced(
    row: ClientSubscriptionEntity,
    newPlanTitle: string,
  ): Promise<void> {
    await this.entity.update(
      row.id,
      { status: ESubscriptionAssignmentStatus.CANCELLED, accessUntil: new Date() },
      undefined,
      { access: [] },
    );
    await this.schedules.cancelActiveByEntityActions(row.id, [
      PROCESS_CLIENT_SUBSCRIPTION_BILLING,
    ]);
    await this.history.append({
      clientClientSubscriptionId: row.id,
      status: EClientSubscriptionStatus.CANCELLED,
      source: "CLIENT_SUBSCRIPTION_REPLACED",
      message: `Replaced by "${newPlanTitle}"`,
      startDate: new Date(),
    });
  }

  private async requireEnabledPlan(
    clientSubscriptionId: string,
  ): Promise<IClientSubscriptionPlan> {
    const plan = await this.plans.get(clientSubscriptionId);
    if (!plan.enabled) {
      throw new BadRequestException("Client subscription plan is not enabled");
    }
    return plan;
  }

  private trialEnd(plan: IClientSubscriptionPlan): Date | null {
    const days = plan.trialPeriod;
    if (!days || days <= 0) return null;
    const end = new Date();
    end.setUTCDate(end.getUTCDate() + days);
    return end;
  }

}
