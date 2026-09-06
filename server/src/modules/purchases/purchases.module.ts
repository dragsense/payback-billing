import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { ProductsModule } from "../products";
import { PurchasesController } from "./purchases.controller";
import { PurchasesService } from "./purchases.service";
import { PurchaseEntity, PurchaseItemEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([PurchaseEntity, PurchaseItemEntity]),
    RolesModule,
    ProductsModule,
  ],
  controllers: [PurchasesController],
  providers: [PurchasesService],
  exports: [PurchasesService, TypeOrmModule],
})
export class PurchasesModule {}
