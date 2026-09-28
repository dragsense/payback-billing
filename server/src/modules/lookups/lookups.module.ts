import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import {
  HsCodesController,
  ItemNosController,
  RatesController,
  SrosController,
  UomsController,
  SaleTypesController,
  CountriesController,
  ProvincesController,
} from "./controllers";
import {
  HsCodeEntity,
  ItemNoEntity,
  RateEntity,
  SroEntity,
  UomEntity,
  SaleTypeEntity,
  CountryEntity,
  ProvinceEntity,
} from "./entities";
import {
  HsCodesService,
  ItemNosService,
  RatesService,
  SrosService,
  UomsService,
  SaleTypesService,
  CountriesService,
  ProvincesService,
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
      CountryEntity,
      ProvinceEntity,
    ]),
  ],
  controllers: [
    HsCodesController,
    RatesController,
    ItemNosController,
    SrosController,
    UomsController,
    SaleTypesController,
    CountriesController,
    ProvincesController,
  ],
  providers: [
    HsCodesService,
    RatesService,
    ItemNosService,
    SrosService,
    UomsService,
    SaleTypesService,
    CountriesService,
    ProvincesService,
  ],
  exports: [
    HsCodesService,
    RatesService,
    ItemNosService,
    SrosService,
    UomsService,
    SaleTypesService,
    CountriesService,
    ProvincesService,
  ],
})
export class LookupsModule {}
