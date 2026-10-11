import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { ProductSerialsController } from "./product-serials.controller";
import { ProductSerialsService } from "./product-serials.service";
import { ProductSerialEntity } from "./entities";

/**
 * Depends on no other stock module — the documents that receive and sell
 * serial-tracked products import this one, never the other way round.
 */
@Module({
  imports: [TypeOrmModule.forFeature([ProductSerialEntity]), RolesModule],
  controllers: [ProductSerialsController],
  providers: [ProductSerialsService],
  exports: [ProductSerialsService, TypeOrmModule],
})
export class ProductSerialsModule {}
