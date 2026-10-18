import { Injectable, Logger } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import {
  ENotificationPriority,
  ENotificationType,
} from "@payback-billing/contracts";
import {
  BaseUsersService,
  NotificationDispatcher,
} from "../../../common/base";
import {
  runWithEventContext,
  type EventPayload,
} from "../../../common/events";
import type { BusinessSubscriptionEntity } from "../entities";
import { BusinessSubscriptionsService } from "../business-subscriptions.service";
import { BusinessSubscriptionEmailService } from "./business-subscription-email.service";

/**
 * Payback-style side effects for subscription lifecycle (emails).
 * Billing schedules live in business-subscription-billing-event-listener.service.
 */
@Injectable()
export class BusinessSubscriptionEventListener {
  private readonly logger = new Logger(BusinessSubscriptionEventListener.name);

  constructor(
    private readonly businessSubscriptions: BusinessSubscriptionsService,
    private readonly users: BaseUsersService,
    private readonly emails: BusinessSubscriptionEmailService,
    private readonly notifications: NotificationDispatcher,
  ) {}

  /**
   * A business's own plan changed — tell its owner and its admins. Their
   * portal depends on it, so a suspension is urgent.
   */
  private async notifyBusiness(
    row: BusinessSubscriptionEntity,
    kind: "activated" | "reactivated" | "upgraded" | "cancelled" | "suspended",
  ): Promise<void> {
    const business = row.business;
    if (!business) return;
    const plan = row.subscription?.title ?? "its plan";
    const content = {
      activated: {
        title: "Plan active",
        message: `${business.name} is now on the "${plan}" plan.`,
        type: ENotificationType.SUCCESS,
        priority: ENotificationPriority.NORMAL,
      },
      reactivated: {
        title: "Plan reactivated",
        message: `${business.name} is back on the "${plan}" plan.`,
        type: ENotificationType.SUCCESS,
        priority: ENotificationPriority.NORMAL,
      },
      upgraded: {
        title: "Plan changed",
        message: `${business.name} has moved to the "${plan}" plan.`,
        type: ENotificationType.SUCCESS,
        priority: ENotificationPriority.NORMAL,
      },
      cancelled: {
        title: "Plan cancelled",
        message: `The "${plan}" plan for ${business.name} has been cancelled. Portal access ends when the paid period does.`,
        type: ENotificationType.WARNING,
        priority: ENotificationPriority.HIGH,
      },
      suspended: {
        title: "Plan suspended",
        message: `The "${plan}" plan for ${business.name} has been suspended. Its portal is closed until the plan is reactivated.`,
        type: ENotificationType.ERROR,
        priority: ENotificationPriority.URGENT,
      },
    }[kind];

    await this.notifications.notify({
      recipients: [
        business.userId,
        ...(await this.notifications.tenantAdmins(business.tenantId)),
      ],
      ...content,
      entityType: "business-subscription",
      metadata: {
        businessSubscriptionId: row.id,
        businessId: business.id,
        event: kind,
      },
    });
  }

  @OnEvent("businesssubscription.upgraded")
  async onUpgraded(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      if (!payload.entityId) return;
      const row = await this.resolveRow(payload);
      if (row) await this.notifyBusiness(row, "upgraded");
    });
  }

  @OnEvent("businesssubscription.suspended")
  async onSuspended(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      if (!payload.entityId) return;
      const row = await this.resolveRow(payload);
      if (row) await this.notifyBusiness(row, "suspended");
    });
  }

  @OnEvent("businesssubscription.activated")
  async onActivated(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      if (!payload.entityId) return;
      try {
        const row = await this.resolveRow(payload);
        if (!row) return;
        await this.notifyBusiness(
          row,
          payload.data?.reactivated === true ? "reactivated" : "activated",
        );
        await this.sendFor(row, "activated");
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(
          `Failed activated email for ${payload.entityId}: ${message}`,
        );
      }
    });
  }

  @OnEvent("businesssubscription.cancelled")
  async onCancelled(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      if (!payload.entityId) return;
      try {
        const row = await this.resolveRow(payload);
        if (!row) return;
        await this.notifyBusiness(row, "cancelled");
        await this.sendFor(row, "cancelled");
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(
          `Failed cancelled email for ${payload.entityId}: ${message}`,
        );
      }
    });
  }

  private async resolveRow(
    payload: EventPayload,
  ): Promise<BusinessSubscriptionEntity | null> {
    const fromPayload = payload.entity as BusinessSubscriptionEntity | undefined;
    if (fromPayload?.business && fromPayload.subscription) {
      return fromPayload;
    }
    try {
      return await this.businessSubscriptions.get(payload.entityId!);
    } catch {
      if (fromPayload?.business) return fromPayload;
      this.logger.warn(
        `Subscription ${payload.entityId} not loadable for email — skipped`,
      );
      return null;
    }
  }

  private async sendFor(
    row: BusinessSubscriptionEntity,
    kind: "activated" | "cancelled",
  ): Promise<void> {
    const business = row.business;
    if (!business?.userId) {
      this.logger.warn(
        `${kind} ${row.id}: business/owner missing — skip email`,
      );
      return;
    }
    const owner = await this.users.findById(business.userId);
    if (!owner?.email) {
      this.logger.warn(
        `${kind} ${row.id}: owner email missing — skip email`,
      );
      return;
    }
    if (kind === "activated") {
      if (!row.subscription) {
        this.logger.warn(`${kind} ${row.id}: subscription missing — skip email`);
        return;
      }
      await this.emails.sendActivated({
        business,
        owner,
        subscription: row.subscription,
      });
      return;
    }
    await this.emails.sendCancelled({
      business,
      owner,
      subscription: row.subscription,
    });
  }
}
