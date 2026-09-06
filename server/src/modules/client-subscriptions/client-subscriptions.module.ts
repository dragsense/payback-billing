import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BaseUsersModule, RolesModule } from "../../common/base";
import { EventsModule } from "../../common/events";
import { ClientSubscriptionPlansModule } from "../client-subscription-plans";
import { ClientSubscriptionHistoryService } from "./client-subscription-history.service";
import { ClientSubscriptionsController } from "./client-subscriptions.controller";
import { ClientSubscriptionsService } from "./client-subscriptions.service";
import {
  ClientSubscriptionEntity,
  ClientSubscriptionHistoryEntity,
} from "./entities";
import {
  ClientSubscriptionEmailService,
  ClientSubscriptionEventListener,
} from "./services";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ClientSubscriptionEntity,
      ClientSubscriptionHistoryEntity,
    ]),
    RolesModule,
    EventsModule,
    BaseUsersModule,
    ClientSubscriptionPlansModule,
  ],
  controllers: [ClientSubscriptionsController],
  providers: [
    ClientSubscriptionsService,
    ClientSubscriptionHistoryService,
    ClientSubscriptionEmailService,
    ClientSubscriptionEventListener,
  ],
  exports: [
    ClientSubscriptionsService,
    ClientSubscriptionHistoryService,
    TypeOrmModule,
  ],
})
export class ClientSubscriptionsModule {}
