import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import {
  EResource,
  EUserLevels,
  type IMessageResponse,
  type IPaginatedResponse,
  type IPermission,
  type IRole,
  type TCreateRoleData,
  type TCreateRoleResponse,
  type TPermissionListQuery,
  type TRoleListQuery,
  type TUpdateRoleData,
} from "@payback-billing/contracts";
import { QueryFailedError, type EntityManager } from "typeorm";
// Direct file import — `common/activity-logs` itself imports `common/roles`.
import { ActivityLogRegistry } from "../activity-logs/activity-log.registry";
import {
  EntityService,
  type IBoundEntityService,
} from "../database";
import type { EntityQueryConfig } from "../query";
import { Role, RolePermission, UserRole } from "./entities";
import { PermissionsService } from "./permissions.service";

export const ROLE_QUERY: EntityQueryConfig = {
  alias: "role",
  searchable: ["name", "code", "description"],
  sortable: ["createdAt", "updatedAt", "name", "code"],
  defaultSort: { field: "name", order: "ASC" },
};

type TGrantor = { id: string; level: EUserLevels };

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}

@Injectable()
export class RolesService implements OnModuleInit {
  private readonly logger = new Logger(RolesService.name);
  private readonly entity: IBoundEntityService<Role>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
  ) {
    this.entity = this.entityService.bind(Role, ROLE_QUERY);
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.ROLES);
    await this.permissions.ensureResource(EResource.PERMISSIONS);
    ActivityLogRegistry.register({
      module: "roles",
      endpoints: ["/api/roles"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  list(query: TRoleListQuery): Promise<IPaginatedResponse<IRole>> {
    return this.entity.list(query, { access: [] });
  }

  get(id: string, relations?: string[]): Promise<IRole> {
    return this.entity.require(id, { access: [], _relations: relations });
  }

  listPermissions(
    grantor: TGrantor,
    query: TPermissionListQuery,
  ): Promise<IPermission[]> {
    // The platform owner sees the whole catalog; everyone else only what
    // the platform owner has left allowed for businesses.
    return this.permissions.listGrantable(grantor, query.search, {
      businessAllowedOnly: grantor.level !== EUserLevels.PLATFORM_OWNER,
    });
  }

  async create(
    grantor: TGrantor,
    input: TCreateRoleData,
  ): Promise<TCreateRoleResponse> {
    const { permissionIds, code, ...rest } = input;
    await this.permissions.assertGrantable(grantor, permissionIds);

    const row = await this.withUniqueGuard(() =>
      this.entity.create(
        { ...rest, code: code || this.codeFor(rest.name), isSystem: false },
        {
          afterCreate: (role, manager) =>
            this.syncPermissions(role.id, permissionIds, manager),
        },
      ),
    );
    this.logger.log(`Role created: ${row.id}`);
    return { message: "Role created successfully", role: row };
  }

  async update(
    grantor: TGrantor,
    id: string,
    input: TUpdateRoleData,
  ): Promise<IMessageResponse> {
    const existing = await this.get(id);
    if (existing.isSystem) {
      throw new BadRequestException("System roles cannot be edited");
    }
    const { permissionIds, code, ...rest } = input;
    if (permissionIds) {
      await this.permissions.assertGrantable(grantor, permissionIds);
    }

    await this.withUniqueGuard(() =>
      this.entity.update(
        id,
        { ...rest, ...(code ? { code } : {}) },
        {
          afterUpdate: async (role, manager) => {
            if (permissionIds) {
              await this.syncPermissions(role.id, permissionIds, manager);
            }
          },
        },
        { access: [] },
      ),
    );
    this.logger.log(`Role updated: ${id}`);
    return { message: "Role updated successfully" };
  }

  /** Hard delete — drops the role's permission links and staff assignments. */
  async remove(id: string): Promise<IMessageResponse> {
    const existing = await this.get(id);
    if (existing.isSystem) {
      throw new BadRequestException("System roles cannot be deleted");
    }
    await this.entity.hardDelete(
      id,
      {
        beforeDelete: async (_role, manager) => {
          await manager.getRepository(RolePermission).delete({ roleId: id });
          await manager.getRepository(UserRole).delete({ roleId: id });
        },
      },
      { access: [] },
    );
    return { message: "Role deleted successfully" };
  }

  private async syncPermissions(
    roleId: string,
    permissionIds: string[],
    manager: EntityManager,
  ): Promise<void> {
    await manager.getRepository(RolePermission).delete({ roleId });
    for (const permissionId of new Set(permissionIds)) {
      await this.entityService.create(
        RolePermission,
        { roleId, permissionId },
        undefined,
        manager,
      );
    }
  }

  private codeFor(name: string): string {
    return slugify(name) || `role-${Date.now()}`;
  }

  /** `roles.name` / `roles.code` are unique table-wide. */
  private async withUniqueGuard<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string } | undefined)?.code === "23505"
      ) {
        throw new ConflictException(
          "A role with this name or code already exists",
        );
      }
      throw error;
    }
  }
}
