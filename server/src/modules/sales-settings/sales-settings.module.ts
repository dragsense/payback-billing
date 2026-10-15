import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BaseSettingsModule, RolesModule } from "../../common/base";
import { UserEntity } from "../../common/base/users/entities/user.entity";
import { SalesSettingsController } from "./sales-settings.controller";
import { SalesSettingsService } from "./sales-settings.service";

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity]), BaseSettingsModule, RolesModule],
  controllers: [SalesSettingsController],
  providers: [SalesSettingsService],
  exports: [SalesSettingsService],
})
export class SalesSettingsModule {}
