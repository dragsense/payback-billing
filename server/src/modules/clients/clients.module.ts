import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BaseUsersModule, RolesModule } from "../../common/base";
import {
  EBackupType,
  EDataImportType,
  EResource,
} from "@payback-billing/contracts";
import { CompaniesModule } from "../companies";
import {
  DataImportsModule,
  createDataImportController,
} from "../data-imports";
import { createBackupController } from "../backups";
import { UsersModule } from "../users/users.module";
import { ClientsController } from "./clients.controller";
import { ClientImportService } from "./client-import.service";
import { ClientsService } from "./clients.service";
import { ClientEntity } from "./entities";
import { ClientSubscriptionEntity } from "../client-subscriptions/entities";

@Module({
  imports: [
    // ClientSubscriptionEntity: read-only, for the deactivate/delete policy.
    TypeOrmModule.forFeature([ClientEntity, ClientSubscriptionEntity]),
    RolesModule,
    BaseUsersModule,
    CompaniesModule,
    UsersModule,
    DataImportsModule,
  ],
  controllers: [
    ClientsController,
    createDataImportController(EDataImportType.CLIENTS, {
      resource: EResource.CLIENTS,
    }),
    createBackupController(EBackupType.CLIENTS, {
      resource: EResource.CLIENTS,
    }),
  ],
  providers: [ClientsService, ClientImportService],
  exports: [ClientsService, TypeOrmModule],
})
export class ClientsModule {}
