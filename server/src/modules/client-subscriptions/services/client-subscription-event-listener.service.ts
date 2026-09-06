import { Injectable, Logger } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { BaseUsersService } from "../../../common/base";
import {
  runWithEventContext,
  type EventPayload,
} from "../../../common/events";
import type { ClientSubscriptionEntity } from "../entities";
import { ClientSubscriptionsService } from "../client-subscriptions.service";
import { ClientSubscriptionEmailService } from "./client-subscription-email.service";

/** Payback-style side effects for client-subscription lifecycle (emails). */
@Injectable()
export class ClientSubscriptionEventListener {
  private readonly logger = new Logger(ClientSubscriptionEventListener.name);

  constructor(
    private readonly clientSubscriptions: ClientSubscriptionsService,
    private readonly users: BaseUsersService,
    private readonly emails: ClientSubscriptionEmailService,
  ) {}

  @OnEvent("clientsubscription.activated")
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

  @OnEvent("clientsubscription.cancelled")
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
  ): Promise<ClientSubscriptionEntity | null> {
    const fromPayload = payload.entity as ClientSubscriptionEntity | undefined;
    if (fromPayload?.client && fromPayload.clientSubscription) {
      return fromPayload;
    }
    try {
      return await this.clientSubscriptions.get(payload.entityId!, [
        "client",
        "clientSubscription",
      ]);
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
