import type {
  IMessageResponse,
  IPaginatedResponse,
  IStaff,
  TCreateStaffData,
  TCreateStaffResponse,
  TStaffListQuery,
  TUpdateStaffData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class StaffService extends BaseService<IStaff, TCreateStaffData, TUpdateStaffData> {
  constructor() {
    super("/staff");
  }

  list(query: Partial<TStaffListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IStaff>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IStaff>>;
  }

  getOne(id: string) {
    return this.getSingle<IStaff & Record<string, unknown>>(
      // Roles / direct grants prefill the edit form, as on the list — without
      // them the form opens empty and saving it would clear the grants.
      { _relations: ["user", "user.roles", "user.permissions"] },
      `/${id}`,
    );
  }

  create(body: TCreateStaffData) {
    return this.post(body) as Promise<TCreateStaffResponse>;
  }

  update(id: string, body: TUpdateStaffData) {
    return this.patch(body, undefined, `/${id}`) as Promise<IMessageResponse>;
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }

  restore(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/restore`);
  }
}

export const staffService = new StaffService();
