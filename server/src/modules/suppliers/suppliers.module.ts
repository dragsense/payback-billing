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
import { NumberSeriesModule } from "../number-series";
import { ProductsModule } from "../products";
import { SuppliersController } from "./suppliers.controller";
import { SupplierImportService } from "./supplier-import.service";
import { SuppliersService } from "./suppliers.service";
import { SupplierEntity, SupplierProductEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([SupplierEntity, SupplierProductEntity]),
    RolesModule,
    NumberSeriesModule,
    ProductsModule,
    DataImportsModule,
  ],
  controllers: [
    SuppliersController,
    createDataImportController(EDataImportType.SUPPLIERS, {
      resource: EResource.SUPPLIERS,
      feature: ESubscriptionFeatures.PRODUCTS,
    }),
    createBackupController(EBackupType.SUPPLIERS, {
      resource: EResource.SUPPLIERS,
      feature: ESubscriptionFeatures.PRODUCTS,
    }),
  ],
  providers: [SuppliersService, SupplierImportService],
  exports: [SuppliersService, TypeOrmModule],
})
export class SuppliersModule {}
