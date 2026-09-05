import { Injectable, Logger } from "@nestjs/common";
import type { TNotificationPreferences } from "@payback-billing/contracts";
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

    const prefs = await this.getPreferences(recipientId);

    if (prefs.inAppEnabled) {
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
    }

    if (prefs.pushEnabled) {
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

    if (prefs.emailEnabled) {
      try {
        result.email = await this.emailService.sendForNotification(notification);
      } catch (error) {
        this.logger.error(
          `Email notification failed: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }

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

  private async getPreferences(
    recipientId: string,
  ): Promise<TNotificationPreferences> {
    try {
      const settings = await this.settings.getSettings(recipientId);
      const notifications = (settings.notifications ?? {}) as Partial<
        TNotificationPreferences
      >;
      return {
        inAppEnabled: notifications.inAppEnabled ?? true,
        pushEnabled: notifications.pushEnabled ?? false,
        emailEnabled: notifications.emailEnabled ?? true,
        bellEnabled: notifications.bellEnabled ?? true,
      };
    } catch {
      return {
        inAppEnabled: true,
        pushEnabled: false,
        emailEnabled: true,
        bellEnabled: true,
      };
    }
  }
}
