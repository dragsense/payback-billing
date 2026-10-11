import { Module } from "@nestjs/common";
import { BaseSettingsModule, RolesModule } from "../../common/base";
import { WarehousesModule } from "../warehouses";
import { InventorySettingsController } from "./inventory-settings.controller";
import { InventorySettingsService } from "./inventory-settings.service";

@Module({
  imports: [BaseSettingsModule, RolesModule, WarehousesModule],
  controllers: [InventorySettingsController],
  providers: [InventorySettingsService],
  exports: [InventorySettingsService],
})
export class InventorySettingsModule {}
