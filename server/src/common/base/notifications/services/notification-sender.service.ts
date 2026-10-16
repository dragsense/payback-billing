import { Injectable, Logger } from "@nestjs/common";
import { BaseSettingsService } from "../../settings/base-settings.service";
import { BaseUsersService } from "../../users/base-users.service";
import { ServerGateway } from "../../../gateways/server.gateway";
import { NotificationEntity } from "../entities/notification.entity";
import { BaseNotificationsService } from "./base-notifications.service";
import { EmailNotificationService } from "./email-notification.service";
import { PushNotificationService } from "./push-notification.service";

@Injectable()
export class NotificationSenderService {
  private readonly logger = new Logger(NotificationSenderService.name);

  constructor(
    private readonly gateway: ServerGateway,
    private readonly settings: BaseSettingsService,
    private readonly usersService: BaseUsersService,
    private readonly pushService: PushNotificationService,
    // Unused while notification emails are off — see `send`.
    private readonly emailService: EmailNotificationService,
    private readonly notificationsService: BaseNotificationsService,
  ) {}

  async createAndSend(
    input: Parameters<BaseNotificationsService["create"]>[0],
  ): Promise<NotificationEntity> {
    const notification = await this.notificationsService.create(input);
    await this.send(notification);
    return notification;
  }

  async send(notification: NotificationEntity): Promise<{
    inApp: boolean;
    push: boolean;
    email: boolean;
  }> {
    const result = { inApp: false, push: false, email: false };
    const recipientId = notification.entityId ?? notification.recipientId;
    if (!recipientId) {
      this.logger.warn(`Notification ${notification.id} has no recipient`);
      return result;
    }

    const user = await this.usersService.findById(recipientId);
    if (!user) {
      this.logger.warn(`Recipient ${recipientId} not found`);
      return result;
    }

    // In-app is not a preference: the notification is already stored and
    // listed, this only delivers it live to an open session.
    try {
      this.gateway.emitToRoom(
        this.userRoom(recipientId),
        "notification",
        notification,
      );
      result.inApp = true;
    } catch (error) {
      this.logger.error(
        `In-app notification failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    // Push is the one channel a user chooses.
    if (await this.pushEnabled(recipientId)) {
      try {
        const push = await this.pushService.sendPushNotification(
          recipientId,
          notification,
        );
        result.push = push.sent > 0;
      } catch (error) {
        this.logger.error(
          `Push notification failed: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }

    // No email here. A notification is not automatically an email: the
    // emails the product sends (paid invoice, subscription changes, …) are
    // written and sent on purpose by the features that own them. Mirroring
    // every notification to the inbox as well would be noise.
    //
    // if (prefs.emailEnabled) {
    //   result.email = await this.emailService.sendForNotification(notification);
    // }

    return result;
  }

  emitRead(recipientId: string, notificationId: string) {
    this.gateway.emitToRoom(
      this.userRoom(recipientId),
      "notificationRead",
      notificationId,
    );
  }

  private userRoom(userId: string) {
    return `user:${userId}`;
  }

  /** `notifications.pushEnabled` in the user's settings — off unless set. */
  private async pushEnabled(recipientId: string): Promise<boolean> {
    try {
      const settings = await this.settings.getSettings(recipientId, undefined, {
        unscoped: true,
      });
      const notifications = (settings.notifications ?? {}) as {
        pushEnabled?: unknown;
      };
      return notifications.pushEnabled === true;
    } catch {
      return false;
    }
  }
}
