import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { CompanyInformationEntity } from "./entities";
import { CompanyInformationController } from "./company-information.controller";
import { CompanyInformationService } from "./company-information.service";

@Module({
  imports: [TypeOrmModule.forFeature([CompanyInformationEntity]), RolesModule],
  controllers: [CompanyInformationController],
  providers: [CompanyInformationService],
  exports: [CompanyInformationService, TypeOrmModule],
})
export class CompanyInformationModule {}
