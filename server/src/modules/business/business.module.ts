import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BusinessSubscriptionEntity } from "../business-subscriptions/entities";
import {
  BaseBusinessModule,
  BaseUsersModule,
  RolesModule,
} from "../../common/base";
import { ScheduleModule } from "../../common/schedule";
import { AuthModule } from "../auth";
import { BusinessFeaturesModule } from "../business-features";
import { CompaniesModule } from "../companies";
import { UsersModule } from "../users/users.module";
import { BusinessController } from "./business.controller";
import { BusinessService } from "./business.service";
import { BusinessEmailService } from "./services/business-email.service";
import { BusinessEventListener } from "./services/business-event-listener.service";
import { PlatformBusinessSeed } from "./seeder/platform-business.seed";

@Module({
  imports: [
    BaseBusinessModule,
    CompaniesModule,
    BusinessFeaturesModule,
    BaseUsersModule,
    UsersModule,
    RolesModule,
    ScheduleModule,
    // TokenService only — signs the "open business" link token.
    AuthModule,
    // Read-only: deactivate/delete policy checks for an active subscription.
    TypeOrmModule.forFeature([BusinessSubscriptionEntity]),
  ],
  controllers: [BusinessController],
  providers: [
    BusinessService,
    BusinessEmailService,
    BusinessEventListener,
    PlatformBusinessSeed,
  ],
  exports: [BusinessService],
})
export class BusinessModule {}
