import { Module } from "@nestjs/common";
import {
  BaseBusinessModule,
  BaseUsersModule,
  RolesModule,
} from "../../common/base";
import { CompanyInformationModule } from "../company-information";
import { UsersModule } from "../users/users.module";
import { BusinessController } from "./business.controller";
import { BusinessService } from "./business.service";
import { BusinessEmailService } from "./services/business-email.service";
import { BusinessEventListener } from "./services/business-event-listener.service";

@Module({
  imports: [
    BaseBusinessModule,
    CompanyInformationModule,
    BaseUsersModule,
    UsersModule,
    RolesModule,
  ],
  controllers: [BusinessController],
  providers: [
    BusinessService,
    BusinessEmailService,
    BusinessEventListener,
  ],
  exports: [BusinessService],
})
export class BusinessModule {}
