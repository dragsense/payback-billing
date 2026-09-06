import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { ClientSubscriptionPlansController } from "./client-subscription-plans.controller";
import { ClientSubscriptionPlansService } from "./client-subscription-plans.service";
import { ClientSubscriptionPlanEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([ClientSubscriptionPlanEntity]),
    RolesModule,
  ],
  controllers: [ClientSubscriptionPlansController],
  providers: [ClientSubscriptionPlansService],
  exports: [ClientSubscriptionPlansService, TypeOrmModule],
})
export class ClientSubscriptionPlansModule {}
