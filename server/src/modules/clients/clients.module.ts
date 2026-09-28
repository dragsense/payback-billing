import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BaseUsersModule, RolesModule } from "../../common/base";
import { CompaniesModule } from "../companies";
import { UsersModule } from "../users/users.module";
import { ClientsController } from "./clients.controller";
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
  ],
  controllers: [ClientsController],
  providers: [ClientsService],
  exports: [ClientsService, TypeOrmModule],
})
export class ClientsModule {}
