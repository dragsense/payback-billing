import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { InventoryMovementsModule } from "../inventory-movements";
import { InventorySettingsModule } from "../inventory-settings";
import { NumberSeriesModule } from "../number-series";
import { ProductsModule } from "../products";
import { WarehousesModule } from "../warehouses";
import { StockTransfersController } from "./stock-transfers.controller";
import { StockTransfersService } from "./stock-transfers.service";
import { StockTransferEntity, StockTransferItemEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([StockTransferEntity, StockTransferItemEntity]),
    RolesModule,
    InventorySettingsModule,
    WarehousesModule,
    ProductsModule,
    NumberSeriesModule,
    InventoryMovementsModule,
  ],
  controllers: [StockTransfersController],
  providers: [StockTransfersService],
  exports: [StockTransfersService, TypeOrmModule],
})
export class StockTransfersModule {}
