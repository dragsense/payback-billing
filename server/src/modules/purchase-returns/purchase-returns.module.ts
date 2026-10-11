import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { InventoryMovementsModule } from "../inventory-movements";
import { InventorySettingsModule } from "../inventory-settings";
import { NumberSeriesModule } from "../number-series";
import { ProductsModule } from "../products";
import { PurchasesModule } from "../purchases";
import { SuppliersModule } from "../suppliers";
import { WarehousesModule } from "../warehouses";
import { PurchaseReturnsController } from "./purchase-returns.controller";
import { PurchaseReturnsService } from "./purchase-returns.service";
import { PurchaseReturnEntity, PurchaseReturnItemEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([PurchaseReturnEntity, PurchaseReturnItemEntity]),
    RolesModule,
    InventorySettingsModule,
    WarehousesModule,
    SuppliersModule,
    ProductsModule,
    PurchasesModule,
    NumberSeriesModule,
    InventoryMovementsModule,
  ],
  controllers: [PurchaseReturnsController],
  providers: [PurchaseReturnsService],
  exports: [PurchaseReturnsService, TypeOrmModule],
})
export class PurchaseReturnsModule {}
