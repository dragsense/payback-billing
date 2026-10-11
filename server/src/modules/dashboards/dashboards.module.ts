import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { BusinessEntity } from "../../common/base/business/entities/business.entity";
import { BillingEntity } from "../billings/entities/billing.entity";
import { BusinessIntegrationEntity } from "../business-integrations/entities/business-integration.entity";
import { BusinessSubscriptionBillingEntity } from "../business-subscriptions/entities";
import { BusinessSubscriptionEntity } from "../business-subscriptions/entities/business-subscription.entity";
import { ClientEntity } from "../clients/entities";
import { ClientSubscriptionEntity } from "../client-subscriptions/entities";
import { ClientSubscriptionBillingEntity } from "../client-subscriptions/entities";
import { ProductEntity } from "../products/entities";
import { StaffEntity } from "../staff/entities";
import { InventorySettingsModule } from "../inventory-settings";
import { StaffModule } from "../staff";
import {
  PlatformOwnerDashboardController,
  PlatformOwnerDashboardService,
} from "./platform-owner";
import {
  BusinessDashboardController,
  BusinessDashboardService,
  BusinessInsightsService,
} from "./business";
import { StaffDashboardController, StaffDashboardService } from "./staff";
import { ClientDashboardController, ClientDashboardService } from "./client";
import { OwnerDashboardController, OwnerDashboardService } from "./owner";

@Module({
  imports: [
    RolesModule,
    InventorySettingsModule,
    StaffModule,
    TypeOrmModule.forFeature([
      BusinessEntity,
      BusinessSubscriptionEntity,
      BusinessSubscriptionBillingEntity,
      BillingEntity,
      BusinessIntegrationEntity,
      ClientEntity,
      ClientSubscriptionEntity,
      ClientSubscriptionBillingEntity,
      ProductEntity,
      StaffEntity,
    ]),
  ],
  controllers: [
    PlatformOwnerDashboardController,
    BusinessDashboardController,
    StaffDashboardController,
    ClientDashboardController,
    OwnerDashboardController,
  ],
  providers: [
    PlatformOwnerDashboardService,
    BusinessDashboardService,
    BusinessInsightsService,
    StaffDashboardService,
    ClientDashboardService,
    OwnerDashboardService,
  ],
  exports: [PlatformOwnerDashboardService],
})
export class DashboardsModule {}
