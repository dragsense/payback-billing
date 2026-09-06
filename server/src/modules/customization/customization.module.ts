import { Module } from "@nestjs/common";
import { BaseBusinessModule, BaseSettingsModule, RolesModule } from "../../common/base";
import { BusinessThemesModule } from "../business-themes";
import { CustomizationController } from "./customization.controller";
import { CustomizationService } from "./customization.service";

@Module({
  imports: [BaseBusinessModule, BaseSettingsModule, BusinessThemesModule, RolesModule],
  controllers: [CustomizationController],
  providers: [CustomizationService],
  exports: [CustomizationService],
})
export class CustomizationModule {}
