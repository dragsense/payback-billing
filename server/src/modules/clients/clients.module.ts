import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BaseUsersModule, RolesModule } from "../../common/base";
import { BusinessIntegrationsModule } from "../business-integrations";
import { CompanyInformationModule } from "../company-information";
import { UsersModule } from "../users/users.module";
import { ClientsController } from "./clients.controller";
import { ClientsService } from "./clients.service";
import { ClientEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([ClientEntity]),
    RolesModule,
    BaseUsersModule,
    CompanyInformationModule,
    BusinessIntegrationsModule,
    UsersModule,
  ],
  controllers: [ClientsController],
  providers: [ClientsService],
  exports: [ClientsService, TypeOrmModule],
})
export class ClientsModule {}
