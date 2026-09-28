import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { BusinessFeaturesController } from "./business-features.controller";
import { BusinessFeaturesService } from "./business-features.service";
import { BusinessFeatureEntity } from "./entities";

@Module({
  imports: [TypeOrmModule.forFeature([BusinessFeatureEntity]), RolesModule],
  controllers: [BusinessFeaturesController],
  providers: [BusinessFeaturesService],
  exports: [BusinessFeaturesService, TypeOrmModule],
})
export class BusinessFeaturesModule {}
