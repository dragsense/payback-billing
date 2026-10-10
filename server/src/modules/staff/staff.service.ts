import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import {
  EResource,
  EUserLevels,
  filtersFromListSchema,
  staffListQuerySchema,
  type IMessageResponse,
  type IPaginatedResponse,
  type TCreateStaffData,
  type ICreateStaffResponse,
  type TStaffListQuery,
  type TUpdateStaffData,
  type TQuery,
  type IStaff
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService, UserEntity } from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import type { EntityQueryConfig } from "../../common/query";
import { UsersService } from "../users/users.service";
import { StaffEntity } from "./entities";

type TGrantor = { id: string; level: EUserLevels };

export const STAFF_QUERY: EntityQueryConfig = {
  alias: "staff",
  restrictedFields: ["user.password"],
  searchable: [
    "user.email",
    "user.fullName",
    "user.firstName",
    "user.lastName",
    "specialization",
  ],
  sortable: ["createdAt", "updatedAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: filtersFromListSchema(staffListQuerySchema),
};

@Injectable()
export class StaffService implements OnModuleInit {
  private readonly logger = new Logger(StaffService.name);
  private readonly entity: IBoundEntityService<StaffEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly permissions: PermissionsService,
    private readonly users: UsersService,
  ) {
    this.entity = this.entityService.bind(StaffEntity, STAFF_QUERY);
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.STAFF);
    ActivityLogRegistry.register({
      module: "staff",
      endpoints: ["/api/staff"],
      methods: ["POST", "PATCH", "DELETE"],
    });
  }

  list(query: TStaffListQuery): Promise<IPaginatedResponse<IStaff>> {
    return this.entity.list(
      { ...query, _relations: query._relations ?? ["user"] },
      { access: [] },
    );
  }

  async get(id: string, query: Partial<TQuery> = {}): Promise<IStaff> {
    return this.entity.require(id, {
      access: [],
      _relations: query._relations ?? ["user"]
    });
  }

  /**
   * Creates the portal user (`EUserLevels.STAFF`) via `beforeCreate`, then
   * grants its roles / direct permissions in the same transaction.
   */
  async create(
    grantor: TGrantor,
    input: TCreateStaffData,
  ): Promise<ICreateStaffResponse> {
    let staffUser!: UserEntity;
    let password!: string;

    const { user: _user, roleIds, permissionIds, ...staffFields } = input;
    if (permissionIds?.length) {
      await this.permissions.assertGrantable(grantor, permissionIds);
    }

    const staff = await this.entity.create(staffFields,
      {
        beforeCreate: async (data, manager) => {
          const created = await this.users.createUser(
            input.user,
            EUserLevels.STAFF,
            manager,
          );
          staffUser = created.user;
          password = created.password;
          return { ...data, userId: staffUser.id };
        },
        afterCreate: async (_row, manager) => {
          if (roleIds?.length) {
            await this.permissions.setUserRoles(staffUser.id, roleIds, manager);
          }
          if (permissionIds?.length) {
            await this.permissions.setUserPermissions(
              staffUser.id,
              permissionIds,
              manager,
            );
          }
        },
      },
    );

    this.logger.log(`Staff created: ${staff.id}`);
    return {
      message: "Staff created successfully",
      credentials: { email: staffUser.email, password },
    };
  }

  /** `roleIds` / `permissionIds` replace the current grants when present. */
  async update(
    grantor: TGrantor,
    id: string,
    input: TUpdateStaffData,
  ): Promise<IMessageResponse> {
    const { user, specialization, experience, portalAccess, roleIds, permissionIds } =
      input;
    const existing = await this.entity.require(id, {
      access: [],
      _relations: ["user"],
    });
    if (permissionIds?.length) {
      await this.permissions.assertGrantable(grantor, permissionIds);
    }

    await this.entity.update(
      id,
      { specialization, experience, portalAccess },
      {
        afterUpdate: async (row, manager) => {
          if (!row.userId) return;
          if (roleIds) {
            await this.permissions.setUserRoles(row.userId, roleIds, manager);
          }
          if (permissionIds) {
            await this.permissions.setUserPermissions(
              row.userId,
              permissionIds,
              manager,
            );
          }
        },
      },
      { access: [] },
    );


    if (user && existing.userId) {
      await this.users.updateUser(existing.userId, user);
    }

    this.logger.log(`Staff updated: ${existing.id}`);
    return { message: "Staff updated successfully" };
  }

  /** Soft delete — the staff member can no longer log in until restored. */
  async remove(id: string): Promise<IMessageResponse> {
    const row = await this.entity.softDelete(id, undefined, { access: [] });
    if (row.userId) await this.users.setActive(row.userId, false);
    return { message: "Staff deleted successfully" };
  }

  async restore(id: string): Promise<IMessageResponse> {
    const row = await this.entity.restore(id, { access: [] });
    if (row.userId) await this.users.setActive(row.userId, true);
    return { message: "Staff restored successfully" };
  }
}
