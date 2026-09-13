import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { BusinessIntegrationsModule } from "../business-integrations";
import { SubscriptionEntity } from "./entities";
import { SubscriptionsController } from "./subscriptions.controller";
import { SubscriptionsService } from "./subscriptions.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([SubscriptionEntity]),
    RolesModule,
    // Plan updates re-sync the integrations of businesses on the plan.
    BusinessIntegrationsModule,
  ],
  controllers: [SubscriptionsController],
  providers: [SubscriptionsService],
  exports: [SubscriptionsService, TypeOrmModule],
})
export class SubscriptionsModule {}
