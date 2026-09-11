import type {
  IMessageResponse,
  IPaginatedResponse,
  IRole,
  TCreateRoleData,
  TCreateRoleResponse,
  TRoleListQuery,
  TUpdateRoleData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class RolesService extends BaseService<IRole, TCreateRoleData, TUpdateRoleData> {
  constructor() {
    super("/roles");
  }

  list(query: Partial<TRoleListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IRole>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IRole>>;
  }

  getOne(id: string) {
    return this.getSingle<IRole>(
      { _relations: ["rolePermissions", "rolePermissions.permission"] },
      `/${id}`,
    );
  }

  create(body: TCreateRoleData) {
    return this.post(body) as Promise<TCreateRoleResponse>;
  }

  update(id: string, body: TUpdateRoleData) {
    return this.patch(body, undefined, `/${id}`) as Promise<IMessageResponse>;
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }
}

export const rolesService = new RolesService();
