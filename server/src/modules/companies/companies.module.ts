import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../../common/base";
import { UsersModule } from "../users/users.module";
import { CompaniesController } from "./companies.controller";
import { CompaniesService } from "./companies.service";
import { BusinessCompanyEntity, CompanyEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([CompanyEntity, BusinessCompanyEntity]),
    RolesModule,
    UsersModule,
  ],
  controllers: [CompaniesController],
  providers: [CompaniesService],
  exports: [CompaniesService, TypeOrmModule],
})
export class CompaniesModule {}
