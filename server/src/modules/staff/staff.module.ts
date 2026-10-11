import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import {
  BaseBusinessModule,
  BaseSettingsModule,
  BaseUsersModule,
  RolesModule,
} from "../../common/base";
import { CompaniesModule } from "../companies/companies.module";
import { UsersModule } from "../users/users.module";
import { StaffController } from "./staff.controller";
import { StaffService } from "./staff.service";
import { StaffSlipService } from "./staff-slip.service";
import { StaffEntity, StaffPaymentEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([StaffEntity, StaffPaymentEntity]),
    RolesModule,
    BaseUsersModule,
    BaseSettingsModule,
    BaseBusinessModule,
    UsersModule,
    // The slip's letterhead is the business's own company, as on an invoice.
    CompaniesModule,
  ],
  controllers: [StaffController],
  providers: [StaffService, StaffSlipService],
  exports: [StaffService, TypeOrmModule],
})
export class StaffModule {}
