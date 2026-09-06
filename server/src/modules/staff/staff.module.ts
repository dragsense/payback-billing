import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BaseUsersModule, RolesModule } from "../../common/base";
import { UsersModule } from "../users/users.module";
import { StaffController } from "./staff.controller";
import { StaffService } from "./staff.service";
import { StaffEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([StaffEntity]),
    RolesModule,
    BaseUsersModule,
    UsersModule,
  ],
  controllers: [StaffController],
  providers: [StaffService],
  exports: [StaffService, TypeOrmModule],
})
export class StaffModule {}
