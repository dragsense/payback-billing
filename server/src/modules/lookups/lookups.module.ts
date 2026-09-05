import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import {
  HsCodesController,
  ItemNosController,
  RatesController,
  SrosController,
  UomsController,
} from "./controllers";
import {
  HsCodeEntity,
  ItemNoEntity,
  RateEntity,
  SroEntity,
  UomEntity,
} from "./entities";
import {
  HsCodesService,
  ItemNosService,
  RatesService,
  SrosService,
  UomsService,
} from "./services";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      HsCodeEntity,
      RateEntity,
      ItemNoEntity,
      SroEntity,
      UomEntity,
    ]),
  ],
  controllers: [
    HsCodesController,
    RatesController,
    ItemNosController,
    SrosController,
    UomsController,
  ],
  providers: [
    HsCodesService,
    RatesService,
    ItemNosService,
    SrosService,
    UomsService,
  ],
  exports: [
    HsCodesService,
    RatesService,
    ItemNosService,
    SrosService,
    UomsService,
  ],
})
export class LookupsModule {}
