import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ServerGatewayModule } from "../../gateways";
import { BaseSettingsModule } from "../settings/base-settings.module";
import { BaseUsersModule } from "../users/base-users.module";
import {
  FcmDeviceTokenEntity,
  NotificationEntity,
  PushSubscriptionEntity,
} from "./entities";
import {
  BaseNotificationsService,
  EmailNotificationService,
  FcmPushService,
  NotificationSenderService,
  PushNotificationService,
} from "./services";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      NotificationEntity,
      PushSubscriptionEntity,
      FcmDeviceTokenEntity,
    ]),
    BaseUsersModule,
    BaseSettingsModule,
    ServerGatewayModule,
  ],
  providers: [
    BaseNotificationsService,
    NotificationSenderService,
    PushNotificationService,
    FcmPushService,
    EmailNotificationService,
  ],
  exports: [
    BaseNotificationsService,
    NotificationSenderService,
    PushNotificationService,
    FcmPushService,
    EmailNotificationService,
    TypeOrmModule,
  ],
})
export class BaseNotificationsModule {}
