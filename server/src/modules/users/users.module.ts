import { Module } from "@nestjs/common";
import {
  BaseSettingsModule,
  BaseUsersModule,
  RolesModule,
} from "../../common/base";
import { PlatformOwnerSeed } from "./seeder/platform-owner.seed";
import { UsersController } from "./users.controller";
import { UsersService } from "./users.service";

@Module({
  imports: [RolesModule, BaseUsersModule, BaseSettingsModule],
  controllers: [UsersController],
  providers: [UsersService, PlatformOwnerSeed],
  exports: [UsersService],
})
export class UsersModule {}
