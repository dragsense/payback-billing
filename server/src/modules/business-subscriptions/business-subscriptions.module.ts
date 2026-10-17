import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import {
  BaseBusinessModule,
  BaseUsersModule,
  RolesModule,
  BaseNotificationsModule,
} from "../../common/base";
import { ApiKeysModule } from "../../common/api-keys";
import { EventsModule } from "../../common/events";
import { ScheduleModule } from "../../common/schedule";
import { BillingsModule } from "../billings";
import { BusinessFeaturesModule } from "../business-features";
import { CompaniesModule } from "../companies";
import { BusinessIntegrationsModule } from "../business-integrations";
import { SubscriptionsModule } from "../subscriptions";
import { BusinessSubscriptionHistoryController } from "./controllers/business-subscription-history.controller";
import { BusinessSubscriptionsController } from "./business-subscriptions.controller";
import { BusinessSubscriptionsService } from "./business-subscriptions.service";
import {
  BusinessSubscriptionEntity,
  BusinessSubscriptionHistoryEntity,
  BusinessSubscriptionBillingEntity,
} from "./entities";
import {
  BusinessSubscriptionApiKeysEventListener,
  BusinessSubscriptionBillingEventListener,
  BusinessSubscriptionEmailService,
  BusinessSubscriptionEventListener,
  BusinessSubscriptionHistoryService,
} from "./services";

@Module({
  imports: [
    BusinessFeaturesModule,
    TypeOrmModule.forFeature([
      BusinessSubscriptionEntity,
      BusinessSubscriptionHistoryEntity,
      BusinessSubscriptionBillingEntity,
    ]),
    RolesModule,
    EventsModule,
    ApiKeysModule,
    BaseUsersModule,
    BaseNotificationsModule,
    BaseBusinessModule,
    SubscriptionsModule,
    ScheduleModule,
    BillingsModule,
    CompaniesModule,
    BusinessIntegrationsModule,
  ],
  controllers: [
    BusinessSubscriptionsController,
    BusinessSubscriptionHistoryController,
  ],
  providers: [
    BusinessSubscriptionsService,
    BusinessSubscriptionHistoryService,
    BusinessSubscriptionEmailService,
    BusinessSubscriptionEventListener,
    BusinessSubscriptionBillingEventListener,
    BusinessSubscriptionApiKeysEventListener,
  ],
  exports: [
    BusinessSubscriptionsService,
    BusinessSubscriptionHistoryService,
    TypeOrmModule,
  ],
})
export class BusinessSubscriptionsModule {}
