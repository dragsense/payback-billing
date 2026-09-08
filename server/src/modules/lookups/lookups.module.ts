import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import {
  HsCodesController,
  ItemNosController,
  RatesController,
  SrosController,
  UomsController,
  SaleTypesController,
} from "./controllers";
import {
  HsCodeEntity,
  ItemNoEntity,
  RateEntity,
  SroEntity,
  UomEntity,
  SaleTypeEntity,
} from "./entities";
import {
  HsCodesService,
  ItemNosService,
  RatesService,
  SrosService,
  UomsService,
  SaleTypesService,
} from "./services";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      HsCodeEntity,
      RateEntity,
      ItemNoEntity,
      SroEntity,
      UomEntity,
      SaleTypeEntity,
    ]),
  ],
  controllers: [
    HsCodesController,
    RatesController,
    ItemNosController,
    SrosController,
    UomsController,
    SaleTypesController,
  ],
  providers: [
    HsCodesService,
    RatesService,
    ItemNosService,
    SrosService,
    UomsService,
    SaleTypesService,
  ],
  exports: [
    HsCodesService,
    RatesService,
    ItemNosService,
    SrosService,
    UomsService,
    SaleTypesService,
  ],
})
export class LookupsModule {}
