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
    return this.getSingle<IStaff & Record<string, unknown>>(undefined, `/${id}`);
  }

  create(body: TCreateStaffData) {
    return this.post(body) as Promise<TCreateStaffResponse>;
  }

  update(id: string, body: TUpdateStaffData) {
    return this.patch(body, undefined, `/${id}`) as Promise<IMessageResponse>;
  }
}

export const staffService = new StaffService();
