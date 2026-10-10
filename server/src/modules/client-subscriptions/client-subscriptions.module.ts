import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import {
  BaseNotificationsModule,
  BaseUsersModule,
  RolesModule,
} from "../../common/base";
import { EventsModule } from "../../common/events";
import { ScheduleModule } from "../../common/schedule";
import { BillingsModule } from "../billings";
import { CompaniesModule } from "../companies";
import { ClientSubscriptionPlansModule } from "../client-subscription-plans";
import { ClientSubscriptionHistoryController } from "./controllers/client-subscription-history.controller";
import { ClientSubscriptionsController } from "./client-subscriptions.controller";
import { ClientSubscriptionsService } from "./client-subscriptions.service";
import {
  ClientSubscriptionBillingEntity,
  ClientSubscriptionEntity,
  ClientSubscriptionHistoryEntity,
} from "./entities";
import {
  ClientSubscriptionBillingEventListener,
  ClientSubscriptionEmailService,
  ClientSubscriptionEventListener,
  ClientSubscriptionHistoryService,
} from "./services";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ClientSubscriptionEntity,
      ClientSubscriptionHistoryEntity,
      ClientSubscriptionBillingEntity,
    ]),
    RolesModule,
    EventsModule,
    BaseUsersModule,
    BaseNotificationsModule,
    ClientSubscriptionPlansModule,
    ScheduleModule,
    BillingsModule,
    CompaniesModule,
  ],
  controllers: [
    ClientSubscriptionsController,
    ClientSubscriptionHistoryController,
  ],
  providers: [
    ClientSubscriptionsService,
    ClientSubscriptionHistoryService,
    ClientSubscriptionEmailService,
    ClientSubscriptionEventListener,
    ClientSubscriptionBillingEventListener,
  ],
  exports: [
    ClientSubscriptionsService,
    ClientSubscriptionHistoryService,
    TypeOrmModule,
  ],
})
export class ClientSubscriptionsModule {}
