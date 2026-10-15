import { Injectable, Logger } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import {
  ENotificationPriority,
  ENotificationType,
  ETicketPriority,
} from "@payback-billing/contracts";
import { NotificationDispatcher } from "../../common/base";
import {
  runWithEventContext,
  type EventPayload,
} from "../../common/events";
import type { TicketEntity, TicketReplyEntity } from "./entities";

@Injectable()
export class TicketNotificationEventListener {
  private readonly logger = new Logger(TicketNotificationEventListener.name);

  constructor(private readonly notifications: NotificationDispatcher) {}

  @OnEvent("ticket.created")
  async onTicketCreated(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      const ticket = payload.entity as TicketEntity | undefined;
      if (!ticket?.id || !ticket.title || !ticket.priority) {
        this.logger.warn(
          `ticket.created for ${payload.entityId}: ticket details missing — notification skipped`,
        );
        return;
      }

      await this.notifications.notify({
        recipients: await this.notifications.platformOwners(),
        title: "New support ticket",
        message: `"${ticket.title}" was opened (${ticket.priority} priority).`,
        type: ENotificationType.INFO,
        priority:
          ticket.priority === ETicketPriority.URGENT ||
          ticket.priority === ETicketPriority.HIGH
            ? ENotificationPriority.HIGH
            : ENotificationPriority.NORMAL,
        entityType: "ticket",
        metadata: { ticketId: ticket.id, event: "created" },
      });
    });
  }

  @OnEvent("ticket.replied")
  async onTicketReplied(payload: EventPayload): Promise<void> {
    await runWithEventContext(payload, async () => {
      const reply = payload.entity as TicketReplyEntity | undefined;
      const data = payload.data as
        | { ticketTitle?: unknown; ticketOwnerId?: unknown }
        | undefined;
      if (
        !reply?.id ||
        !reply.ticketId ||
        typeof reply.message !== "string" ||
        typeof reply.isInternal !== "boolean" ||
        typeof data?.ticketTitle !== "string" ||
        typeof data.ticketOwnerId !== "string"
      ) {
        this.logger.warn(
          `ticket.replied for ${payload.entityId}: reply details missing — notification skipped`,
        );
        return;
      }

      const excerpt = reply.message.replace(/\s+/g, " ").trim();
      const recipients = await this.notifications.platformOwners();
      await this.notifications.notify({
        recipients: [
          ...(reply.isInternal ? [] : [data.ticketOwnerId]),
          ...recipients,
        ],
        title: reply.isInternal
          ? "Internal note on a ticket"
          : "New reply on a ticket",
        message: `"${data.ticketTitle}": ${
          excerpt.length > 140 ? `${excerpt.slice(0, 137)}…` : excerpt
        }`,
        type: ENotificationType.INFO,
        priority: ENotificationPriority.NORMAL,
        entityType: "ticket",
        metadata: {
          ticketId: reply.ticketId,
          replyId: reply.id,
          event: "reply",
        },
      });
    });
  }
}
