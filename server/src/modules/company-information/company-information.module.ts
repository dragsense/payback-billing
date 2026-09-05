import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { CompanyInformationEntity } from "./entities";
import { CompanyInformationService } from "./company-information.service";

@Module({
  imports: [TypeOrmModule.forFeature([CompanyInformationEntity])],
  providers: [CompanyInformationService],
  exports: [CompanyInformationService, TypeOrmModule],
})
export class CompanyInformationModule {}
