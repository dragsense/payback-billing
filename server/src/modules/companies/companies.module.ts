import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { UsersModule } from "../users/users.module";
import { CompaniesController } from "./companies.controller";
import { CompaniesService } from "./companies.service";
import { PlatformCompanyService } from "./platform-company.service";
import { BusinessCompanyEntity, CompanyEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([CompanyEntity, BusinessCompanyEntity]),
    RolesModule,
    UsersModule,
  ],
  controllers: [CompaniesController],
  providers: [CompaniesService, PlatformCompanyService],
  exports: [CompaniesService, PlatformCompanyService, TypeOrmModule],
})
export class CompaniesModule {}
