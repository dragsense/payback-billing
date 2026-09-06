import type {
  IActivityLog,
  IPaginatedResponse,
  TActivityLogListQuery,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class ActivityLogsService extends BaseService<IActivityLog> {
  constructor() {
    super("/activity-logs");
  }

  list(query: Partial<TActivityLogListQuery> = {}) {
    return this.get<IActivityLog>({
      page: query.page ?? 1,
      limit: query.limit ?? 30,
      ...query,
    }) as Promise<IPaginatedResponse<IActivityLog>>;
  }
}

export const activityLogsService = new ActivityLogsService();
