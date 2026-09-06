import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import {
  EResource,
  type IMessageResponse,
  type IPaginatedResponse,
  type TCreateStaffData,
  type TCreateStaffResponse,
  type TStaffListQuery,
  type TUpdateStaffData,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { PermissionsService, UserEntity } from "../../common/base";
import { RequestContext } from "../../common/context";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import type { EntityQueryConfig } from "../../common/query";
import { UsersService } from "../users/users.service";
import { StaffEntity } from "./entities";

export const STAFF_QUERY: EntityQueryConfig = {
  alias: "staff",
  restrictedFields: ["user.password"],
  searchable: ["user.email", "user.fullName", "specialization"],
  sortable: ["createdAt", "updatedAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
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
      methods: ["POST", "PATCH"],
    });
  }

  list(query: TStaffListQuery): Promise<IPaginatedResponse<StaffEntity>> {
    return this.entity.list(
      { ...query, _relations: query._relations ?? ["user"] },
      { access: [] },
    );
  }

  async get(id: string): Promise<StaffEntity> {
    return this.entity.require(id, { access: [], _relations: ["user"] });
  }

  /** Creates the portal user (`EUserLevels.STAFF`) via `beforeCreate`. */
  async create(input: TCreateStaffData): Promise<TCreateStaffResponse> {
    const tenantId = RequestContext.get("tenantId");
    let staffUser!: UserEntity;
    let password!: string;

    const staff = await this.entity.create(
      {
        specialization: input.specialization ?? null,
        experience: input.experience ?? null,
      },
      {
        beforeCreate: async (data, manager) => {
          const created = await this.users.createStaffUser(
            input.user,
            tenantId!,
            manager,
          );
          staffUser = created.user;
          password = created.password;
          return { ...data, userId: staffUser.id };
        },
      },
    );

    this.logger.log(`Staff created: ${staff.id}`);
    return {
      message: "Staff created successfully",
      credentials: { email: staffUser.email, password },
    };
  }

  async update(id: string, input: TUpdateStaffData): Promise<IMessageResponse> {
    const { user, specialization, experience } = input;
    const existing = await this.entity.require(id, {
      access: [],
      _relations: ["user"],
    });

    const patch: Partial<StaffEntity> = {};
    if (specialization !== undefined) patch.specialization = specialization;
    if (experience !== undefined) patch.experience = experience;
    if (Object.keys(patch).length > 0) {
      await this.entity.update(id, patch);
    }

    if (user && existing.userId) {
      await this.users.updateStaffUser(existing.userId, user);
    }

    this.logger.log(`Staff updated: ${existing.id}`);
    return { message: "Staff updated successfully" };
  }
}
