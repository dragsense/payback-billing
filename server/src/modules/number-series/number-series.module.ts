import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { NumberSeriesService } from "./number-series.service";
import { NumberSeriesEntity } from "./entities";

@Module({
  imports: [TypeOrmModule.forFeature([NumberSeriesEntity])],
  providers: [NumberSeriesService],
  exports: [NumberSeriesService, TypeOrmModule],
})
export class NumberSeriesModule {}
