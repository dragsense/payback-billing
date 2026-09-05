import { Module } from "@nestjs/common";
import { BaseSettingsModule, RolesModule } from "../../common/base";
import { EntitySettingsController } from "./entity-settings.controller";
import { EntitySettingsService } from "./entity-settings.service";

@Module({
  imports: [BaseSettingsModule, RolesModule],
  controllers: [EntitySettingsController],
  providers: [EntitySettingsService],
  exports: [EntitySettingsService],
})
export class EntitySettingsModule {}
