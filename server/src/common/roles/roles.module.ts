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
  providers: [PermissionsService],
  exports: [PermissionsService, TypeOrmModule],
})
export class RolesModule {}
