import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BaseBusinessModule, RolesModule } from "../../common/base";
import { FileUploadModule } from "../../common/file-upload";
import { BusinessSubscriptionsModule } from "../business-subscriptions";
import { BusinessThemesController } from "./business-themes.controller";
import { BusinessThemesService } from "./business-themes.service";
import { BusinessThemeEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([BusinessThemeEntity]),
    BaseBusinessModule,
    RolesModule,
    // The business's plan features — customization must be one of them.
    BusinessSubscriptionsModule,
    // Logos and favicons the theme lets go of are deleted, not orphaned.
    FileUploadModule,
  ],
  controllers: [BusinessThemesController],
  providers: [BusinessThemesService],
  exports: [BusinessThemesService, TypeOrmModule],
})
export class BusinessThemesModule {}
