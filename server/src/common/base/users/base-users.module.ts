import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { UserEntity } from "./entities/user.entity";
import { BaseUsersService } from "./base-users.service";

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity])],
  providers: [BaseUsersService],
  exports: [BaseUsersService, TypeOrmModule],
})
export class BaseUsersModule {}
