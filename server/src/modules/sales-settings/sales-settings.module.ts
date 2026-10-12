import { Module } from "@nestjs/common";
import { BaseSettingsModule, RolesModule } from "../../common/base";
import { SalesSettingsController } from "./sales-settings.controller";
import { SalesSettingsService } from "./sales-settings.service";

@Module({
  imports: [BaseSettingsModule, RolesModule],
  controllers: [SalesSettingsController],
  providers: [SalesSettingsService],
  exports: [SalesSettingsService],
})
export class SalesSettingsModule {}
