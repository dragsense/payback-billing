import type {
  IActivityLog,
  IPaginatedResponse,
  TListQuery,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class ActivityLogsService extends BaseService<IActivityLog> {
  constructor() {
    super("/activity-logs");
  }

  list(query: Partial<TListQuery> = {}) {
    return this.get<IActivityLog>({
      page: query.page ?? 1,
      limit: query.limit ?? 30,
      ...query,
    }) as Promise<IPaginatedResponse<IActivityLog>>;
  }
}

export const activityLogsService = new ActivityLogsService();
