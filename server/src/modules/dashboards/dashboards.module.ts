import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { BusinessEntity } from "../../common/base/business/entities/business.entity";
import { BillingEntity } from "../billings/entities/billing.entity";
import { BusinessIntegrationEntity } from "../business-integrations/entities/business-integration.entity";
import { BusinessSubscriptionBillingEntity } from "../business-subscription-billings/entities/business-subscription-billing.entity";
import { BusinessSubscriptionEntity } from "../business-subscriptions/entities/business-subscription.entity";
import {
  PlatformOwnerDashboardController,
  PlatformOwnerDashboardService,
} from "./platform-owner";

@Module({
  imports: [
    RolesModule,
    TypeOrmModule.forFeature([
      BusinessEntity,
      BusinessSubscriptionEntity,
      BusinessSubscriptionBillingEntity,
      BillingEntity,
      BusinessIntegrationEntity,
    ]),
  ],
  controllers: [PlatformOwnerDashboardController],
  providers: [PlatformOwnerDashboardService],
  exports: [PlatformOwnerDashboardService],
})
export class DashboardsModule {}
