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
import type { ClientSubscriptionEntity } from "../entities";
import { ClientSubscriptionsService } from "../client-subscriptions.service";
import { ClientSubscriptionEmailService } from "./client-subscription-email.service";

/**
 * Payback-style side effects for the client-subscription lifecycle: the
 * emails, and a notification to the client at every step.
 */
@Injectable()
export class ClientSubscriptionEventListener {
  private readonly logger = new Logger(ClientSubscriptionEventListener.name);

  constructor(
    private readonly clientSubscriptions: ClientSubscriptionsService,
    private readonly users: BaseUsersService,
    private readonly emails: ClientSubscriptionEmailService,
    private readonly notifications: NotificationDispatcher,
  ) {}

  /**
   * Tell the two sides of a client subscription: the client, and the admins of
   * the business it is with. Whoever made the change is left out by the
   * dispatcher, so each side hears about what the other did.
   */
  private async notifyClient(
    row: ClientSubscriptionEntity,
    kind: "activated" | "reactivated" | "upgraded" | "cancelled" | "suspended",
  ): Promise<void> {
    const plan = row.clientSubscription?.title ?? "a plan";
    const who = row.client?.user?.fullName ?? "A client";
    const metadata = { clientSubscriptionId: row.id, event: kind };
    const content = {
      activated: {
        title: "Subscription active",
        client: `Your subscription to "${plan}" is now active.`,
        admins: `${who} is now subscribed to "${plan}".`,
        type: ENotificationType.SUCCESS,
      },
      reactivated: {
        title: "Subscription reactivated",
        client: `Your subscription to "${plan}" is active again.`,
        admins: `${who}'s subscription to "${plan}" was reactivated.`,
        type: ENotificationType.SUCCESS,
      },
      upgraded: {
        title: "Plan changed",
        client: `Your subscription has moved to "${plan}". Unused time on your previous plan is credited.`,
        admins: `${who} has moved to "${plan}".`,
        type: ENotificationType.SUCCESS,
      },
      cancelled: {
        title: "Subscription cancelled",
        client: `Your subscription to "${plan}" has been cancelled. No further invoices will be raised for it.`,
        admins: `${who}'s subscription to "${plan}" was cancelled.`,
        type: ENotificationType.WARNING,
      },
      suspended: {
        title: "Subscription suspended",
        client: `Your subscription to "${plan}" has been suspended and access has ended.`,
        admins: `${who}'s subscription to "${plan}" was suspended.`,
        type: ENotificationType.WARNING,
      },
    }[kind];

    await this.notifications.notify({
      recipients: [row.client?.userId],
      title: content.title,
      message: content.client,
      type: content.type,
      priority: ENotificationPriority.NORMAL,
      entityType: "client-subscription",
      metadata,
    });
    await this.notifications.notify({
      recipients: await this.notifications.tenantAdmins(row.tenantId),
      title: content.title,
      message: content.admins,
      type: content.type,
      priority: ENotificationPriority.NORMAL,
      entityType: "client-subscription",
      metadata,
    });
  }

  @OnEvent("clientsubscription.suspended")
  async onSuspended(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      if (!payload.entityId) return;
      const row = await this.resolveRow(payload);
      if (row) await this.notifyClient(row, "suspended");
    });
  }

  @OnEvent("clientsubscription.upgraded")
  async onUpgraded(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      if (!payload.entityId) return;
      const row = await this.resolveRow(payload);
      if (row) await this.notifyClient(row, "upgraded");
    });
  }

  @OnEvent("clientsubscription.activated")
  async onActivated(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      if (!payload.entityId) return;
      try {
        const row = await this.resolveRow(payload);
        if (!row) return;
        await this.notifyClient(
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

  @OnEvent("clientsubscription.cancelled")
  async onCancelled(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      if (!payload.entityId) return;
      try {
        const row = await this.resolveRow(payload);
        if (!row) return;
        await this.notifyClient(row, "cancelled");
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
  ): Promise<ClientSubscriptionEntity | null> {
    const fromPayload = payload.entity as ClientSubscriptionEntity | undefined;
    if (fromPayload?.client && fromPayload.clientSubscription) {
      return fromPayload;
    }
    try {
      return await this.clientSubscriptions.get(payload.entityId!);
    } catch {
      if (fromPayload?.client) return fromPayload;
      this.logger.warn(
        `Client subscription ${payload.entityId} not loadable for email — skipped`,
      );
      return null;
    }
  }

  private async sendFor(
    row: ClientSubscriptionEntity,
    kind: "activated" | "cancelled",
  ): Promise<void> {
    const client = row.client;
    if (!client?.userId) {
      this.logger.warn(`${kind} ${row.id}: client/owner missing — skip email`);
      return;
    }
    const owner = await this.users.findById(client.userId);
    if (!owner?.email) {
      this.logger.warn(`${kind} ${row.id}: owner email missing — skip email`);
      return;
    }
    if (kind === "activated") {
      if (!row.clientSubscription) {
        this.logger.warn(`${kind} ${row.id}: plan missing — skip email`);
        return;
      }
      await this.emails.sendActivated({
        client,
        owner,
        plan: row.clientSubscription,
      });
      return;
    }
    await this.emails.sendCancelled({
      client,
      owner,
      plan: row.clientSubscription,
    });
  }
}
