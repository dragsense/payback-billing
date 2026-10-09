import { BadRequestException, Injectable } from "@nestjs/common";
import type {
  IBusinessPermission,
  IMessageResponse,
  TPermissionListQuery,
  TSetBusinessPermissionAccessData,
} from "@payback-billing/contracts";
import { In } from "typeorm";
import { EntityService } from "../database";
import { Permission } from "./entities";

const WILDCARD = "*:*";

/**
 * The platform owner's view of the permission catalog: every permission, and
 * whether businesses may be given it (`permissions.isAllowedForBusiness`).
 */
@Injectable()
export class BusinessPermissionsService {
  constructor(private readonly entityService: EntityService) {}

  /** The whole catalog (bar the platform wildcard), with its business flag. */
  async list(query: TPermissionListQuery): Promise<IBusinessPermission[]> {
    const qb = this.entityService
      .getRepository(Permission)
      .createQueryBuilder("permission")
      .innerJoinAndSelect("permission.resource", "resource")
      .where("permission.deletedAt IS NULL")
      .andWhere("permission.name != :wildcard", { wildcard: WILDCARD })
      .orderBy("resource.name", "ASC")
      .addOrderBy("permission.name", "ASC");
    if (query.search?.trim()) {
      qb.andWhere(
        "(permission.name ILIKE :search OR permission.displayName ILIKE :search)",
        { search: `%${query.search.trim()}%` },
      );
    }

    const rows = await qb.getMany();
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      displayName: row.displayName,
      description: row.description ?? null,
      action: row.action,
      resourceId: row.resourceId,
      isSystem: row.isSystem,
      resourceName: row.resource.name,
      resourceDisplayName: row.resource.displayName,
      allowedForBusiness: row.isAllowedForBusiness,
    }));
  }

  /** Allow or disallow a set of permissions for businesses. */
  async setAllowed(
    input: TSetBusinessPermissionAccessData,
  ): Promise<IMessageResponse> {
    const ids = [...new Set(input.permissionIds)];
    const repo = this.entityService.getRepository(Permission);
    const found = await repo.count({ where: { id: In(ids) } });
    if (found !== ids.length) {
      throw new BadRequestException("One or more permissions do not exist");
    }

    await repo.update(
      { id: In(ids) },
      { isAllowedForBusiness: input.allowed },
    );

    return {
      message: input.allowed
        ? "Permissions are now allowed for businesses"
        : "Permissions are no longer allowed for businesses",
    };
  }
}
