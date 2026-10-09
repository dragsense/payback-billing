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
import { BusinessPermissionsController } from "./business-permissions.controller";
import { BusinessPermissionsService } from "./business-permissions.service";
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
  controllers: [RolesController, BusinessPermissionsController],
  providers: [PermissionsService, RolesService, BusinessPermissionsService],
  exports: [
    PermissionsService,
    RolesService,
    BusinessPermissionsService,
    TypeOrmModule,
  ],
})
export class RolesModule {}
