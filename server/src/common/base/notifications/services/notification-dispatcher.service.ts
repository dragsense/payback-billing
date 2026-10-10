import { Injectable, Logger } from "@nestjs/common";
import {
  ENotificationPriority,
  ENotificationType,
  EUserLevels,
} from "@payback-billing/contracts";
import { IsNull } from "typeorm";
import { RequestContext } from "../../../context";
import { EntityService } from "../../../database";
import { UserEntity } from "../../users/entities/user.entity";
import { NotificationSenderService } from "./notification-sender.service";

export type TNotifyInput = {
  /** User ids to tell. Blanks and duplicates are dropped. */
  recipients: Array<string | null | undefined>;
  title: string;
  message: string;
  type?: ENotificationType;
  priority?: ENotificationPriority;
  /** What the notification is about, e.g. `billing` — lets the UI link to it. */
  entityType?: string;
  /** Ids and context for that link (`billingId`, `ticketId`, …). */
  metadata?: Record<string, unknown>;
  /**
   * Also tell the user who did it. Off by default: nobody needs a notification
   * for something they have just done themselves.
   */
  includeActor?: boolean;
};

/**
 * The one way features raise notifications.
 *
 * A feature says *who* should know and *what happened*; this takes care of the
 * rest, the same way every time:
 *  - recipients are de-duplicated, and the acting user is left out;
 *  - each one gets an in-app notification (always), plus a push if they have
 *    push switched on — see `NotificationSenderService`;
 *  - it never throws. A notification is a side effect: failing to send one must
 *    not fail, or undo, the action it reports.
 *
 * `tenantAdmins` / `platformOwners` resolve the usual audiences, so features do
 * not each query users for them.
 */
@Injectable()
export class NotificationDispatcher {
  private readonly logger = new Logger(NotificationDispatcher.name);

  constructor(
    private readonly sender: NotificationSenderService,
    private readonly entityService: EntityService,
  ) {}

  /** Returns how many users were notified. */
  async notify(input: TNotifyInput): Promise<number> {
    const actorId = input.includeActor ? null : RequestContext.get("userId");
    const recipients = [
      ...new Set(
        input.recipients.filter(
          (id): id is string => Boolean(id) && id !== actorId,
        ),
      ),
    ];

    let sent = 0;
    for (const recipientId of recipients) {
      try {
        await this.sender.createAndSend({
          title: input.title,
          message: input.message,
          type: input.type ?? ENotificationType.INFO,
          priority: input.priority ?? ENotificationPriority.NORMAL,
          recipientId,
          entityType: input.entityType,
          metadata: input.metadata,
        });
        sent += 1;
      } catch (error) {
        this.logger.error(
          `"${input.title}" to ${recipientId} failed: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }
    return sent;
  }

  /** The admins of a business — the people who run that tenant day to day. */
  async tenantAdmins(tenantId: string | null | undefined): Promise<string[]> {
    if (!tenantId) return [];
    return this.userIds({
      tenantId,
      level: EUserLevels.ADMIN,
      isActive: true,
      deletedAt: IsNull(),
    });
  }

  /** The platform owner(s) — e.g. who answers support tickets. */
  platformOwners(): Promise<string[]> {
    return this.userIds({
      level: EUserLevels.PLATFORM_OWNER,
      isActive: true,
      deletedAt: IsNull(),
    });
  }

  private async userIds(where: Record<string, unknown>): Promise<string[]> {
    try {
      const rows = await this.entityService
        .getRepository(UserEntity)
        .find({ where, select: ["id"] });
      return rows.map((row) => row.id);
    } catch (error) {
      this.logger.error(
        `Recipient lookup failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return [];
    }
  }
}
