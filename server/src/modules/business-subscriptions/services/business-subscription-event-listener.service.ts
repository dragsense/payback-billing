import { Injectable, Logger } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { BaseUsersService } from "../../../common/base";
import {
  runWithEventContext,
  type EventPayload,
} from "../../../common/events";
import type { BusinessSubscriptionEntity } from "../entities";
import { BusinessSubscriptionsService } from "../business-subscriptions.service";
import { BusinessSubscriptionEmailService } from "./business-subscription-email.service";

/**
 * Payback-style side effects for subscription lifecycle (emails).
 * Billing schedules live in business-subscription-billings/services.
 */
@Injectable()
export class BusinessSubscriptionEventListener {
  private readonly logger = new Logger(BusinessSubscriptionEventListener.name);

  constructor(
    private readonly businessSubscriptions: BusinessSubscriptionsService,
    private readonly users: BaseUsersService,
    private readonly emails: BusinessSubscriptionEmailService,
  ) {}

  @OnEvent("businesssubscription.activated")
  async onActivated(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      if (!payload.entityId) return;
      try {
        const row = await this.resolveRow(payload);
        if (!row) return;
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
      return await this.businessSubscriptions.get(payload.entityId!, [
        "business",
        "subscription",
      ]);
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
