import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { InventoryMovementsModule } from "../inventory-movements";
import { SettingsModule } from "../settings";
import { NumberSeriesModule } from "../number-series";
import { ProductsModule } from "../products";
import { WarehousesModule } from "../warehouses";
import { OpeningStocksController } from "./opening-stocks.controller";
import { OpeningStocksService } from "./opening-stocks.service";
import { OpeningStockEntity, OpeningStockItemEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([OpeningStockEntity, OpeningStockItemEntity]),
    RolesModule,
    SettingsModule,
    WarehousesModule,
    ProductsModule,
    NumberSeriesModule,
    InventoryMovementsModule,
  ],
  controllers: [OpeningStocksController],
  providers: [OpeningStocksService],
  exports: [OpeningStocksService, TypeOrmModule],
})
export class OpeningStocksModule {}
