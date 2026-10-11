import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { InventoryMovementsModule } from "../inventory-movements";
import { InventorySettingsModule } from "../inventory-settings";
import { WarehousesModule } from "../warehouses";
import { ProductsController } from "./products.controller";
import { ProductsService } from "./products.service";
import { StockIntakeService } from "./stock-intake.service";
import { ProductEntity, ProductUnitEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([ProductEntity, ProductUnitEntity]),
    RolesModule,
    InventoryMovementsModule,
    InventorySettingsModule,
    WarehousesModule,
  ],
  controllers: [ProductsController],
  providers: [ProductsService, StockIntakeService],
  exports: [ProductsService, StockIntakeService, TypeOrmModule],
})
export class ProductsModule {}
