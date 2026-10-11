import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { GoodsReceiptsModule } from "../goods-receipts";
import { InventoryMovementsModule } from "../inventory-movements";
import { ProductSerialsModule } from "../product-serials";
import { InventorySettingsModule } from "../inventory-settings";
import { NumberSeriesModule } from "../number-series";
import { ProductsModule } from "../products";
import { SuppliersModule } from "../suppliers";
import { WarehousesModule } from "../warehouses";
import { InputTaxRecordsController } from "./input-tax-records.controller";
import { InputTaxRecordsService } from "./input-tax-records.service";
import { PurchasesController } from "./purchases.controller";
import { PurchasesService } from "./purchases.service";
import {
  InputTaxRecordEntity,
  PurchaseEntity,
  PurchaseItemEntity,
} from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PurchaseEntity,
      PurchaseItemEntity,
      InputTaxRecordEntity,
    ]),
    RolesModule,
    InventorySettingsModule,
    WarehousesModule,
    SuppliersModule,
    GoodsReceiptsModule,
    ProductsModule,
    NumberSeriesModule,
    InventoryMovementsModule,
    ProductSerialsModule,
  ],
  controllers: [PurchasesController, InputTaxRecordsController],
  providers: [PurchasesService, InputTaxRecordsService],
  exports: [PurchasesService, TypeOrmModule],
})
export class PurchasesModule {}
