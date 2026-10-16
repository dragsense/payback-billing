import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BaseSettingsModule, RolesModule } from "../../common/base";
import { UserEntity } from "../../common/base/users/entities/user.entity";
import { WarehousesModule } from "../warehouses";
import { CurrencySettingsController } from "./currency/currency-settings.controller";
import { CurrencySettingsService } from "./currency/currency-settings.service";
import { InventorySettingsController } from "./inventory/inventory-settings.controller";
import { InventorySettingsService } from "./inventory/inventory-settings.service";
import { InvoiceSettingsController } from "./invoice/invoice-settings.controller";
import { InvoiceSettingsService } from "./invoice/invoice-settings.service";
import { SalesSettingsController } from "./sales/sales-settings.controller";
import { SalesSettingsService } from "./sales/sales-settings.service";
import { UserSettingsController } from "./user/user-settings.controller";
import { UserSettingsService } from "./user/user-settings.service";

/** Every settings screen — one module, one folder per kind of setting. */
@Module({
  imports: [
    TypeOrmModule.forFeature([UserEntity]),
    BaseSettingsModule,
    RolesModule,
    WarehousesModule,
  ],
  controllers: [
    UserSettingsController,
    CurrencySettingsController,
    SalesSettingsController,
    InvoiceSettingsController,
    InventorySettingsController,
  ],
  providers: [
    UserSettingsService,
    CurrencySettingsService,
    SalesSettingsService,
    InvoiceSettingsService,
    InventorySettingsService,
  ],
  exports: [
    UserSettingsService,
    CurrencySettingsService,
    SalesSettingsService,
    InvoiceSettingsService,
    InventorySettingsService,
  ],
})
export class SettingsModule {}
