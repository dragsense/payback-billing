import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BaseBusinessModule, RolesModule } from "../../common/base";
import { EventsModule } from "../../common/events";
import { BusinessIntegrationsController } from "./business-integrations.controller";
import { BusinessIntegrationsService } from "./business-integrations.service";
import {
  BillingIntegrationStatusEntity,
  BusinessIntegrationEntity,
} from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BusinessIntegrationEntity,
      BillingIntegrationStatusEntity,
    ]),
    RolesModule,
    BaseBusinessModule,
    EventsModule,
  ],
  controllers: [BusinessIntegrationsController],
  providers: [BusinessIntegrationsService],
  exports: [BusinessIntegrationsService, TypeOrmModule],
})
export class BusinessIntegrationsModule {}
