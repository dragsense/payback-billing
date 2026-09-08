import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BaseUsersModule, RolesModule } from "../../common/base";
import { BusinessIntegrationsModule } from "../business-integrations";
import { CompanyInformationModule } from "../company-information";
import { ClientSubscriptionBillingEntity } from "../client-subscription-billings/entities";
import { ClientSubscriptionEntity } from "../client-subscriptions/entities";
import { UsersModule } from "../users/users.module";
import { ClientsController } from "./clients.controller";
import { ClientsService } from "./clients.service";
import { ClientEntity } from "./entities";
import { ClientBillingSummaryService } from "./services/client-billing-summary.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ClientEntity,
      ClientSubscriptionEntity,
      ClientSubscriptionBillingEntity,
    ]),
    RolesModule,
    BaseUsersModule,
    CompanyInformationModule,
    BusinessIntegrationsModule,
    UsersModule,
  ],
  controllers: [ClientsController],
  providers: [ClientsService, ClientBillingSummaryService],
  exports: [ClientsService, TypeOrmModule],
})
export class ClientsModule {}
