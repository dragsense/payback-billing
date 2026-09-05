import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BaseUsersModule, RolesModule } from "../../common/base";
import { EventsModule } from "../../common/events";
import { SubscriptionsModule } from "../subscriptions";
import { BusinessSubscriptionHistoryService } from "./business-subscription-history.service";
import { BusinessSubscriptionsController } from "./business-subscriptions.controller";
import { BusinessSubscriptionsService } from "./business-subscriptions.service";
import {
  BusinessSubscriptionEntity,
  BusinessSubscriptionHistoryEntity,
} from "./entities";
import {
  BusinessSubscriptionEmailService,
  BusinessSubscriptionEventListener,
} from "./services";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BusinessSubscriptionEntity,
      BusinessSubscriptionHistoryEntity,
    ]),
    RolesModule,
    EventsModule,
    BaseUsersModule,
    SubscriptionsModule,
  ],
  controllers: [BusinessSubscriptionsController],
  providers: [
    BusinessSubscriptionsService,
    BusinessSubscriptionHistoryService,
    BusinessSubscriptionEmailService,
    BusinessSubscriptionEventListener,
  ],
  exports: [
    BusinessSubscriptionsService,
    BusinessSubscriptionHistoryService,
    TypeOrmModule,
  ],
})
export class BusinessSubscriptionsModule {}
