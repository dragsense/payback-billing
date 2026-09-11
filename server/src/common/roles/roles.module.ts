import { Global, Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import {
  Permission,
  Resource,
  Role,
  RolePermission,
  UserPermission,
  UserPrivilege,
  UserPrivilegePermission,
  UserRole,
} from "./entities";
import { PermissionsService } from "./permissions.service";
import { RolesController } from "./roles.controller";
import { RolesService } from "./roles.service";

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Resource,
      Role,
      Permission,
      RolePermission,
      UserRole,
      UserPermission,
      UserPrivilege,
      UserPrivilegePermission,
    ]),
  ],
  controllers: [RolesController],
  providers: [PermissionsService, RolesService],
  exports: [PermissionsService, RolesService, TypeOrmModule],
})
export class RolesModule {}
