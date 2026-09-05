import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { EventsModule } from "../../common/events";
import { ScheduleModule } from "../../common/schedule";
import { BillingsModule } from "../billings";
import { BusinessSubscriptionsModule } from "../business-subscriptions";
import { BusinessSubscriptionBillingsController } from "./business-subscription-billings.controller";
import { BusinessSubscriptionBillingsService } from "./business-subscription-billings.service";
import { BusinessSubscriptionBillingEntity } from "./entities";
import { BusinessSubscriptionBillingEventListener } from "./services";

@Module({
  imports: [
    TypeOrmModule.forFeature([BusinessSubscriptionBillingEntity]),
    RolesModule,
    EventsModule,
    ScheduleModule,
    BillingsModule,
    BusinessSubscriptionsModule,
  ],
  controllers: [BusinessSubscriptionBillingsController],
  providers: [
    BusinessSubscriptionBillingsService,
    BusinessSubscriptionBillingEventListener,
  ],
  exports: [BusinessSubscriptionBillingsService, TypeOrmModule],
})
export class BusinessSubscriptionBillingsModule {}
