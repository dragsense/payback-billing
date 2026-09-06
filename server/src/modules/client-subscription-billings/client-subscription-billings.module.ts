import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { ScheduleModule } from "../../common/schedule";
import { BillingsModule } from "../billings";
import { ClientSubscriptionsModule } from "../client-subscriptions";
import { ClientSubscriptionBillingsController } from "./client-subscription-billings.controller";
import { ClientSubscriptionBillingsService } from "./client-subscription-billings.service";
import { ClientSubscriptionBillingEntity } from "./entities";
import { ClientSubscriptionBillingEventListener } from "./services";

@Module({
  imports: [
    TypeOrmModule.forFeature([ClientSubscriptionBillingEntity]),
    RolesModule,
    ScheduleModule,
    BillingsModule,
    ClientSubscriptionsModule,
  ],
  controllers: [ClientSubscriptionBillingsController],
  providers: [
    ClientSubscriptionBillingsService,
    ClientSubscriptionBillingEventListener,
  ],
  exports: [ClientSubscriptionBillingsService, TypeOrmModule],
})
export class ClientSubscriptionBillingsModule {}
