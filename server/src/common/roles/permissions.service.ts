import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  OnModuleInit,
} from "@nestjs/common";
import {
  EPermissionAction,
  EResource,
  EUserLevels,
  type EPermissionExtraAction,
  type TPermissionAction,
} from "@payback-billing/contracts";
import { In, IsNull, QueryFailedError, type EntityManager } from "typeorm";
import { RequestContext } from "../context";
import {
  EntityService,
  type IBoundEntityService,
} from "../database";
import type { EntityQueryConfig } from "../query";
import {
  Permission,
  Resource,
  Role,
  UserPermission,
  UserPrivilege,
  UserPrivilegePermission,
  UserRole,
} from "./entities";
import { defaultPrivilegePermissionsForLevel } from "./level-permissions";
import { permissionNamesAllow } from "./permission-check.util";

type TPermissionSubject = { id: string; level: EUserLevels };

const WILDCARD = "*:*";
const ALL_ACTIONS = Object.values(EPermissionAction);

export const RESOURCE_QUERY: EntityQueryConfig = {
  alias: "resource",
  // One catalog for every business.
  skipTenantScope: true,
  sortable: ["createdAt", "name"],
  defaultSort: { field: "name", order: "ASC" },
  searchable: ["name", "displayName"],
};

export const PERMISSION_QUERY: EntityQueryConfig = {
  alias: "permission",
  // One catalog for every business.
  skipTenantScope: true,
  sortable: ["createdAt", "name"],
  defaultSort: { field: "name", order: "ASC" },
  searchable: ["name", "displayName"],
};

export const USER_PERMISSION_QUERY: EntityQueryConfig = {
  alias: "userPermission",
  sortable: ["createdAt"],
  defaultSort: { field: "createdAt", order: "ASC" },
};

function titleCase(value: string): string {
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function permissionDisplayName(
  resourceName: string,
  action: TPermissionAction,
): string {
  return `${titleCase(action)} ${titleCase(resourceName)}`;
}

@Injectable()
export class PermissionsService implements OnModuleInit {
  private readonly resources: IBoundEntityService<Resource>;
  private readonly permissions: IBoundEntityService<Permission>;
  private readonly userPermissions: IBoundEntityService<UserPermission>;

  constructor(private readonly entityService: EntityService) {
    this.resources = this.entityService.bind(Resource, RESOURCE_QUERY);
    this.permissions = this.entityService.bind(Permission, PERMISSION_QUERY);
    this.userPermissions = this.entityService.bind(
      UserPermission,
      USER_PERMISSION_QUERY,
    );
  }

  /** Platform wildcard only; feature modules seed their own resources via ensureResource. */
  async onModuleInit(): Promise<void> {
    await this.ensurePermissions([
      {
        name: WILDCARD,
        resourceName: "*",
        action: EPermissionAction.MANAGE,
        displayName: "All",
      },
    ]);
  }

  /**
   * Idempotent catalog upsert used by feature modules on init.
   *
   * A module seeds its own resource here, with every permission its routes
   * ask for: the base actions, plus `extraActions` for the buttons that
   * need a grant of their own.
   *
   * @example
   * ensureResource(EResource.SCHEDULES)
   * ensureResource(EResource.BILLINGS, {
   *   extraActions: [EPermissionExtraAction.PAY, EPermissionExtraAction.REFUND],
   * })
   */
  async ensureResource(
    resource: EResource,
    options: {
      /** Base actions to seed. Default: all five. */
      actions?: readonly EPermissionAction[];
      /** Actions beyond the base five that the routes of this resource require. */
      extraActions?: readonly EPermissionExtraAction[];
    } = {},
  ): Promise<void> {
    const row = await this.ensureResourceRow(resource, titleCase(resource));
    const seed = async (
      action: TPermissionAction,
      column: EPermissionAction,
    ) => {
      const name = `${resource}:${action}`;
      if (await this.permissions.get({ name })) return;
      await this.createPermissionIfMissing(name, {
        name,
        displayName: permissionDisplayName(resource, action),
        action: column,
        resourceId: row.id,
        isSystem: true,
      });
    };

    for (const action of options.actions ?? ALL_ACTIONS) {
      await seed(action, action);
    }
    // The `action` column is a database enum of the base five, so an extra
    // action is filed under `update` — every one of them changes state. The
    // name carries the real action, and the name is what checks read.
    for (const action of options.extraActions ?? []) {
      await seed(action, EPermissionAction.UPDATE);
    }
  }

  /** Seed every `EResource` × action — needed before assigning elevated grants. */
  async ensureAllResources(): Promise<void> {
    for (const resource of Object.values(EResource)) {
      await this.ensureResource(resource);
    }
  }

  /**
   * Create Permission rows (and their Resource parents) if missing.
   * Production shape: displayName, action enum, resourceId, isSystem.
   */
  async ensurePermissions(
    items: Array<{
      name: string;
      resourceName: string;
      action: EPermissionAction;
      displayName: string;
    }>,
  ): Promise<void> {
    for (const item of items) {
      const resource = await this.ensureResourceRow(
        item.resourceName,
        item.resourceName === "*" ? "All" : titleCase(item.resourceName),
      );
      const existing = await this.permissions.get({ name: item.name });
      if (!existing) {
        await this.createPermissionIfMissing(item.name, {
          name: item.name,
          displayName: item.displayName,
          action: item.action,
          resourceId: resource.id,
          isSystem: true,
        });
      }
    }
  }

  /** Attach permissions to a user by name (`user_permissions`). */
  async assignToUser(
    userId: string,
    names: string[],
    manager?: EntityManager,
  ): Promise<void> {
    if (names.length === 0) return;

    const permRepo = manager
      ? manager.getRepository(Permission)
      : this.permissions.getRepository();
    const grantRepo = manager
      ? manager.getRepository(UserPermission)
      : this.userPermissions.getRepository();

    const perms = await permRepo.find({
      where: { name: In(names) },
    });

    for (const permission of perms) {
      const exists = manager
        ? await grantRepo.findOne({
            where: { userId, permissionId: permission.id },
          })
        : await this.userPermissions.get({
            userId,
            permissionId: permission.id,
          });
      if (!exists) {
        if (manager) {
          await grantRepo.save(
            grantRepo.create({ userId, permissionId: permission.id }),
          );
        } else {
          await this.userPermissions.create({
            userId,
            permissionId: permission.id,
          });
        }
      }
    }
  }

  /**
   * Payback-style privilege bundle: one `user_privileges` row +
   * `user_privilege_permissions` for the given permission names.
   */
  async assignPrivilegeBundle(
    userId: string,
    permissionNames: string[],
    manager?: EntityManager,
  ): Promise<void> {
    if (permissionNames.length === 0) return;

    const mgr = manager ?? this.entityService.getManager(UserPrivilege);
    const privilegeRepo = mgr.getRepository(UserPrivilege);
    const privilegePermRepo = mgr.getRepository(UserPrivilegePermission);
    const permissionRepo = mgr.getRepository(Permission);

    const permissionEntities = await permissionRepo.find({
      where: { name: In(permissionNames) },
    });
    if (permissionEntities.length === 0) return;

    const savedPrivilege = await privilegeRepo.save(
      privilegeRepo.create({ userId }),
    );

    await privilegePermRepo.save(
      permissionEntities.map((permission) =>
        privilegePermRepo.create({
          userPrivilegeId: savedPrivilege.id,
          permissionId: permission.id,
        }),
      ),
    );
  }

  async resolveForUser(user: {
    id: string;
    level: EUserLevels;
  }): Promise<string[]> {
    if (user.level === EUserLevels.PLATFORM_OWNER) {
      return [WILDCARD];
    }

    // The level's current defaults, not only the snapshot stored when the
    // user was created — so adding a default reaches existing users too.
    const names = new Set<string>(
      defaultPrivilegePermissionsForLevel(user.level),
    );

    const direct = await this.userPermissions
      .getRepository()
      .createQueryBuilder("grant")
      .innerJoinAndSelect("grant.permission", "permission")
      .where("grant.userId = :userId", { userId: user.id })
      .andWhere("grant.deletedAt IS NULL")
      .getMany();

    for (const row of direct as Array<
      UserPermission & { permission: Permission }
    >) {
      names.add(row.permission.name);
    }

    const privileges = await this.entityService
      .getRepository(UserPrivilege)
      .createQueryBuilder("privilege")
      .innerJoinAndSelect("privilege.permissions", "privPerm")
      .innerJoinAndSelect("privPerm.permission", "permission")
      .where("privilege.userId = :userId", { userId: user.id })
      .andWhere("privilege.deletedAt IS NULL")
      .getMany();

    for (const privilege of privileges) {
      for (const link of privilege.permissions ?? []) {
        const perm = (
          link as UserPrivilegePermission & { permission?: Permission }
        ).permission;
        if (perm?.name) names.add(perm.name);
      }
    }

    const roleGrants = await this.entityService
      .getRepository(UserRole)
      .createQueryBuilder("userRole")
      .innerJoin("userRole.role", "role", "role.deletedAt IS NULL")
      .innerJoin("role.rolePermissions", "rolePermission")
      .innerJoin("rolePermission.permission", "permission")
      .select("DISTINCT permission.name", "name")
      .where("userRole.userId = :userId", { userId: user.id })
      .andWhere("userRole.deletedAt IS NULL")
      .getRawMany<{ name: string }>();

    for (const row of roleGrants) names.add(row.name);

    return [...names];
  }

  /**
   * Catalog rows `grantor` may hand out (via roles or direct grants) — only
   * what they hold themselves, never the platform wildcard.
   */
  async listGrantable(
    grantor: TPermissionSubject,
    search?: string,
    /**
     * Leave out what the platform owner has hidden from businesses — for the
     * pickers only. Enforcement ({@link assertGrantable}) never passes this, so
     * a role that already holds a since-hidden permission can still be saved.
     */
    options?: { businessAllowedOnly?: boolean },
  ): Promise<Permission[]> {
    const held = await this.resolveForUser(grantor);
    const qb = this.permissions
      .getRepository()
      .createQueryBuilder("permission")
      .innerJoinAndSelect("permission.resource", "resource")
      .where("permission.deletedAt IS NULL")
      .andWhere("permission.name != :wildcard", { wildcard: WILDCARD })
      .orderBy("permission.name", "ASC");
    if (options?.businessAllowedOnly) {
      qb.andWhere("permission.isAllowedForBusiness = true");
    }
    if (search?.trim()) {
      qb.andWhere(
        "(permission.name ILIKE :search OR permission.displayName ILIKE :search)",
        { search: `%${search.trim()}%` },
      );
    }
    const rows = await qb.getMany();
    // By the action in the name, not the `action` column: an extra action
    // (`billings:pay`) is stored under `update`, and holding `update` must
    // not make `pay` grantable.
    return rows.filter((row) =>
      permissionNamesAllow(
        held,
        row.resource.name,
        row.name.slice(row.resource.name.length + 1) as TPermissionAction,
      ),
    );
  }

  /** Throws unless every id exists and is grantable by `grantor`. */
  async assertGrantable(
    grantor: TPermissionSubject,
    permissionIds: string[],
  ): Promise<void> {
    const ids = [...new Set(permissionIds)];
    if (ids.length === 0) return;
    const grantable = new Set(
      (await this.listGrantable(grantor)).map((row) => row.id),
    );
    const missing = ids.filter((id) => !grantable.has(id));
    if (missing.length > 0) {
      throw new ForbiddenException(
        `Permissions not grantable: ${missing.join(", ")}`,
      );
    }
  }

  /** Replace the user's roles (`user_roles`); roles must be in this tenant. */
  async setUserRoles(
    userId: string,
    roleIds: string[],
    manager: EntityManager,
  ): Promise<void> {
    const ids = [...new Set(roleIds)];
    if (ids.length > 0) {
      const tenantId = RequestContext.get("tenantId");
      const found = await manager.getRepository(Role).find({
        where: {
          id: In(ids),
          tenantId: tenantId ? String(tenantId) : IsNull(),
          deletedAt: IsNull(),
        },
      });
      if (found.length !== ids.length) {
        const foundIds = new Set(found.map((role) => role.id));
        const missing = ids.filter((id) => !foundIds.has(id));
        throw new BadRequestException(`Roles not found: ${missing.join(", ")}`);
      }
    }

    const repo = manager.getRepository(UserRole);
    await repo.delete({ userId });
    for (const roleId of ids) {
      await this.entityService.create(UserRole, { userId, roleId }, undefined, manager);
    }
  }

  /** Replace the user's direct grants (`user_permissions`). */
  async setUserPermissions(
    userId: string,
    permissionIds: string[],
    manager: EntityManager,
  ): Promise<void> {
    const ids = [...new Set(permissionIds)];
    const repo = manager.getRepository(UserPermission);
    await repo.delete({ userId });
    for (const permissionId of ids) {
      await this.entityService.create(
        UserPermission,
        { userId, permissionId },
        undefined,
        manager,
      );
    }
  }

  private async ensureResourceRow(
    name: string,
    displayName: string,
  ): Promise<Resource> {
    const existing = await this.resources.get({ name });
    if (existing) return existing;
    try {
      return await this.resources.create({
        name,
        displayName,
        isActive: true,
      });
    } catch (error) {
      // Sibling onModuleInit hooks (dashboards, staff, etc.) can race to seed
      // the same resource — fall back to the row the winner just inserted.
      if (!this.isDuplicateKeyError(error)) throw error;
      const row = await this.resources.get({ name });
      if (row) return row;
      throw error;
    }
  }

  /** Same race as `ensureResourceRow`, for the permission row itself. */
  private async createPermissionIfMissing(
    name: string,
    data: {
      name: string;
      displayName: string;
      action: EPermissionAction;
      resourceId: string;
      isSystem: boolean;
    },
  ): Promise<Permission> {
    try {
      return await this.permissions.create(data);
    } catch (error) {
      if (!this.isDuplicateKeyError(error)) throw error;
      const row = await this.permissions.get({ name });
      if (row) return row;
      throw error;
    }
  }

  private isDuplicateKeyError(error: unknown): boolean {
    return (
      error instanceof QueryFailedError &&
      (error.driverError as { code?: string } | undefined)?.code === "23505"
    );
  }
}
