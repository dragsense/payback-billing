import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BusinessThemesService } from "./business-themes.service";
import { BusinessThemeEntity } from "./entities";

@Module({
  imports: [TypeOrmModule.forFeature([BusinessThemeEntity])],
  providers: [BusinessThemesService],
  exports: [BusinessThemesService, TypeOrmModule],
})
export class BusinessThemesModule {}
