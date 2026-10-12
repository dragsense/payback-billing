import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import {
  EBackupType,
  EDataImportType,
  EResource,
  ESubscriptionFeatures,
} from "@payback-billing/contracts";
import {
  DataImportsModule,
  createDataImportController,
} from "../data-imports";
import { createBackupController } from "../backups";
import { InventoryMovementsModule } from "../inventory-movements";
import { InventorySettingsModule } from "../inventory-settings";
import { WarehousesModule } from "../warehouses";
import { ProductsController } from "./products.controller";
import { ProductCategoriesController } from "./product-categories.controller";
import { ProductCategoriesService } from "./product-categories.service";
import { ProductImportService } from "./product-import.service";
import { ProductsService } from "./products.service";
import { StockIntakeService } from "./stock-intake.service";
import {
  ProductCategoryEntity,
  ProductEntity,
  ProductUnitEntity,
} from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ProductEntity,
      ProductUnitEntity,
      ProductCategoryEntity,
    ]),
    RolesModule,
    InventoryMovementsModule,
    InventorySettingsModule,
    WarehousesModule,
    DataImportsModule,
  ],
  controllers: [
    ProductsController,
    ProductCategoriesController,
    createDataImportController(EDataImportType.PRODUCTS, {
      resource: EResource.PRODUCTS,
      feature: ESubscriptionFeatures.PRODUCTS,
    }),
    createBackupController(EBackupType.PRODUCTS, {
      resource: EResource.PRODUCTS,
      feature: ESubscriptionFeatures.PRODUCTS,
    }),
  ],
  providers: [
    ProductsService,
    ProductCategoriesService,
    StockIntakeService,
    ProductImportService,
  ],
  exports: [ProductsService, StockIntakeService, TypeOrmModule],
})
export class ProductsModule {}
