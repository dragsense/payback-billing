import type {
  IMessageResponse,
  IPaginatedResponse,
  ISchedule,
  TScheduleListQuery,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class SchedulesService extends BaseService<ISchedule> {
  constructor() {
    super("/schedules");
  }

  list(query: Partial<TScheduleListQuery> = {}) {
    return this.get<ISchedule>({
      page: query.page ?? 1,
      limit: query.limit ?? 30,
      ...query,
    }) as Promise<IPaginatedResponse<ISchedule>>;
  }

  getById(id: string) {
    return this.getSingle<ISchedule>(undefined, `/${id}`);
  }

  cancel(id: string) {
    return this.patch<IMessageResponse>(
      {} as never,
      undefined,
      `/${id}/cancel`,
    );
  }
}

export const schedulesService = new SchedulesService();
