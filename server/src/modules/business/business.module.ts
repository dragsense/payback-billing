import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import {
  BaseBusinessModule,
  BaseUsersModule,
  RolesModule,
} from "../../common/base";
import { CompanyInformationModule } from "../company-information";
import { BusinessSubscriptionBillingEntity } from "../business-subscription-billings/entities";
import { BusinessSubscriptionEntity } from "../business-subscriptions/entities";
import { UsersModule } from "../users/users.module";
import { BusinessController } from "./business.controller";
import { BusinessService } from "./business.service";
import { BusinessBillingSummaryService } from "./services/business-billing-summary.service";
import { BusinessEmailService } from "./services/business-email.service";
import { BusinessEventListener } from "./services/business-event-listener.service";

@Module({
  imports: [
    BaseBusinessModule,
    CompanyInformationModule,
    BaseUsersModule,
    UsersModule,
    RolesModule,
    TypeOrmModule.forFeature([
      BusinessSubscriptionEntity,
      BusinessSubscriptionBillingEntity,
    ]),
  ],
  controllers: [BusinessController],
  providers: [
    BusinessService,
    BusinessEmailService,
    BusinessEventListener,
    BusinessBillingSummaryService,
  ],
  exports: [BusinessService],
})
export class BusinessModule {}
